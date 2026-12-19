"use client";

import { Heart, Plus } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/format";
import type { Product } from "@/lib/types";

interface ProductCardProps {
  product: Product;
  wished: boolean;
  onToggleWishlist: (product: Product) => void;
  onAdd: (product: Product, opener: HTMLButtonElement) => void;
}

export function ProductCard({
  product,
  wished,
  onToggleWishlist,
  onAdd,
}: ProductCardProps) {
  const off = discountPercent(product.price, product.mrp);

  return (
    <article className="product-card">
      <div className="card-media">
        <img
          src={product.image}
          alt={`${product.brand} ${product.name}`}
          loading="lazy"
          decoding="async"
        />
        <span className="card-badge">{product.badge}</span>
        <button
          type="button"
          className={`wish-btn ${wished ? "is-active" : ""}`}
          aria-pressed={wished}
          aria-label={`${wished ? "Remove" : "Add"} ${product.name} ${
            wished ? "from" : "to"
          } wishlist`}
          onClick={() => onToggleWishlist(product)}
        >
          <Heart size={18} fill={wished ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        <span className="discount-tag" aria-label={`${off} percent off`}>
          {off}% OFF
        </span>
      </div>

      <div className="card-body">
        <div className="card-topline">
          <span className="card-brand">{product.brand}</span>
          <span className="card-cat">{product.category}</span>
        </div>
        <h3 className="card-name">{product.name}</h3>
        <div className="price-row">
          <span className="price-now">{formatINR(product.price)}</span>
          <s className="price-mrp" aria-label={`MRP ${formatINR(product.mrp)}`}>
            {formatINR(product.mrp)}
          </s>
        </div>
        <p className="variant-hint">
          {product.variants.length} {product.variantLabel.toLowerCase()} options
        </p>
        <button
          type="button"
          className="btn btn-dark btn-block card-add"
          onClick={(event) => onAdd(product, event.currentTarget)}
          aria-label={`Choose a ${product.variantLabel.toLowerCase()} and add ${product.name} to bag`}
        >
          Add to bag
          <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
