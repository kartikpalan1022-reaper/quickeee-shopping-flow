"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Loader2,
  Share2,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { copyText } from "@/lib/clipboard";
import { clearLastOrder, readLastOrder } from "@/lib/client-storage";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import type { Order } from "@/lib/types";

const CONFETTI_COLORS = ["#8f6bff", "#57f2c4", "#ffd25e", "#ff7aa8", "#f5f2ff"];
const CONFETTI = Array.from({ length: 22 }, (_, index) => ({
  left: (index * 37 + 7) % 100,
  delay: (index % 7) * 0.16,
  duration: 3.1 + (index % 5) * 0.32,
  rotate: (index * 53) % 360,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  round: index % 3 === 0,
}));

function buildReceipt(order: Order): string {
  const divider = "----------------------------------------";
  const items = order.items
    .map(
      (item) =>
        `  ${item.name} (${item.variantLabel}: ${item.variant}) x ${item.quantity}   ${formatINR(
          item.lineTotal,
        )}`,
    )
    .join("\n");

  return [
    "GULLY GRAVITY — MOCK PAYMENT RECEIPT",
    "========================================",
    `Order ID: ${order.orderId}`,
    `Placed: ${formatDateTime(order.createdAt)}`,
    `Payment method: ${order.payment.label}`,
    `Payment detail: ${order.payment.detail ?? "Mock payment"}`,
    "Status: CONFIRMED (mock)",
    "",
    "ITEMS",
    divider,
    items,
    divider,
    `Total MRP: ${formatINR(order.totals.totalMrp)}`,
    `Product discount: -${formatINR(order.totals.productDiscount)}`,
    `Coupon discount${order.couponCode ? ` (${order.couponCode})` : ""}: -${formatINR(
      order.totals.couponDiscount,
    )}`,
    `Delivery fee: ${
      order.totals.deliveryFee === 0 ? "FREE" : formatINR(order.totals.deliveryFee)
    }`,
    `Amount paid: ${formatINR(order.totals.payable)}`,
    "",
    "DELIVERY",
    divider,
    `${order.address.fullName} · +91 ${order.address.phone}`,
    `${order.address.line1}${order.address.line2 ? `, ${order.address.line2}` : ""}`,
    `${order.address.city}, ${order.address.state} — ${order.address.pincode}`,
    `Slot: ${order.deliverySlot.label}`,
    `Estimated delivery: ${formatDate(order.estimatedDeliveryDate)}`,
    "",
    "This is a mock receipt. No real payment was processed.",
  ].join("\n");
}

