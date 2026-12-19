// Uploads the product images in public/products to Cloudinary.
// Reads CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET from .env.local.
// Rewrites data/products.json so each product.image points at the Cloudinary URL.
// Run with: node scripts/upload-images.mjs

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function loadEnv() {
  const env = {};
  try {
    const text = readFileSync(join(root, ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (key) env[key] = value;
    }
  } catch {
    // .env.local may not exist; fall back to process.env
  }
  return { ...process.env, ...env };
}

const env = loadEnv();
const cloudName = env.CLOUDINARY_CLOUD_NAME;
const apiKey = env.CLOUDINARY_API_KEY;
const apiSecret = env.CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
  console.error("Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY or CLOUDINARY_API_SECRET in .env.local");
  process.exit(1);
}

const productsPath = join(root, "data", "products.json");
const products = JSON.parse(readFileSync(productsPath, "utf8"));
const imageDir = join(root, "public", "products");
const files = readdirSync(imageDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));

const urlByFile = new Map();

for (const file of files) {
  const filePath = join(imageDir, file);
  const buffer = readFileSync(filePath);
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "gully-gravity";
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer]), file);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", folder);

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Upload failed for ${file}: ${response.status} ${text}`);
  }
  const data = await response.json();
  urlByFile.set(file, data.secure_url);
  console.log(`Uploaded ${file} -> ${data.secure_url}`);
}

let updated = 0;
for (const product of products) {
  if (typeof product.image !== "string") continue;
  const match = product.image.match(/\/products\/(.+)$/);
  if (!match) continue;
  const file = match[1];
  const url = urlByFile.get(file);
  if (url) {
    product.image = url;
    updated += 1;
  }
}

writeFileSync(productsPath, JSON.stringify(products, null, 2) + "\n", "utf8");
console.log(`Updated ${updated} product images in data/products.json.`);