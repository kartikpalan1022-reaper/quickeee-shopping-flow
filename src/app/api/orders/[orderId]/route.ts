import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/mongodb";
import { findOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  const { orderId } = await context.params;

  if (!/^[A-Za-z0-9-]{6,32}$/.test(orderId)) {
    return NextResponse.json(
      { ok: false, error: "That order ID does not look right." },
      { status: 400, headers: noStore },
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Order storage is not configured." },
      { status: 503, headers: noStore },
    );
  }

  try {
    const order = await findOrder(orderId);
    if (!order) {
      return NextResponse.json(
        { ok: false, error: "We could not find that order." },
        { status: 404, headers: noStore },
      );
    }
    return NextResponse.json({ ok: true, order }, { headers: noStore });
  } catch (error) {
    console.error("[orders] lookup failed", error);
    return NextResponse.json(
      { ok: false, error: "Order storage is not responding right now." },
      { status: 503, headers: noStore },
    );
  }
}
