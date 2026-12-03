import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Checks that call the real AI models. Run with: npm run test:ai */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.live.ts"],
    // One at a time, to stay inside free-tier rate limits.
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
