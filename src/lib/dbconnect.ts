import mongoose from "mongoose";

// Kept on globalThis so dev hot reloads reuse the connection.
const globalForMongoose = globalThis as typeof globalThis & {
  mongooseConnection?: Promise<typeof mongoose>;
};

export default async function dbConnect(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }

  globalForMongoose.mongooseConnection ??= mongoose
    .connect(uri)
    .catch((err) => {
      // Let the next request retry instead of caching the failure.
      globalForMongoose.mongooseConnection = undefined;
      throw err;
    });

  await globalForMongoose.mongooseConnection;
}
