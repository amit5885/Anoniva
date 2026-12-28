import mongoose from "mongoose";
import { expect, it, vi } from "vitest";
import dbConnect from "@/lib/dbconnect";

it("connects once, and retries after a failed connection", async () => {
  const state = globalThis as { mongooseConnection?: unknown };
  const original = state.mongooseConnection;
  state.mongooseConnection = undefined;
  const connect = vi
    .spyOn(mongoose, "connect")
    .mockRejectedValueOnce(new Error("down"))
    .mockResolvedValue(mongoose);
  try {
    await expect(dbConnect()).rejects.toThrow("down");
    await Promise.all([dbConnect(), dbConnect()]);
    await dbConnect();
    expect(connect).toHaveBeenCalledTimes(2);
  } finally {
    connect.mockRestore();
    state.mongooseConnection = original;
  }
});
