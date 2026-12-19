import type { Metadata } from "next";
import { ShopClient } from "@/components/ShopClient";

export const metadata: Metadata = {
  title: "Shop Drop 01",
  description:
    "Browse 15 streetwear pieces from GULLY GRAVITY. Search, filter, sort and add your size to the bag.",
};

export default function HomePage() {
  return <ShopClient />;
}
