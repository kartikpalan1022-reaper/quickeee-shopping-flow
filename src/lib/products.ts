import { getDb } from "@/lib/mongodb";
import { PRODUCTS } from "@/lib/pricing";
import type { Product } from "@/lib/types";

interface ProductDocument extends Product {
  order: number;
}

function productOperations() {
  return PRODUCTS.map((product, index) => ({
    updateOne: {
      filter: { id: product.id },
      update: { $set: { ...product, order: index } satisfies ProductDocument },
      upsert: true,
    },
  }));
}

async function seedIntoDatabase(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const collection = db.collection("products");
  await collection.createIndex({ id: 1 }, { unique: true });
  await collection.bulkWrite(productOperations());
}

/**
 * Reads products from MongoDB. If MONGODB_URI is not configured, the same
 * seed catalogue is returned so the UI is still usable for local review.
 */
export async function getProducts(): Promise<{
  products: Product[];
  source: "mongodb" | "seed";
}> {
  const db = await getDb();
  if (!db) {
    return { products: PRODUCTS, source: "seed" };
  }

  const collection = db.collection("products");
  await collection.createIndex({ id: 1 }, { unique: true });
  const count = await collection.countDocuments();

  if (count < PRODUCTS.length) {
    await collection.bulkWrite(productOperations());
  }

  const docs = await collection
    .find({}, { projection: { _id: 0 } })
    .sort({ order: 1 })
    .toArray();

  if (docs.length === 0) {
    return { products: PRODUCTS, source: "seed" };
  }

  const products = docs.map((doc) => {
    const { order: _order, ...product } = doc as unknown as ProductDocument;
    return product as Product;
  });

  return { products, source: "mongodb" };
}
