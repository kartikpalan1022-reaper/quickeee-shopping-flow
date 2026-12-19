import { NextResponse } from "next/server";
import { getProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { products, source } = await getProducts();
    return NextResponse.json(
      { products, source },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[products] failed to load catalogue", error);
    return NextResponse.json(
      {
        error: "The rack could not be loaded right now. Check the database connection and try again.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
