import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    // The opened site. Tests of the quiet opening (lib/holding.ts) set their own value.
    env: { KEEPWISE_HOLDING: "off" },
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup/request-headers.ts"],
    globalSetup: ["tests/setup/capability-index.ts"],
  },
});
