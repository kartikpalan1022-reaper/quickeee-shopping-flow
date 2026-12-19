"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Truck,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { formatINR } from "@/lib/format";
import {
  bagKey,
  findBestCoupon,
  getProduct,
  MAX_QTY,
  PRODUCTS,
} from "@/lib/pricing";

function BagSkeleton() {
  return (
    <div className="bag-layout" aria-busy="true">
      <p className="sr-only">Loading your bag from this device.</p>
      <div className="bag-items">
        {[0, 1].map((item) => (
          <div className="bag-item bag-item--skeleton" key={item} aria-hidden="true">
            <div className="sk sk-bag-media" />
            <div className="sk-bag-lines">
              <div className="sk sk-line sk-line--short" />
              <div className="sk sk-line sk-line--title" />
              <div className="sk sk-line sk-line--price" />
              <div className="sk sk-line sk-line--button" />
            </div>
          </div>
        ))}
      </div>
      <aside className="bag-summary bag-summary--skeleton" aria-hidden="true">
        <div className="sk sk-line sk-line--short" />
        <div className="sk sk-line sk-line--title" />
        <div className="sk sk-line" />
        <div className="sk sk-line" />
        <div className="sk sk-line sk-line--button" />
      </aside>
    </div>
  );
}

export function BagClient() {
  const {
    state,
    hydrated,
    totals,
    updateQuantity,
    changeVariant,
    removeItem,
    moveToWishlist,
    addToBag,
    removeCoupon,
  } = useStore();
  const { showToast } = useToast();

  const bestOffer = findBestCoupon(totals.subtotal);

  function handleRemove(key: string) {
    const item = state.bag.find((entry) => bagKey(entry.productId, entry.variant) === key);
    if (!item) return;
    const product = getProduct(item.productId, PRODUCTS);
    if (!product) return;

    removeItem(key);
    showToast(`${product.name} removed from your bag.`, {
      actionLabel: "Undo",
      duration: 6500,
      onAction: () => {
        addToBag(item.productId, item.variant, item.quantity);
        showToast(`${product.name} (${item.variant}) is back in your bag.`);
      },
    });
  }

  function handleMoveToWishlist(key: string) {
    const item = state.bag.find((entry) => bagKey(entry.productId, entry.variant) === key);
    if (!item) return;
    const product = getProduct(item.productId, PRODUCTS);
    if (!product) return;
    moveToWishlist(key);
    showToast(`${product.name} moved to your wishlist.`);
  }

  function handleVariantChange(key: string, variant: string) {
    changeVariant(key, variant);
  }

  return (
    <div className="page page--bag">
      <div className="container">
        <div className="page-head">
          <Link href="/" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Keep shopping
          </Link>
          <div className="page-head-row">
            <div>
              <p className="kicker">STEP 01 / YOUR PICKS</p>
              <h1 className="page-title">
                YOUR <span>BAG.</span>
              </h1>
            </div>
            {hydrated ? (
              <div className="count-stamp" aria-label={`${totals.itemCount} items in bag`}>
                <strong>{totals.itemCount}</strong>
                <span>{totals.itemCount === 1 ? "piece" : "pieces"}</span>
              </div>
            ) : null}
          </div>
        </div>

        {!hydrated ? (
          <BagSkeleton />
        ) : totals.itemCount === 0 ? (
          <div className="empty-state">
            <div className="empty-illustration" aria-hidden="true">
              <ShoppingBag size={54} strokeWidth={1.8} />
              <span className="empty-zero">0</span>
            </div>
            <p className="kicker">EMPTY BAG, CLEAR MIND</p>
            <h2>NOTHING HERE YET.</h2>
            <p className="empty-copy">
              The rack is full of loud tees, clean kicks and warm layers. Go pick a
              favourite and it will wait for you here, even after a refresh.
            </p>
            <div className="empty-actions">
              <Link href="/" className="btn btn-primary btn-lg">
                Back to the rack
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/coupons" className="text-btn">
                <Ticket size={16} aria-hidden="true" />
                Peek at coupons
              </Link>
            </div>
          </div>
        ) : (
          <div className="bag-layout">
            <section className="bag-items" aria-label="Items in your bag">
              <div className="bag-items-head">
                <h2>IN THE BAG</h2>
                <Link href="/#catalogue" className="text-btn">
                  <Plus size={15} aria-hidden="true" />
                  Add more pieces
                </Link>
              </div>

              {totals.lineItems.map((item) => {
                const { product } = item;
                const selectId = `variant-${item.key.replace(/[^a-zA-Z0-9]+/g, "-")}`;
                return (
                  <article className="bag-item" key={item.key}>
                    <Link href="/#catalogue" className="bag-item-media" aria-label={`View ${product.name} on the rack`}>
                      <img src={product.image} alt="" loading="lazy" decoding="async" />
                    </Link>

                    <div className="bag-item-main">
                      <div className="bag-item-top">
                        <div>
                          <span className="card-brand">{product.brand}</span>
                          <h3 className="bag-item-name">{product.name}</h3>
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Remove ${product.name} from bag`}
                          onClick={() => handleRemove(item.key)}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="bag-item-variant">
                        <label htmlFor={selectId}>{product.variantLabel}</label>
                        <select
                          id={selectId}
                          value={item.variant}
                          onChange={(event) => handleVariantChange(item.key, event.target.value)}
                        >
                          {product.variants.map((variant) => (
                            <option key={variant} value={variant}>
                              {variant}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="bag-item-bottom">
                        <div
                          className="qty-stepper"
                          role="group"
                          aria-label={`Quantity for ${product.name}`}
                        >
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${product.name}`}
                            disabled={item.quantity <= 1}
                            onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          >
                            <Minus size={16} aria-hidden="true" />
                          </button>
                          <span aria-live="polite" aria-atomic="true">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${product.name}`}
                            disabled={item.quantity >= MAX_QTY}
                            onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          >
                            <Plus size={16} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="bag-item-price">
                          <strong>{formatINR(item.lineTotal)}</strong>
                          <span className="unit-note">
                            {formatINR(item.unitPrice)} each ·{" "}
                            <s aria-label={`MRP ${formatINR(item.lineMrp)}`}>
                              {formatINR(item.lineMrp)}
                            </s>
                          </span>
                        </div>
                      </div>

                      <div className="bag-item-actions">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => handleRemove(item.key)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Remove
                        </button>
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => handleMoveToWishlist(item.key)}
                        >
                          <Heart size={14} aria-hidden="true" />
                          Move to wishlist
                        </button>
                        {item.quantity >= MAX_QTY ? (
                          <span className="qty-note">Max {MAX_QTY} per style</span>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            <aside className="bag-summary" aria-label="Price summary">
              <p className="kicker">THE DAMAGE</p>
              <h2 className="summary-title">PRICE BREAKDOWN</h2>

              {totals.totalSavings > 0 ? (
                <p className="saving-callout">
                  <Sparkles size={16} aria-hidden="true" />
                  You&apos;re saving <strong>{formatINR(totals.totalSavings)}</strong>
                </p>
              ) : null}

              {totals.couponCode ? (
                <div className={`applied-coupon ${totals.couponValid ? "" : "is-invalid"}`}>
                  <div className="applied-coupon-top">
                    <span className="applied-coupon-icon" aria-hidden="true">
                      {totals.couponValid ? <Ticket size={16} /> : <AlertTriangle size={16} />}
                    </span>
                    <div>
                      <span className="applied-coupon-label">
                        {totals.couponValid ? "COUPON APPLIED" : "COUPON NOT APPLIED"}
                      </span>
                      <strong className="applied-coupon-code">{totals.couponCode}</strong>
                      <span className="applied-coupon-text">
                        {totals.couponValid && totals.coupon
                          ? `${totals.coupon.title} · −${formatINR(totals.couponDiscount)}`
                          : `${totals.couponMessage ?? "This code cannot be used right now."} The discount is not applied.`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="remove-link"
                    onClick={() => {
                      removeCoupon();
                      showToast("Coupon removed. Totals updated.");
                    }}
                    aria-label={`Remove coupon ${totals.couponCode}`}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <Link href="/coupons" className="coupon-teaser">
                  <span className="coupon-teaser-icon" aria-hidden="true">
                    <Ticket size={20} />
                  </span>
                  <span className="coupon-teaser-copy">
                    {bestOffer ? (
                      <>
                        <strong>Best offer: {bestOffer.coupon.code}</strong>
                        <span>Saves {formatINR(bestOffer.discount)} on this bag.</span>
                      </>
                    ) : (
                      <>
                        <strong>Have a coupon code?</strong>
                        <span>Find the best offer for your bag.</span>
                      </>
                    )}
                  </span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}

              <div className="delivery-meter">
                <div className="delivery-meter-top">
                  <Truck size={17} aria-hidden="true" />
                  {totals.amountForFreeDelivery > 0 ? (
                    <p>
                      Add <strong>{formatINR(totals.amountForFreeDelivery)}</strong> more for
                      free delivery
                    </p>
                  ) : (
                    <p>
                      <strong>Free delivery unlocked.</strong> Nice bag.
                    </p>
                  )}
                </div>
                <div
                  className="meter-track"
                  role="progressbar"
                  aria-label="Progress toward free delivery"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={totals.freeDeliveryProgress}
                >
                  <span style={{ width: `${totals.freeDeliveryProgress}%` }} />
                </div>
                <p className="meter-note">
                  Free above ₹999, otherwise ₹49. Delivery is calculated after discounts.
                </p>
              </div>

              <dl className="breakdown">
                <div>
                  <dt>Total MRP</dt>
                  <dd>{formatINR(totals.totalMrp)}</dd>
                </div>
                <div className="is-discount">
                  <dt>Product discount</dt>
                  <dd>−{formatINR(totals.productDiscount)}</dd>
                </div>
                <div className="is-discount">
                  <dt>
                    Coupon discount
                    {totals.couponCode && totals.couponValid ? (
                      <span className="breakdown-code"> ({totals.couponCode})</span>
                    ) : null}
                  </dt>
                  <dd>
                    {totals.couponDiscount > 0
                      ? `−${formatINR(totals.couponDiscount)}`
                      : formatINR(0)}
                  </dd>
                </div>
                <div>
                  <dt>Delivery fee</dt>
                  <dd>
                    {totals.deliveryFee === 0 ? (
                      <span className="free-tag">FREE</span>
                    ) : (
                      formatINR(totals.deliveryFee)
                    )}
                  </dd>
                </div>
                <div className="breakdown-total">
                  <dt>Amount payable</dt>
                  <dd>{formatINR(totals.payable)}</dd>
                </div>
              </dl>

              <Link href="/checkout" className="btn btn-primary btn-lg btn-block checkout-cta">
                Proceed to checkout
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <p className="summary-secure">
                <ShieldCheck size={15} aria-hidden="true" />
                Totals stay in sync across bag, coupons and checkout. Payment is 100% mock.
              </p>
              {totals.couponCode && !totals.couponValid ? (
                <p className="summary-warning">
                  Remove the coupon or add more pieces before paying.
                </p>
              ) : null}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
