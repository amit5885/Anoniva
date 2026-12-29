import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    globalSetup: ["tests/setup/mongo.ts"],
    setupFiles: ["tests/setup/env.ts"],
    // The first run downloads a MongoDB binary.
    hookTimeout: 120_000,
    maxWorkers: 4,
  },
});
