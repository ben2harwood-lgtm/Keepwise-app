import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it.each([
  { args: [], env: {} },
  { args: ["--offline", "--live"], env: {} },
  { args: ["--offline"], env: { BILLING_MODE: "live" } },
  { args: ["--offline"], env: { KEEPWISE_RELEASE: "r0" } },
  { args: ["--offline"], env: { LIBRARY_PREVIEW: "1" } },
])("refuses unsafe R1 runs before starting Vitest ($args $env)", ({ args, env }) => {
  const run = spawnSync(process.execPath, ["scripts/local-stack/r1-evidence.mjs", ...args], {
    env: { NODE_ENV: "test", ...env }, encoding: "utf8", timeout: 3000,
  });
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("R1 requires --offline");
  expect(run.stdout).toBe("");
});
