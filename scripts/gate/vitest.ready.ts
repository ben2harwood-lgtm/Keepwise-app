import { defineConfig } from "vitest/config";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import base from "../../vitest.config";

// Not part of npm test: it fails until the day everything is ready. scripts/release-ready.mjs runs it.
// The approved groups come from the signed register, as next.config.mjs gives them to the build, whatever the environment says.
// Without them the notice could never count as approved here (Astra H09 J01-1).
export default defineConfig({ resolve: base.resolve, esbuild: base.esbuild, test: { env: { KEEPWISE_DASHBOARD_COPY: dashboardApprovals() }, include: ["tests/gate/launch-ready.ts"], testTimeout: 60_000 } });
