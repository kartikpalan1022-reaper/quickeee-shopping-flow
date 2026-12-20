# GULLY GRAVITY

A five-screen shopping flow built for the Quickeee engineering assignment.

Store: **GULLY GRAVITY**, an original Indian streetwear store. Screens: listing, bag, coupons, checkout/payment, success.

Live site: https://quickeee-shopping-flow-one.vercel.app
Live repo: https://github.com/kartikpalan1022-reaper/quickeee-shopping-flow

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- Plain global CSS (three files: globals, bag-coupons, checkout-success)
- MongoDB driver + Zod (server routes)
- lucide-react icons

## Deviation from assignment rules

The assignment says "No backend". This project adds MongoDB Atlas through server routes (`/api/products`, `/api/orders`, `/api/orders/[orderId]`). The reason: the user asked for Atlas with server routes. Payments stay fully mocked. Coupons stay a static rulebook in `data/coupons.json`. If `MONGODB_URI` is not set, products fall back to `data/products.json` and orders return `persisted: false`; the success page then uses the sessionStorage copy.

## Setup

```bash
npm install
cp .env.example .env.local
# add your MongoDB Atlas URI to .env.local
npm run seed        # optional, seeds 20 products
npm run dev         # http://localhost:3000
```

## Scripts

- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run typecheck` - TypeScript check
- `npm run seed` - upsert products into MongoDB

## Environment variables

- `MONGODB_URI` - MongoDB Atlas connection string (optional; app works without it)
- `MONGODB_DB` - database name, default `gully_gravity`

## Demo data

- 20 products in `data/products.json` with image, brand, name, price, MRP and discount %.
- 6 coupons in `data/coupons.json`: `GULLY200`, `FIRSTCHAOS`, `STREET15`, `TOOFAN500`, `CHAI100`, expired `REPUBLIC26`.

Test payment details (mock only):

- UPI ID that succeeds: `demo@upi`
- UPI ID that fails: `fail@upi`
- Test cards: Visa `4242 4242 4242 4242`, Mastercard `5555 5555 5555 4444`, RuPay `6521 5678 9012 3453`
- Saved demo cards end in 4242 and 4444
- COD is blocked above Rs. 5,000
- Free delivery above Rs. 999, else Rs. 49

## Cloudinary images (optional)

1. Create a free Cloudinary account.
2. Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` to `.env.local`.
3. Run `node scripts/upload-images.mjs`. It uploads the 20 images and rewrites `data/products.json`.
4. Run `npm run seed` again so MongoDB stores the new image URLs.
5. Add the same three variables to Vercel if you want them in production.

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Add `MONGODB_URI` and `MONGODB_DB` in Vercel project settings.
4. Deploy. Run `npm run seed` once against the production cluster if you want persisted products.

## Screenshots

All five screens captured on desktop (`1280×900`) and mobile (`390×844`):

| Screen | Desktop | Mobile |
| --- | :---: | :---: |
| **1. Listing** | ![Listing desktop](screenshots/01-listing-desktop.png) | <img src="screenshots/01-listing-mobile.png" alt="Listing mobile" width="220" /> |
| **2. Bag** | ![Bag desktop](screenshots/02-bag-desktop.png) | <img src="screenshots/02-bag-mobile.png" alt="Bag mobile" width="220" /> |
| **3. Coupons** | ![Coupons desktop](screenshots/03-coupons-desktop.png) | <img src="screenshots/03-coupons-mobile.png" alt="Coupons mobile" width="220" /> |
| **4. Checkout & Payment** | ![Checkout desktop](screenshots/04-checkout-desktop.png) | <img src="screenshots/04-checkout-mobile.png" alt="Checkout mobile" width="220" /> |
| **5. Order Confirmed** | ![Success desktop](screenshots/05-success-desktop.png) | <img src="screenshots/05-success-mobile.png" alt="Success mobile" width="220" /> |

## Notes

- Money is shown in Indian format, e.g. Rs. 1,299 and Rs. 12,499.
- Product images are stock photos from Unsplash and are used for the mock storefront.
- Brand name GULLY GRAVITY and its marks are fictional.