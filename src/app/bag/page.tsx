import type { Metadata } from "next";
import { BagClient } from "@/components/BagClient";

export const metadata: Metadata = {
  title: "Your Bag",
  description:
    "Review your GULLY GRAVITY bag: variants, quantities, coupon savings, delivery fee and final amount payable.",
};

export default function BagPage() {
  return <BagClient />;
}
