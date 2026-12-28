import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // tsconfig keeps JSX for Next.js; tests need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/mongo.ts"],
    setupFiles: ["tests/setup/env.ts"],
    // The first run downloads a MongoDB binary.
    hookTimeout: 120_000,
    maxWorkers: 4,
  },
});
