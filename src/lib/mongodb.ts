import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  _gullyMongoClientPromise?: Promise<MongoClient>;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

/**
 * Returns the MongoDB database, or null when MONGODB_URI is not set.
 * The client promise is cached across hot reloads and serverless invocations.
 */
export async function getDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  if (!globalForMongo._gullyMongoClientPromise) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    globalForMongo._gullyMongoClientPromise = client.connect().catch((error) => {
      globalForMongo._gullyMongoClientPromise = undefined;
      throw error;
    });
  }

  const connected = await globalForMongo._gullyMongoClientPromise;
  return connected.db(process.env.MONGODB_DB?.trim() || "gully_gravity");
}
