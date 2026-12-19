"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

const NAV_LINKS = [
  { href: "/", label: "Shop" },
  { href: "/coupons", label: "Deals" },
];

export function Header() {
  const pathname = usePathname();
  const { bagCount, hydrated } = useStore();
  const count = hydrated ? bagCount : 0;
  const bagActive =
    pathname === "/bag" || pathname === "/checkout" || pathname.startsWith("/success");
  const countLabel = `${count} ${count === 1 ? "item" : "items"}`;

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo" aria-label="GULLY GRAVITY — home">
          <span className="logo-mark" aria-hidden="true">
            GG
          </span>
          <span className="logo-copy" aria-hidden="true">
            <strong>GULLY</strong>
            <span>GRAVITY</span>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`nav-link ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="header-actions">
          <Link
            href="/bag"
            className={`bag-link ${bagActive ? "is-active" : ""}`}
            aria-label={`Open bag, ${countLabel}`}
            aria-current={pathname === "/bag" ? "page" : undefined}
          >
            <ShoppingBag size={20} strokeWidth={2.2} aria-hidden="true" />
            <span className="bag-link-label" aria-hidden="true">
              Bag
            </span>
            <span className="bag-count" aria-hidden="true">
              {count > 99 ? "99+" : count}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
