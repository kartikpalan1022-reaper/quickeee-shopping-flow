import { getDb } from "@/lib/mongodb";
import type { Order } from "@/lib/types";

const ORDERS_COLLECTION = "orders";

export async function saveOrder(order: Order): Promise<{ persisted: boolean }> {
  const db = await getDb();
  if (!db) return { persisted: false };

  const collection = db.collection(ORDERS_COLLECTION);
  await collection.createIndex({ orderId: 1 }, { unique: true });
  await collection.insertOne({
    ...order,
    createdAt: new Date(order.createdAt),
    storedAt: new Date(),
  });
  return { persisted: true };
}

export async function findOrder(orderId: string): Promise<Order | null> {
  const db = await getDb();
  if (!db) return null;

  const doc = await db
    .collection(ORDERS_COLLECTION)
    .findOne({ orderId }, { projection: { _id: 0, storedAt: 0 } });

  if (!doc) return null;

  const createdAt = doc.createdAt;
  return {
    ...(doc as unknown as Order),
    createdAt:
      createdAt instanceof Date ? createdAt.toISOString() : String(createdAt ?? ""),
  };
}
