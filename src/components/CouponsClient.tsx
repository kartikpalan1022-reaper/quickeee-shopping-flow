"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Lock,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { copyText } from "@/lib/clipboard";
import { formatDate, formatINR } from "@/lib/format";
import {
  calculateCouponDiscount,
  COUPONS,
  evaluateCoupon,
  findBestCoupon,
  getCoupon,
  normalizeCouponCode,
} from "@/lib/pricing";
import type { Coupon, CouponEvaluation } from "@/lib/types";

interface CouponRow {
  coupon: Coupon;
  evaluation: CouponEvaluation;
  discount: number;
}

interface CouponCardProps {
  row: CouponRow;
  subtotal: number;
  isBest: boolean;
  isApplied: boolean;
  appliedIsValid: boolean;
  expanded: boolean;
  copied: boolean;
  onToggleTerms: () => void;
  onCopy: () => void;
  onApply: (coupon: Coupon) => void;
  onRemove: () => void;
}

function CouponCard({
  row,
  subtotal,
  isBest,
  isApplied,
  appliedIsValid,
  expanded,
  copied,
  onToggleTerms,
  onCopy,
  onApply,
  onRemove,
}: CouponCardProps) {
  const { coupon, evaluation, discount } = row;
  const eligible = evaluation.eligible;
  const termsId = `terms-${coupon.code}`;

  return (
    <article
      className={`coupon-card ${isBest ? "is-best" : ""} ${
        eligible ? "" : "is-locked"
      } ${isApplied && appliedIsValid ? "is-applied" : ""}`}
    >
      {isBest && eligible ? (
        <span className="coupon-ribbon">
          <Sparkles size={13} aria-hidden="true" />
          BEST OFFER
        </span>
      ) : null}

      <div className="coupon-main">
        <div className="coupon-stub" aria-hidden="true">
          <span className="coupon-kind">
            {coupon.type === "flat" ? "FLAT" : "PERCENT"}
          </span>
          <strong className="coupon-value">
            {coupon.type === "flat" ? formatINR(coupon.value) : `${coupon.value}%`}
          </strong>
          <span className="coupon-stub-foot">
            {coupon.type === "flat"
              ? "OFF YOUR BAG"
              : `OFF · UP TO ${formatINR(coupon.maxDiscount ?? 0)}`}
          </span>
        </div>

        <div className="coupon-info">
          <div className="coupon-code-row">
            <code className="coupon-code">{coupon.code}</code>
            <button
              type="button"
              className="copy-btn"
              onClick={onCopy}
              aria-label={`Copy coupon code ${coupon.code}`}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>

          <h3 className="coupon-title">{coupon.title}</h3>
          <p className="coupon-desc">{coupon.description}</p>

          <div className="coupon-meta">
            <span>
              Min order <strong>{formatINR(coupon.minOrder)}</strong>
            </span>
            <span>
              Expires <strong>{formatDate(coupon.expiry)}</strong>
            </span>
          </div>

          {!eligible ? (
            <p className="coupon-reason">
              <Lock size={14} aria-hidden="true" />
              {evaluation.message ?? "This coupon is not available right now."}
            </p>
          ) : isApplied && appliedIsValid ? (
            <p className="coupon-saving">
              <Check size={14} aria-hidden="true" />
              Saves {formatINR(discount)} on your {formatINR(subtotal)} bag right now.
            </p>
          ) : null}

          <div className="coupon-actions">
            {eligible ? (
              isApplied && appliedIsValid ? (
                <>
                  <span className="applied-stamp">
                    <Check size={14} aria-hidden="true" />
                    APPLIED
                  </span>
                  <Link href="/bag" className="btn btn-primary btn-sm">
                    Back to bag
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <button type="button" className="text-btn" onClick={onRemove}>
                    Remove coupon
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  onClick={() => onApply(coupon)}
                >
                  {isBest ? "Apply best offer" : "Apply coupon"}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )
            ) : (
              <button type="button" className="btn btn-dark btn-sm" disabled>
                Apply coupon
              </button>
            )}

            <button
              type="button"
              className="text-btn terms-toggle"
              aria-expanded={expanded}
              aria-controls={termsId}
              onClick={onToggleTerms}
            >
              {expanded ? "Hide terms" : "View terms"}
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={`chevron ${expanded ? "is-open" : ""}`}
              />
            </button>
          </div>

          {expanded ? (
            <ul className="coupon-terms" id={termsId}>
              {coupon.terms.map((term) => (
                <li key={term}>{term}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function CouponsClient() {
  const router = useRouter();
  const { state, totals, applyCoupon, removeCoupon } = useStore();
  const { showToast } = useToast();

  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const { available, unavailable, best } = useMemo(() => {
    const now = new Date();
    const rows: CouponRow[] = COUPONS.map((coupon) => {
      const evaluation = evaluateCoupon(coupon, totals.subtotal, now);
      return {
        coupon,
        evaluation,
        discount: evaluation.eligible
          ? calculateCouponDiscount(coupon, totals.subtotal)
          : 0,
      };
    });

    const availableRows = rows
      .filter((row) => row.evaluation.eligible)
      .sort(
        (a, b) =>
          b.discount - a.discount || a.coupon.minOrder - b.coupon.minOrder,
      );
    const unavailableRows = rows
      .filter((row) => !row.evaluation.eligible)
      .sort((a, b) => {
        const aScore =
          a.evaluation.reason === "min-order"
            ? a.evaluation.shortfall
            : Number.MAX_SAFE_INTEGER;
        const bScore =
          b.evaluation.reason === "min-order"
            ? b.evaluation.shortfall
            : Number.MAX_SAFE_INTEGER;
        return aScore - bScore;
      });

    return {
      available: availableRows,
      unavailable: unavailableRows,
      best: findBestCoupon(totals.subtotal, now),
    };
  }, [totals.subtotal]);

  const appliedIsValid =
    Boolean(state.couponCode) &&
    totals.couponCode === state.couponCode &&
    totals.couponValid;

  function handleApply(coupon: Coupon) {
    const discount = calculateCouponDiscount(coupon, totals.subtotal);
    applyCoupon(coupon.code);
    showToast(`${coupon.code} applied. You saved ${formatINR(discount)}.`);
    router.push("/bag");
  }

  function handleRemove() {
    removeCoupon();
    showToast("Coupon removed. Totals updated.");
  }

  function handleManualApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeCouponCode(manualCode);
    if (!code) {
      setManualError("Type a coupon code first.");
      return;
    }

    const coupon = getCoupon(code);
    if (!coupon) {
      setManualError(`We could not find "${code}". Check the spelling and try again.`);
      return;
    }

    if (state.couponCode === code && totals.couponValid) {
      setManualError(`${code} is already applied to your bag.`);
      return;
    }

    const evaluation = evaluateCoupon(coupon, totals.subtotal);
    if (!evaluation.eligible) {
      if (evaluation.reason === "expired") {
        setManualError(
          `${code} expired on ${formatDate(coupon.expiry)}. Try one of the live codes below.`,
        );
      } else if (evaluation.reason === "min-order") {
        setManualError(`Add ${formatINR(evaluation.shortfall)} more to unlock ${code}.`);
      } else {
        setManualError(evaluation.message ?? `${code} cannot be applied right now.`);
      }
      return;
    }

    const discount = calculateCouponDiscount(coupon, totals.subtotal);
    setManualError("");
    applyCoupon(code);
    showToast(`${code} applied. You saved ${formatINR(discount)}.`);
    router.push("/bag");
  }

  async function handleCopy(code: string) {
    const ok = await copyText(code);
    if (!ok) {
      showToast("Could not copy. Select the code and copy it manually.");
      return;
    }
    setCopied(code);
    showToast(`${code} copied.`);
    window.setTimeout(() => {
      setCopied((current) => (current === code ? null : current));
    }, 1800);
  }

  const bestIsApplied = Boolean(best) && best?.coupon.code === state.couponCode && appliedIsValid;
  const lowestMinOrder = Math.min(...COUPONS.map((coupon) => coupon.minOrder));

  return (
    <div className="page page--coupons">
      <div className="container">
        <div className="page-head">
          <Link href="/bag" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to bag
          </Link>
          <div className="page-head-row">
            <div>
              <p className="kicker">STEP 02 / THE DEAL DOCKET</p>
              <h1 className="page-title">
                FIND YOUR <span>DEAL.</span>
              </h1>
            </div>
            <div className="bag-total-tag" aria-label={`Bag total ${formatINR(totals.subtotal)}`}>
              <Ticket size={18} aria-hidden="true" />
              <span>Bag total</span>
              <strong>{formatINR(totals.subtotal)}</strong>
            </div>
          </div>
          <p className="page-sub">
            Six codes. One at a time. Available ones are unlocked by your bag value;
            unavailable ones tell you exactly what is missing.
          </p>
        </div>

        <div className="coupon-top">
          <form className="manual-code" onSubmit={handleManualApply} noValidate>
            <label htmlFor="manual-code">Have a code? Type it here.</label>
            <div className="manual-row">
              <input
                id="manual-code"
                type="text"
                value={manualCode}
                onChange={(event) => {
                  setManualCode(event.target.value.toUpperCase());
                  if (manualError) setManualError("");
                }}
                placeholder="e.g. CHAI100"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                aria-invalid={Boolean(manualError)}
                aria-describedby={manualError ? "manual-code-error" : "manual-code-hint"}
              />
              <button type="submit" className="btn btn-dark">
                Apply code
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
            {manualError ? (
              <p className="field-error" id="manual-code-error" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                {manualError}
              </p>
            ) : (
              <p className="field-hint" id="manual-code-hint">
                One coupon at a time. Applying a new code replaces the old one.
              </p>
            )}
          </form>

          {best ? (
            <div className="best-banner">
              <Sparkles className="best-banner-spark" size={86} aria-hidden="true" />
              <div className="best-banner-copy">
                <p className="kicker">BEST OFFER RIGHT NOW</p>
                <h2>
                  <code>{best.coupon.code}</code> saves you {formatINR(best.discount)}
                </h2>
                <p>
                  {best.coupon.title} on your {formatINR(totals.subtotal)} bag.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => {
                  if (bestIsApplied) router.push("/bag");
                  else handleApply(best.coupon);
                }}
              >
                {bestIsApplied ? "Applied — back to bag" : "Apply best offer"}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="best-banner best-banner--quiet">
              <div className="best-banner-copy">
                <p className="kicker">BEST OFFER RIGHT NOW</p>
                <h2>{totals.itemCount === 0 ? "Your bag is waiting." : "No coupon is unlocked yet."}</h2>
                <p>
                  {totals.itemCount === 0
                    ? "Add a piece or two, then come back — the best live code will light up here."
                    : `The lowest minimum order is ${formatINR(lowestMinOrder)}. Add a little more to unlock a deal.`}
                </p>
              </div>
              <Link href="/" className="btn btn-dark">
                Browse the rack
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        <section className="coupon-section" aria-labelledby="available-title">
          <div className="coupon-section-head">
            <h2 id="available-title" className="section-title section-title--sm">
              AVAILABLE <span>({available.length})</span>
            </h2>
            <p>Ready to apply to this bag.</p>
          </div>

          {available.length === 0 ? (
            <p className="coupon-empty">
              No coupons are unlocked yet. Check the unavailable list below to see how
              much more to add.
            </p>
          ) : (
            <div className="coupon-list">
              {available.map((row) => (
                <CouponCard
                  key={row.coupon.code}
                  row={row}
                  subtotal={totals.subtotal}
                  isBest={best?.coupon.code === row.coupon.code}
                  isApplied={state.couponCode === row.coupon.code}
                  appliedIsValid={appliedIsValid}
                  expanded={expanded === row.coupon.code}
                  copied={copied === row.coupon.code}
                  onToggleTerms={() =>
                    setExpanded((current) =>
                      current === row.coupon.code ? null : row.coupon.code,
                    )
                  }
                  onCopy={() => handleCopy(row.coupon.code)}
                  onApply={handleApply}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          )}
        </section>

        <section className="coupon-section" aria-labelledby="unavailable-title">
          <div className="coupon-section-head">
            <h2 id="unavailable-title" className="section-title section-title--sm">
              UNAVAILABLE <span>({unavailable.length})</span>
            </h2>
            <p>Each one says why it cannot be used yet.</p>
          </div>

          {unavailable.length === 0 ? (
            <p className="coupon-empty">Every coupon is available on this bag. Go wild.</p>
          ) : (
            <div className="coupon-list">
              {unavailable.map((row) => (
                <CouponCard
                  key={row.coupon.code}
                  row={row}
                  subtotal={totals.subtotal}
                  isBest={false}
                  isApplied={state.couponCode === row.coupon.code}
                  appliedIsValid={appliedIsValid}
                  expanded={expanded === row.coupon.code}
                  copied={copied === row.coupon.code}
                  onToggleTerms={() =>
                    setExpanded((current) =>
                      current === row.coupon.code ? null : row.coupon.code,
                    )
                  }
                  onCopy={() => handleCopy(row.coupon.code)}
                  onApply={handleApply}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
