import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDeliverySlots } from "@/lib/delivery";
import { formatINR } from "@/lib/format";
import { saveOrder } from "@/lib/orders";
import { BANKS, isValidUpiId, maskUpiId, UPI_APPS } from "@/lib/payment";
import { calculateTotals, COD_LIMIT, MAX_QTY } from "@/lib/pricing";
import { getProducts } from "@/lib/products";
import type { AddressInput, BagItem, Order, PaymentSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function fail(status: number, code: string, error: string) {
  return NextResponse.json({ ok: false, code, error }, { status, headers: noStore });
}

const orderBodySchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(80),
        variant: z.string().trim().min(1).max(60),
        quantity: z.number().int().min(1).max(MAX_QTY),
      }),
    )
    .min(1)
    .max(50),
  couponCode: z.string().trim().max(40).nullable().optional(),
  address: z.object({
    label: z.string().trim().max(30).optional(),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/),
    line1: z.string().trim().min(3).max(140),
    line2: z.string().trim().max(140).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^\d{6}$/),
  }),
  deliverySlotId: z.string().trim().min(1).max(12),
  payment: z.discriminatedUnion("method", [
    z.object({
      method: z.literal("upi"),
      app: z.enum(["gpay", "phonepe", "paytm"]).optional(),
      upiId: z.string().trim().max(80).optional(),
    }),
    z.object({
      method: z.literal("card"),
      network: z.enum(["Visa", "Mastercard", "RuPay"]),
      last4: z.string().regex(/^\d{4}$/),
    }),
    z.object({
      method: z.literal("netbanking"),
      bank: z
        .string()
        .trim()
        .refine((value) => BANKS.includes(value), { message: "Choose a bank from the list." }),
    }),
    z.object({ method: z.literal("cod") }),
  ]),
});

function buildOrderId(now: Date): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const datePart = `${String(ist.getUTCFullYear()).slice(-2)}${String(
    ist.getUTCMonth() + 1,
  ).padStart(2, "0")}${String(ist.getUTCDate()).padStart(2, "0")}`;
  return `GG-${datePart}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail(400, "BAD_JSON", "We could not read that request. Please try again.");
  }

  const parsed = orderBodySchema.safeParse(raw);
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path.join(".") ?? "";
    let error = "Please check your details and try again.";
    if (path.startsWith("address")) error = "Please check the delivery address.";
    else if (path === "payment" || path.startsWith("payment.")) {
      error = "Please check your payment details.";
    } else if (path.startsWith("items")) {
      error = "One of the pieces in your bag is not available.";
    } else if (path === "deliverySlotId") {
      error = "Choose a delivery slot.";
    }
    return fail(400, "INVALID_REQUEST", error);
  }

  const body = parsed.data;
  const now = new Date();

  let products;
  try {
    ({ products } = await getProducts());
  } catch (error) {
    console.error("[orders] catalogue lookup failed", error);
    return fail(
      503,
      "STORE_UNAVAILABLE",
      "The store database is not responding. No money was taken. Try again in a moment.",
    );
  }

  // Merge duplicate product + variant rows before pricing.
  const merged = new Map<string, BagItem>();
  for (const item of body.items) {
    const key = `${item.productId}::${item.variant}`;
    const existing = merged.get(key);
    merged.set(key, {
      ...item,
      quantity: Math.min(MAX_QTY, (existing?.quantity ?? 0) + item.quantity),
    });
  }
  const bagItems = [...merged.values()];

  const totals = calculateTotals(bagItems, products, body.couponCode ?? null, now);
  if (totals.lineItems.length !== bagItems.length || totals.itemCount === 0) {
    return fail(
      400,
      "ITEM_UNAVAILABLE",
      "One of the pieces in your bag is no longer available in that variant.",
    );
  }

  if (totals.couponCode && !totals.couponValid) {
    return fail(
      422,
      "COUPON_INVALID",
      totals.couponMessage ?? "That coupon code cannot be applied to this bag.",
    );
  }

  const slot = getDeliverySlots(now).find((option) => option.id === body.deliverySlotId);
  if (!slot) {
    return fail(400, "SLOT_INVALID", "Choose a valid delivery slot.");
  }

  const payment = body.payment;
  let paymentSummary: PaymentSummary;

  if (payment.method === "upi") {
    const upiId = payment.upiId?.trim().toLowerCase() ?? "";
    if (!payment.app && !upiId) {
      return fail(400, "PAYMENT_INVALID", "Choose a UPI app or enter a UPI ID.");
    }
    if (upiId && !isValidUpiId(upiId)) {
      return fail(400, "PAYMENT_INVALID", "Enter a valid UPI ID, like name@bank.");
    }
    if (upiId === "fail@upi") {
      return fail(
        402,
        "PAYMENT_FAILED",
        "The mock bank declined fail@upi. No money was taken. Change the UPI ID or pick an app, then retry.",
      );
    }

    const app = payment.app ? UPI_APPS.find((item) => item.id === payment.app) : null;
    paymentSummary = app
      ? { method: "upi", label: `UPI · ${app.name}`, detail: `Paid via ${app.name}` }
      : {
          method: "upi",
          label: `UPI · ${maskUpiId(upiId)}`,
          detail: "Paid by UPI ID (mock)",
        };
  } else if (payment.method === "card") {
    paymentSummary = {
      method: "card",
      label: `Card · ${payment.network} •••• ${payment.last4}`,
      detail: "Mock card payment",
    };
  } else if (payment.method === "netbanking") {
    paymentSummary = {
      method: "netbanking",
      label: `Net Banking · ${payment.bank}`,
      detail: "Mock net banking payment",
    };
  } else {
    if (totals.payable >= COD_LIMIT) {
      return fail(
        422,
        "COD_UNAVAILABLE",
        `Cash on delivery is only available for orders under ${formatINR(COD_LIMIT)}.`,
      );
    }
    paymentSummary = {
      method: "cod",
      label: "Cash on Delivery",
      detail: "Pay in cash when the order arrives",
    };
  }

  const address: AddressInput = {
    label: body.address.label?.trim() || "Home",
    fullName: body.address.fullName.trim(),
    phone: body.address.phone.trim(),
    line1: body.address.line1.trim(),
    line2: body.address.line2?.trim() ?? "",
    city: body.address.city.trim(),
    state: body.address.state.trim(),
    pincode: body.address.pincode.trim(),
  };

  const order: Order = {
    orderId: buildOrderId(now),
    status: "confirmed",
    createdAt: now.toISOString(),
    estimatedDeliveryDate: slot.estimatedDeliveryDate,
    deliverySlot: slot,
    items: totals.lineItems.map((item) => ({
      productId: item.productId,
      brand: item.product.brand,
      name: item.product.name,
      image: item.product.image,
      variant: item.variant,
      variantLabel: item.product.variantLabel,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      unitMrp: item.unitMrp,
      lineTotal: item.lineTotal,
    })),
    totals,
    couponCode: totals.couponCode,
    address,
    payment: paymentSummary,
  };

  try {
    const { persisted } = await saveOrder(order);
    return NextResponse.json(
      { ok: true, order, persisted },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    console.error("[orders] save failed", error);
    return fail(
      503,
      "STORAGE_UNAVAILABLE",
      "We could not save your order right now. No money was taken. Try again in a moment.",
    );
  }
}
