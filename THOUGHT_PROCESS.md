# Thought process

## Goal
Build a bold five-screen shopping flow (listing, bag, coupons, checkout/payment, success) for an original Indian streetwear store called GULLY GRAVITY.

## Key decisions
- Store name GULLY GRAVITY. In-house streetwear plus curated brands.
- Next.js 16 App Router, React 19, TypeScript, plain global CSS, MongoDB driver, Zod, lucide-react.
- Theme: "NIGHT SHIFT" - midnight indigo base, violet, mint, rose, sun accents, Syne + DM Sans, soft glass cards. The first pass used a neo-brutalist cream/saffron/lime look; it was replaced because it looked copied.
- Products and orders live in MongoDB. Coupons live in `data/coupons.json` as a rulebook.
- Client never sends prices. The server recomputes totals and coupon validity.
- Card payloads send only network and last4. UPI IDs are masked before storage.

## State and persistence
- One store context holds bag, wishlist, coupon code, addresses, selected address and last payment method.
- State is saved to localStorage under `gully-gravity-store-v1`. Bag survives refresh.
- Last order is kept in sessionStorage for the success page when MongoDB is not configured.

## Pricing and coupons
- `calculateTotals` computes MRP, product discount, coupon discount, delivery fee and payable.
- Free delivery above Rs. 999, else Rs. 49. "Add Rs. X more" is shown on the bag.
- `evaluateCoupon` checks existence, expiry, minimum order and excludes other coupons.
- `findBestCoupon` picks the best available coupon for the current bag.
- Only one coupon at a time. Manual entry shows clear errors.

## Checkout
- Mocked payments only. UPI apps plus UPI ID with validation. Card grouped in fours with MM/YY, CVV, name and network detection. Net banking quick picks and full list. COD only under Rs. 5,000.
- Pay button shows the exact amount and stays disabled until valid. Processing state blocks double taps. `fail@upi` triggers a failure path with retry.
- Address: saved, change, add. Order summary is sticky on mobile and a side panel on desktop.

## Success
- Success animation, order ID, amount, method, date and time, items, estimated delivery.
- Continue shopping clears the bag and returns to listing. Receipt can be downloaded or shared.

## Accessibility and responsiveness
- Responsive from 360px to 1440px. Loading and empty states. Focus styles and a skip link. Reduced motion is respected.

## Files
- `src/lib/pricing.ts` - totals, coupons, helpers
- `src/app/api/orders/route.ts` - order creation and validation
- `src/components/CheckoutClient.tsx` - checkout UI
- `src/components/SuccessClient.tsx` - success UI
- `src/components/StoreProvider.tsx` - client state and persistence