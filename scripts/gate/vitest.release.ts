import { defineConfig } from "vitest/config";
import base from "../../vitest.config";

// Only after a production build. Don't regenerate the capability index under the running server.
export default defineConfig({
  resolve: base.resolve,
  test: { include: ["tests/gate/exact-release.ts"], fileParallelism: false, testTimeout: 60_000 },
});
