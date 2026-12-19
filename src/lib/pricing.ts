import couponsJson from "../../data/coupons.json";
import productsJson from "../../data/products.json";
import { formatDate, formatINR } from "@/lib/format";
import type {
  BagItem,
  Coupon,
  CouponEvaluation,
  PricedItem,
  Product,
  Totals,
} from "@/lib/types";

export const FREE_DELIVERY_THRESHOLD = 999;
export const DELIVERY_FEE = 49;
export const COD_LIMIT = 5000;
export const MAX_QTY = 10;

export const PRODUCTS = productsJson as Product[];
export const COUPONS = couponsJson as Coupon[];

export function bagKey(productId: string, variant: string): string {
  return `${productId}::${variant}`;
}

export function normalizeCouponCode(code: string | null | undefined): string {
  return (code ?? "").trim().toUpperCase();
}

export function getProduct(
  productId: string,
  products: Product[] = PRODUCTS,
): Product | null {
  return products.find((product) => product.id === productId) ?? null;
}

export function getCoupon(code: string | null | undefined): Coupon | null {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;
  return COUPONS.find((coupon) => coupon.code === normalized) ?? null;
}

function couponExpiryDate(coupon: Coupon): Date {
  return new Date(`${coupon.expiry}T23:59:59+05:30`);
}

/**
 * A coupon is available when it has not expired and the bag subtotal
 * (after product discounts) reaches its minimum order value.
 */
export function evaluateCoupon(
  coupon: Coupon,
  subtotal: number,
  now: Date = new Date(),
): CouponEvaluation {
  const expiry = couponExpiryDate(coupon);
  if (now.getTime() > expiry.getTime()) {
    return {
      eligible: false,
      reason: "expired",
      message: `Expired on ${formatDate(coupon.expiry)}`,
      shortfall: 0,
    };
  }

  if (subtotal < coupon.minOrder) {
    const shortfall = coupon.minOrder - subtotal;
    return {
      eligible: false,
      reason: "min-order",
      message: `Add ${formatINR(shortfall)} more to unlock`,
      shortfall,
    };
  }

  return { eligible: true, reason: null, message: null, shortfall: 0 };
}

export function calculateCouponDiscount(coupon: Coupon, subtotal: number): number {
  if (subtotal <= 0) return 0;
  if (coupon.type === "flat") {
    return Math.min(coupon.value, subtotal);
  }
  const raw = Math.floor((subtotal * coupon.value) / 100);
  const capped = coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
  return Math.min(capped, subtotal);
}

/**
 * Single source of truth for every amount shown in the app and saved on an order.
 * The coupon minimum is checked against the subtotal after product discounts.
 */
export function calculateTotals(
  items: BagItem[],
  products: Product[] = PRODUCTS,
  couponCode: string | null = null,
  now: Date = new Date(),
): Totals {
  const lineItems: PricedItem[] = [];

  for (const item of items) {
    const product = getProduct(item.productId, products);
    if (!product) continue;
    if (!product.variants.includes(item.variant)) continue;
    const quantity = Math.min(MAX_QTY, Math.floor(item.quantity));
    if (quantity <= 0) continue;

    lineItems.push({
      ...item,
      product,
      quantity,
      key: bagKey(item.productId, item.variant),
      unitPrice: product.price,
      unitMrp: product.mrp,
      lineTotal: product.price * quantity,
      lineMrp: product.mrp * quantity,
      lineDiscount: (product.mrp - product.price) * quantity,
    });
  }

  const itemCount = lineItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalMrp = lineItems.reduce((sum, item) => sum + item.lineMrp, 0);
  const productDiscount = lineItems.reduce((sum, item) => sum + item.lineDiscount, 0);
  const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);

  const code = normalizeCouponCode(couponCode) || null;
  let coupon: Coupon | null = null;
  let couponValid = false;
  let couponMessage: string | null = null;
  let couponShortfall = 0;
  let couponDiscount = 0;

  if (code) {
    coupon = getCoupon(code);
    if (!coupon) {
      couponMessage = "That coupon code does not exist.";
    } else {
      const evaluation = evaluateCoupon(coupon, subtotal, now);
      couponValid = evaluation.eligible;
      couponMessage = evaluation.message;
      couponShortfall = evaluation.shortfall;
      if (evaluation.eligible) {
        couponDiscount = calculateCouponDiscount(coupon, subtotal);
      }
    }
  }

  const netBeforeDelivery = Math.max(0, subtotal - couponDiscount);
  const deliveryFee =
    itemCount === 0 ? 0 : netBeforeDelivery >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const amountForFreeDelivery =
    itemCount === 0 ? 0 : Math.max(0, FREE_DELIVERY_THRESHOLD - netBeforeDelivery);
  const freeDeliveryProgress =
    itemCount === 0
      ? 0
      : Math.min(100, Math.round((netBeforeDelivery / FREE_DELIVERY_THRESHOLD) * 100));
  const payable = Math.max(0, subtotal - couponDiscount + deliveryFee);
  const totalSavings = productDiscount + couponDiscount;

  return {
    itemCount,
    lineItems,
    totalMrp,
    productDiscount,
    subtotal,
    couponCode: code,
    coupon,
    couponValid,
    couponMessage,
    couponShortfall,
    couponDiscount,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    amountForFreeDelivery,
    freeDeliveryProgress,
    payable,
    totalSavings,
  };
}

export function findBestCoupon(
  subtotal: number,
  now: Date = new Date(),
): { coupon: Coupon; discount: number } | null {
  let best: { coupon: Coupon; discount: number } | null = null;

  for (const coupon of COUPONS) {
    if (!evaluateCoupon(coupon, subtotal, now).eligible) continue;
    const discount = calculateCouponDiscount(coupon, subtotal);
    if (discount <= 0) continue;
    if (
      !best ||
      discount > best.discount ||
      (discount === best.discount && coupon.minOrder < best.coupon.minOrder)
    ) {
      best = { coupon, discount };
    }
  }

  return best;
}
