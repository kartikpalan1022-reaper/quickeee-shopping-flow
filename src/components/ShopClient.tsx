"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  Heart,
  RefreshCw,
  Search,
  SearchX,
  Ticket,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { VariantSheet } from "@/components/VariantSheet";
import { discountPercent } from "@/lib/format";
import type { Product } from "@/lib/types";

const CATEGORIES = ["All", "Tees", "Hoodies", "Outerwear", "Bottoms", "Footwear", "Accessories"];

const PRICE_BANDS = [
  { id: "all", label: "All prices" },
  { id: "under-1500", label: "Under ₹1,500" },
  { id: "1500-2999", label: "₹1,500 – ₹2,999" },
  { id: "3000-plus", label: "₹3,000 and above" },
];

const SORT_OPTIONS = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount-desc", label: "Biggest discount" },
];

function matchesPriceBand(price: number, band: string): boolean {
  if (band === "under-1500") return price < 1500;
  if (band === "1500-2999") return price >= 1500 && price < 3000;
  if (band === "3000-plus") return price >= 3000;
  return true;
}

function ShopHero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-dots" aria-hidden="true" />
      <div className="container hero-grid">
        <div className="hero-copy">
          <p className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            DROP 01 · 20 PIECES · WINTER 2026
          </p>
          <h1 className="hero-title" id="hero-title">
            <span className="hero-line">WEAR THE</span>
            <span className="hero-line hero-line--marker">CHAOS.</span>
          </h1>
          <p className="hero-lede">
            Streetwear from the lanes — in-house drops and curated icons, picked for
            long rides, late shifts and zero dull outfits.
          </p>
          <div className="hero-actions">
            <a href="#catalogue" className="btn btn-dark btn-lg">
              Shop the drop
              <ArrowDownRight size={20} aria-hidden="true" />
            </a>
            <Link href="/coupons" className="btn btn-paper btn-lg">
              <Ticket size={18} aria-hidden="true" />
              See coupons
            </Link>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>Pieces in drop</dt>
              <dd>20</dd>
            </div>
            <div>
              <dt>Free delivery above</dt>
              <dd>₹999</dd>
            </div>
            <div>
              <dt>Real money taken</dt>
              <dd>₹0</dd>
            </div>
          </dl>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="hero-card hero-card--back">
            <img src="https://res.cloudinary.com/l9jlqk7b/image/upload/v1797717693/gully-gravity/sagcxaala0bzb1yt0ziv.jpg" alt="" />
            <span className="hero-mini-tag">FASTEST IN THE LANE</span>
          </div>
          <div className="hero-card hero-card--main">
            <img src="https://res.cloudinary.com/l9jlqk7b/image/upload/v1797717695/gully-gravity/ocpgfw630rz8z2jk6kro.jpg" alt="" />
            <div className="hero-card-tag">
              <span>STORM SEASON</span>
              <strong>Toofan Hoodie</strong>
              <span>
                ₹2,499 <s>₹3,999</s>
              </span>
            </div>
          </div>
          <div className="hero-sticker">
            100%
            <br />
            MOCK
            <br />
            CHECKOUT
          </div>
          <div className="hero-roundel">
            <span>FREE DELIVERY</span>
            <strong>₹999+</strong>
            <span className="hero-roundel-arrow">↗</span>
          </div>
          <div className="hero-spark hero-spark--one">✦</div>
          <div className="hero-spark hero-spark--two">✦</div>
        </div>
      </div>
    </section>
  );
}

