// From the checkout root: node scripts/local-stack/r1-evidence.mjs --offline
// Offline regression only. No stack startup, app server, provider or release record.
import { spawnSync } from "node:child_process";
import { ROOT } from "./config.mjs";
import { checkCritical } from "../gate/critical.mjs";

const files = [
  "tests/r1-evidence.test.tsx",
  "tests/r1-walk.test.tsx",
  "tests/family-pricing.test.ts",
  "tests/billing-subscription-checkout.test.ts",
  "tests/billing-subscription-webhook.test.ts",
  "tests/notices/notices.test.ts",
  "tests/membership-actions.test.ts",
  "tests/account-erasure.test.tsx",
  "tests/auth-session.test.ts",
  "tests/household/returns.test.ts",
  "tests/household/return-views.test.tsx",
  "tests/gate/critical.test.ts",
  "tests/claims/register.test.ts",
  "tests/privacy-verification.test.ts",
  "tests/guardrails-structure.test.ts",
];

const env = process.env;
if (process.argv.length !== 3 || process.argv[2] !== "--offline" ||
    ![undefined, "test", "development"].includes(env.NODE_ENV) || env.VERCEL_ENV ||
    ![undefined, "", "off"].includes(env.BILLING_MODE) ||
    ![undefined, "", "r1"].includes(env.KEEPWISE_RELEASE) ||
    [env.LAUNCH_ALL, env.KEEPWISE_PREVIEW, env.KEEPWISE_STUDY, env.LIBRARY_PREVIEW, env.LOCAL_BILLING]
      .some(value => value && value !== "0")) {
  console.error("R1 requires --offline in a local test environment with billing and previews off.");
  process.exit(1);
}

const run = spawnSync(process.execPath, [
  "node_modules/vitest/vitest.mjs", "run", "--minWorkers=1", "--maxWorkers=1", "--reporter=json", ...files,
], {
  cwd: ROOT, encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
  env: { PATH: env.PATH, NODE_ENV: "test", BILLING_MODE: "off", KEEPWISE_RELEASE: "r1" },
});
if (run.error) throw run.error;
if (run.status !== 0) {
  console.error(run.stderr, run.stdout);
  process.exit(1);
}
const count = checkCritical(JSON.parse(run.stdout), files);
console.log(`R1 offline only: ${count} tests passed across ${files.length} files, zero skipped.`);
console.log("HOLD: database, provider, offer history, real browsers, X1–X4 and KW151 on the same paid candidate. Live charging stays closed.");