export function SuccessClient({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { clearAfterOrder } = useStore();
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const local = orderId ? readLastOrder(orderId) : null;

    if (local) {
      setOrder(local);
      setStatus("ready");
    }

    if (!orderId) {
      setStatus("missing");
      return;
    }

    async function loadOrder() {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as
          | { ok?: boolean; order?: Order }
          | null;
        if (!cancelled && response.ok && data?.ok && data.order) {
          setOrder(data.order);
          setStatus("ready");
          return;
        }
      } catch {
        // The local copy below is enough when storage is offline.
      }
      if (!cancelled && !local) setStatus("missing");
    }

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (status === "loading") {
    return (
      <div className="page page--success">
        <div className="container">
          <div className="state-card" role="status" aria-live="polite">
            <Loader2 className="spin" size={30} aria-hidden="true" />
            <p className="kicker">STAMPING YOUR RECEIPT</p>
            <h3>Pulling your order together…</h3>
          </div>
        </div>
      </div>
    );
  }

  if (status === "missing" || !order) {
    return (
      <div className="page page--success">
        <div className="container">
          <div className="empty-state">
            <div className="empty-illustration" aria-hidden="true">
              <ShieldCheck size={54} strokeWidth={1.8} />
              <span className="empty-zero">?</span>
            </div>
            <p className="kicker">NO RECEIPT FOUND</p>
            <h2>NO ORDER FOUND.</h2>
            <p className="empty-copy">
              This order link is incomplete or the receipt was cleared. If you just paid,
              your order might still be in your bag.
            </p>
            <div className="empty-actions">
              <Link href="/" className="btn btn-primary btn-lg">
                Back to the rack
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/bag" className="text-btn">
                View bag
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const safeOrder = order;
  const pieceCount = safeOrder.items.reduce((sum, item) => sum + item.quantity, 0);

  async function handleCopyOrderId() {
    const ok = await copyText(safeOrder.orderId);
    if (!ok) {
      showToast("Could not copy the order ID. Select it and copy manually.");
      return;
    }
    setCopied(true);
    showToast("Order ID copied.");
    window.setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadReceipt() {
    const receipt = buildReceipt(safeOrder);
    const blob = new Blob([receipt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `GULLY-GRAVITY-${safeOrder.orderId}-receipt.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("Receipt downloaded.");
  }

  async function handleShareReceipt() {
    const text = buildReceipt(safeOrder);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `GULLY GRAVITY order ${safeOrder.orderId}`,
          text,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    const ok = await copyText(text);
    showToast(
      ok
        ? "Receipt copied. Paste it anywhere to share."
        : "Could not share. Download the receipt instead.",
    );
  }

  function handleContinueShopping() {
    clearAfterOrder();
    clearLastOrder();
    router.push("/");
  }

  return (
    <div className="page page--success">
      <div className="success-confetti" aria-hidden="true">
        {CONFETTI.map((piece, index) => (
          <span
            key={index}
            className={`confetti-piece ${piece.round ? "is-round" : ""}`}
            style={
              {
                left: `${piece.left}%`,
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                backgroundColor: piece.color,
                transform: `rotate(${piece.rotate}deg)`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="container">
        <header className="success-hero">
          <div className="success-burst" aria-hidden="true">
            <span className="success-burst-ring" />
            <Check size={50} strokeWidth={3.2} />
          </div>
          <p className="kicker">ORDER CONFIRMED · MOCK PAYMENT</p>
          <h1 className="success-title">
            LOCKED <span>IN.</span>
          </h1>
          <p className="success-lede">
            Your pieces are being packed. This was a mock payment, so no real money
            moved anywhere — but the fit is very real.
          </p>

          <dl className="success-meta">
            <div className="success-meta-cell">
              <dt>Order ID</dt>
              <dd className="success-id-row">
                <strong>{safeOrder.orderId}</strong>
                <button
                  type="button"
                  className="success-copy-btn"
                  aria-label={`Copy order ID ${safeOrder.orderId}`}
                  onClick={handleCopyOrderId}
                >
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                </button>
              </dd>
            </div>
            <div className="success-meta-cell success-meta-cell--amount">
              <dt>Amount paid</dt>
              <dd>{formatINR(safeOrder.totals.payable)}</dd>
            </div>
            <div className="success-meta-cell">
              <dt>Payment method</dt>
              <dd>
                <strong>{safeOrder.payment.label}</strong>
                {safeOrder.payment.detail ? <span>{safeOrder.payment.detail}</span> : null}
              </dd>
            </div>
            <div className="success-meta-cell">
              <dt>Date &amp; time</dt>
              <dd>
                <strong>{formatDateTime(safeOrder.createdAt)}</strong>
                <span>IST · mock confirmation</span>
              </dd>
            </div>
          </dl>
        </header>

        <div className="success-grid">
          <section className="success-card" aria-labelledby="success-items-title">
            <div className="success-card-head">
              <h2 id="success-items-title">WHAT&apos;S COMING</h2>
              <span className="count-pill">
                {pieceCount} {pieceCount === 1 ? "piece" : "pieces"}
              </span>
            </div>

            <ul className="success-items">
              {safeOrder.items.map((item) => (
                <li key={`${item.productId}::${item.variant}`}>
                  <img src={item.image} alt="" loading="lazy" decoding="async" />
                  <div className="success-item-copy">
                    <span className="card-brand">{item.brand}</span>
                    <strong>{item.name}</strong>
                    <span>
                      {item.variantLabel}: {item.variant} · Qty {item.quantity}
                    </span>
                  </div>
                  <span className="success-item-price">{formatINR(item.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <div className="success-breakdown">
              <div>
                <span>Total MRP</span>
                <span>{formatINR(safeOrder.totals.totalMrp)}</span>
              </div>
              <div className="is-discount">
                <span>Product discount</span>
                <span>−{formatINR(safeOrder.totals.productDiscount)}</span>
              </div>
              {safeOrder.couponCode ? (
                <div className="is-discount">
                  <span>Coupon discount ({safeOrder.couponCode})</span>
                  <span>−{formatINR(safeOrder.totals.couponDiscount)}</span>
                </div>
              ) : null}
              <div>
                <span>Delivery fee</span>
                <span>
                  {safeOrder.totals.deliveryFee === 0
                    ? "FREE"
                    : formatINR(safeOrder.totals.deliveryFee)}
                </span>
              </div>
              <div className="success-breakdown-total">
                <span>Amount paid</span>
                <strong>{formatINR(safeOrder.totals.payable)}</strong>
              </div>
              {safeOrder.totals.totalSavings > 0 ? (
                <p className="saving-callout">
                  You saved <strong>{formatINR(safeOrder.totals.totalSavings)}</strong> on this order.
                </p>
              ) : null}
            </div>
          </section>

          <div className="success-side">
            <section className="success-card" aria-labelledby="success-delivery-title">
              <div className="success-card-head">
                <h2 id="success-delivery-title">DELIVERY</h2>
                <Truck size={20} aria-hidden="true" />
              </div>

              <div className="delivery-estimate">
                <span className="kicker">ESTIMATED DELIVERY</span>
                <strong>{formatDate(safeOrder.estimatedDeliveryDate)}</strong>
                <span>{safeOrder.deliverySlot.label}</span>
              </div>

              <address className="success-address">
                <strong>{safeOrder.address.fullName}</strong>
                <span>{safeOrder.address.line1}</span>
                {safeOrder.address.line2 ? <span>{safeOrder.address.line2}</span> : null}
                <span>
                  {safeOrder.address.city}, {safeOrder.address.state} —{" "}
                  {safeOrder.address.pincode}
                </span>
                <span>+91 {safeOrder.address.phone}</span>
              </address>
            </section>

            <section className="success-card success-actions-card" aria-labelledby="success-next-title">
              <h2 id="success-next-title">WHAT NEXT?</h2>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={handleContinueShopping}
              >
                Continue shopping
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <div className="success-action-row">
                <button type="button" className="btn btn-ghost" onClick={handleDownloadReceipt}>
                  <Download size={16} aria-hidden="true" />
                  Download receipt
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleShareReceipt}>
                  <Share2 size={16} aria-hidden="true" />
                  Share receipt
                </button>
              </div>
              <p className="success-footnote">
                Continue shopping clears your bag and returns to the rack. Your wishlist,
                saved addresses and last payment method stay on this device.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
