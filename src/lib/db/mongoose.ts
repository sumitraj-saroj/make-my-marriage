import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mmmMongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__mmmMongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__mmmMongooseCache) {
  globalThis.__mmmMongooseCache = cache;
}

/**
 * Connect to MongoDB Atlas using a globalThis-cached Mongoose singleton for serverless reuse.
 */
export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.conn) {
    return cache.conn;
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Add your MongoDB connection string to .env.local."
    );
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 20000,
        autoIndex: process.env.NODE_ENV !== "production",
      })
      .catch((error) => {
        cache.promise = null;
        throw error;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
