import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const source = fs.readFileSync(filePath, "utf8");
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Missing MONGODB_URI. Add your Atlas connection string to .env.local first.");
  process.exit(1);
}

const dbName = process.env.MONGODB_DB?.trim() || "gully_gravity";
const products = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "data/products.json"), "utf8"),
);

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });

try {
  await client.connect();
  const db = client.db(dbName);
  const productsCollection = db.collection("products");

  await productsCollection.createIndex({ id: 1 }, { unique: true });
  await productsCollection.bulkWrite(
    products.map((product, index) => ({
      updateOne: {
        filter: { id: product.id },
        update: { $set: { ...product, order: index } },
        upsert: true,
      },
    })),
  );
  await productsCollection.deleteMany({
    id: { $nin: products.map((product) => product.id) },
  });

  await db.collection("orders").createIndex({ orderId: 1 }, { unique: true });

  const count = await productsCollection.countDocuments();
  console.log(`Seeded ${count} products into ${dbName}.products`);
  console.log(`Ensured unique orderId index on ${dbName}.orders`);
} finally {
  await client.close();
}
