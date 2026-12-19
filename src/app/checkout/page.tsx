import type { Metadata } from "next";
import { CheckoutClient } from "@/components/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Mock checkout for GULLY GRAVITY: delivery address, delivery slot, UPI, card, net banking and cash on delivery.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
