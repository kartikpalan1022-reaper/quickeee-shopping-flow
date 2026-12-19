"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { discountPercent, formatINR } from "@/lib/format";
import type { Product } from "@/lib/types";

interface VariantSheetProps {
  product: Product | null;
  onClose: () => void;
}

export function VariantSheet({ product, onClose }: VariantSheetProps) {
  const router = useRouter();
  const { addToBag } = useStore();
  const { showToast } = useToast();
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");

  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const firstOptionRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setSelected("");
    setError("");
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;

    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const root = sheetRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [product]);

  if (!product) return null;

  const off = discountPercent(product.price, product.mrp);
  const labelLower = product.variantLabel.toLowerCase();

  function handleAdd() {
    if (!product) return;
    if (!selected) {
      setError(`Pick a ${labelLower} first.`);
      firstOptionRef.current?.focus();
      return;
    }
    addToBag(product.id, selected, 1);
    showToast(`${product.name} (${selected}) added to bag.`, {
      actionLabel: "View bag",
      onAction: () => router.push("/bag"),
    });
    onCloseRef.current();
  }

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="variant-sheet-title"
        ref={sheetRef}
      >
        <button
          type="button"
          className="sheet-close"
          aria-label={`Close ${product.name} options`}
          onClick={() => onCloseRef.current()}
          ref={closeRef}
        >
          <X size={22} aria-hidden="true" />
        </button>

        <div className="sheet-grid">
          <div className="sheet-media">
            <img
              src={product.image}
              alt={`${product.brand} ${product.name}`}
              decoding="async"
            />
            <span className="discount-tag">{off}% OFF</span>
          </div>

          <div className="sheet-body">
            <p className="kicker">
              {product.brand} / {product.category}
            </p>
            <h2 id="variant-sheet-title" className="sheet-title">
              {product.name}
            </h2>
            <p className="sheet-desc">{product.description}</p>

            <div className="price-row sheet-price">
              <span className="price-now">{formatINR(product.price)}</span>
              <s className="price-mrp" aria-label={`MRP ${formatINR(product.mrp)}`}>
                {formatINR(product.mrp)}
              </s>
              <span className="price-save">Save {formatINR(product.mrp - product.price)}</span>
            </div>

            <fieldset
              className="variant-fieldset"
              aria-describedby={error ? "variant-sheet-error" : undefined}
            >
              <legend>
                Pick your {labelLower} <span aria-hidden="true">*</span>
              </legend>
              <div className="variant-options">
                {product.variants.map((variant, index) => {
                  const active = selected === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      className={`variant-option ${active ? "is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() => {
                        setSelected(variant);
                        setError("");
                      }}
                      ref={index === 0 ? firstOptionRef : undefined}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {error ? (
              <p className="field-error" id="variant-sheet-error" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block sheet-add"
              onClick={handleAdd}
            >
              {selected
                ? `Add to bag · ${formatINR(product.price)}`
                : `Pick a ${labelLower}`}
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            <p className="sheet-note">
              Free delivery above ₹999 · One coupon at a time · 100% mock checkout
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
