import type { Metadata, Viewport } from "next";
import { DM_Sans, Sora } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { StoreProvider } from "@/components/StoreProvider";
import { Ticker } from "@/components/Ticker";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";
import "./bag-coupons.css";
import "./checkout-success.css";

const displayFont = Sora({
  weight: ["600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
});

const bodyFont = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GULLY GRAVITY — Streetwear from the lanes",
    template: "%s · GULLY GRAVITY",
  },
  description:
    "GULLY GRAVITY is a bold Indian streetwear storefront: 20 pieces, live coupons, a persistent bag and a fully mocked checkout for the Quickeee engineering assignment.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0a1c",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <StoreProvider>
          <ToastProvider>
            <div className="site-shell">
              <Ticker />
              <Header />
              <main id="main" className="site-main">
                {children}
              </main>
              <Footer />
            </div>
          </ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
