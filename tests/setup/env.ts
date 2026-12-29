import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeEach, inject, vi } from "vitest";

// Each test file gets its own database, so files can run in parallel.
const uri = new URL(inject("mongoUri"));
uri.pathname = `/test-${randomUUID()}`;

process.env.MONGODB_URI = uri.toString();
process.env.NEXTAUTH_SECRET = "test-secret";
process.env.NEXTAUTH_URL = "https://app.example.com";
process.env.RESEND_API_KEY = "re_test";
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (await import("./after")).after,
}));
vi.spyOn(console, "log").mockImplementation(() => {});
vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(async () => {
  const { default: dbConnect } = await import("@/lib/dbconnect");
  await dbConnect();
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});
