import type { Metadata } from "next";
import { SuccessClient } from "@/components/SuccessClient";

export const metadata: Metadata = {
  title: "Order Confirmed",
  description:
    "Your GULLY GRAVITY mock order is confirmed. View the order ID, amount paid, delivery estimate and receipt.",
};

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const params = await searchParams;
  const orderId = typeof params.order === "string" ? params.order : "";
  return <SuccessClient orderId={orderId} />;
}
