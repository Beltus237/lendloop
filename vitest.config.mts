import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The closest match to the runtime that Convex functions run in.
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
  },
});
