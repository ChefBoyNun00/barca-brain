import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Database tests build an in-memory Postgres from every migration before each test; with many
  // files doing that at once, setup can pass vitest's 10 s default.
  test: { include: ["tests/**/*.test.ts"], hookTimeout: 30_000 },
});
