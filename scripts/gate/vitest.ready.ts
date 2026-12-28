import { defineConfig } from "vitest/config";
import base from "../../vitest.config";

// Not part of npm test: it fails until the day everything is ready. scripts/release-ready.mjs runs it.
export default defineConfig({ resolve: base.resolve, esbuild: base.esbuild, test: { include: ["tests/gate/launch-ready.ts"], testTimeout: 60_000 } });