function SkeletonGrid() {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="sk sk-media" />
          <div className="sk-lines">
            <div className="sk sk-line sk-line--short" />
            <div className="sk sk-line sk-line--title" />
            <div className="sk sk-line sk-line--price" />
            <div className="sk sk-line sk-line--button" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ShopClient() {
  const { state, toggleWishlist } = useStore();
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [priceBand, setPriceBand] = useState("all");
  const [sort, setSort] = useState("featured");
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setError(null);
      try {
        const [response] = await Promise.all([
          fetch("/api/products", { cache: "no-store" }),
          new Promise((resolve) => setTimeout(resolve, 450)),
        ]);
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error || "The rack could not be loaded right now.");
        }
        const data = (await response.json()) as { products?: Product[] };
        if (!cancelled) {
          setProducts(Array.isArray(data.products) ? data.products : []);
          setLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Something went wrong while loading the rack.",
          );
          setLoading(false);
        }
      }
    }

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = products.filter((product) => {
      const matchesQuery =
        !needle ||
        [product.name, product.brand, product.category, product.badge]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      const matchesCategory = category === "All" || product.category === category;
      const matchesPrice = matchesPriceBand(product.price, priceBand);
      const matchesWishlist = !wishlistOnly || state.wishlist.includes(product.id);
      return matchesQuery && matchesCategory && matchesPrice && matchesWishlist;
    });

    if (sort === "price-asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "price-desc") return [...list].sort((a, b) => b.price - a.price);
    if (sort === "discount-desc") {
      return [...list].sort(
        (a, b) =>
          discountPercent(b.price, b.mrp) - discountPercent(a.price, a.mrp) ||
          a.price - b.price,
      );
    }
    return list;
  }, [products, query, category, priceBand, sort, wishlistOnly, state.wishlist]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    category !== "All" ||
    priceBand !== "all" ||
    wishlistOnly ||
    sort !== "featured";

  function resetFilters() {
    setQuery("");
    setCategory("All");
    setPriceBand("all");
    setSort("featured");
    setWishlistOnly(false);
  }

  function handleToggleWishlist(product: Product) {
    const willAdd = !state.wishlist.includes(product.id);
    toggleWishlist(product.id);
    showToast(
      willAdd
        ? `${product.name} saved to your wishlist.`
        : `${product.name} removed from your wishlist.`,
    );
  }

  return (
    <>
      <ShopHero />

      <section className="catalogue container" id="catalogue" aria-labelledby="catalogue-title">
        <div className="catalogue-head">
          <div>
            <p className="kicker">THE RACK / {products.length || 15} PIECES</p>
            <h2 className="section-title" id="catalogue-title">
              PICK YOUR <span>POISON.</span>
            </h2>
          </div>
          <p className="section-note">
            Search it, sort it, filter it. Every price is in rupees and every checkout is
            a safe mock.
          </p>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="product-search">
              Search products
            </label>
            <input
              id="product-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the rack: hoodie, sneaker, cap..."
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="filter-row" role="group" aria-label="Filter by category">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                className={`filter-chip ${category === item ? "is-active" : ""}`}
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
            <button
              type="button"
              className={`filter-chip filter-chip--wish ${wishlistOnly ? "is-active" : ""}`}
              aria-pressed={wishlistOnly}
              onClick={() => setWishlistOnly((value) => !value)}
            >
              <Heart
                size={14}
                fill={wishlistOnly ? "currentColor" : "none"}
                aria-hidden="true"
              />
              Wishlist
              {state.hydrated && state.wishlist.length > 0 ? (
                <span className="chip-count">{state.wishlist.length}</span>
              ) : null}
            </button>
          </div>

          <div className="select-row">
            <div className="select-field">
              <label htmlFor="price-filter">Price</label>
              <select
                id="price-filter"
                value={priceBand}
                onChange={(event) => setPriceBand(event.target.value)}
              >
                {PRICE_BANDS.map((band) => (
                  <option key={band.id} value={band.id}>
                    {band.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="select-field">
              <label htmlFor="sort-order">Sort by</label>
              <select
                id="sort-order"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="results-line" aria-live="polite">
          {!loading && !error ? (
            <p>
              Showing <strong>{filtered.length}</strong> of <strong>{products.length}</strong>{" "}
              {products.length === 1 ? "piece" : "pieces"}
              {wishlistOnly ? " in your wishlist" : ""}
            </p>
          ) : (
            <p>{loading ? "Checking the rack..." : "The rack is waiting."}</p>
          )}
          {hasActiveFilters && !loading && !error ? (
            <button type="button" className="text-btn" onClick={resetFilters}>
              <RefreshCw size={14} aria-hidden="true" />
              Clear all filters
            </button>
          ) : null}
        </div>

        {loading ? (
          <div aria-busy="true" aria-live="polite">
            <p className="sr-only">Loading products from the rack.</p>
            <SkeletonGrid />
          </div>
        ) : error ? (
          <div className="state-card state-card--error" role="alert">
            <div className="state-icon" aria-hidden="true">
              <RefreshCw size={30} />
            </div>
            <p className="kicker">CONNECTION DROPPED</p>
            <h3>The rack is not loading.</h3>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="state-card">
            <div className="state-icon" aria-hidden="true">
              <SearchX size={30} />
            </div>
            <p className="kicker">ZERO MATCHES</p>
            <h3>{wishlistOnly && state.wishlist.length === 0 ? "Your wishlist is empty." : "No pieces match that vibe."}</h3>
            <p>
              {wishlistOnly && state.wishlist.length === 0
                ? "Tap the heart on any piece and it will wait for you here."
                : "Try a shorter search, another category or a wider price band."}
            </p>
            <button type="button" className="btn btn-dark" onClick={resetFilters}>
              <RefreshCw size={16} aria-hidden="true" />
              Reset the filters
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                wished={state.wishlist.includes(product.id)}
                onToggleWishlist={handleToggleWishlist}
                onAdd={(item) => setActiveProduct(item)}
              />
            ))}
          </div>
        )}
      </section>

      <VariantSheet product={activeProduct} onClose={() => setActiveProduct(null)} />
    </>
  );
}
