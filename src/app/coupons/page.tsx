import type { Metadata } from "next";
import { CouponsClient } from "@/components/CouponsClient";

export const metadata: Metadata = {
  title: "Coupon Docket",
  description:
    "Find and apply the best GULLY GRAVITY coupon: flat and percentage offers, locked deals and a manual code entry.",
};

export default function CouponsPage() {
  return <CouponsClient />;
}
