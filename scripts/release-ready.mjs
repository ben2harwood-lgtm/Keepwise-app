#!/usr/bin/env node
/**
 * One full launch (Ben, 28 December 2026): keepwise.uk opens once, with everything in it. This runs every launch check on
 * the exact commit and, only if all pass, notes that commit in .release-ready.json. A build made for keepwise.uk stops
 * without that note (next.config.mjs), and a build without it can't open keepwise.uk whatever its settings say (lib/holding.ts).
 *   npm run release:ready          with the same environment as the build
 * The whole test suite is part of it. It already fails while a launch page shows words that are pending or failed.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NOTE = join(ROOT, ".release-ready.json");
/** The one release that opens. r0 and r0m are for tests, a rollback or closing sales again. */
const FULL = "r1";
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

const host = (address) => { try { return new URL(address).hostname.replace(/\.$/, ""); } catch { return ""; } };
/** Whether any address this build is given is the real one. */
export const forTheRealSite = (env = process.env) => [env.APP_URL, env.NEXT_PUBLIC_APP_URL].some((address) => /(?:^|\.)keepwise\.uk$/.test(host(address ?? "")));

/** Settings for a short test that must not be on when the site opens to everyone. */
export const leftOn = (env = process.env) => ["KEEPWISE_REVIEW_PURCHASE"].filter((name) => env[name]?.trim());

/** Every file that isn't as committed, new ones included, because the build takes those too. Next rewrites next-env.d.ts on each build, and it holds only types. */
const changed = () => git("status", "--porcelain", "--untracked-files=all", "--", ".", ":!next-env.d.ts");
/** Worker settings the notice check depends on: what they say, or for a secret only whether it is there (Astra roll-106 Q11 J01-4). */
const ON_THE_WORKER = ["SUPPORT_EMAIL", "RETENTION_ERASE", "APPLE_IAP_ENVIRONMENT"];
const SECRETS = ["RETENTION_TIMER_SECRET"];
/** The settings that are fixed into the build, or that a passed check relied on, as one code. KEEPWISE_HOLDING is read on each request, so it isn't one, and next.config.mjs works out the other two itself. */
const NOT_SETTINGS = ["KEEPWISE_HOLDING", "KEEPWISE_READY", "KEEPWISE_DASHBOARD_COPY"];
export const settingsCode = (env = process.env) => createHash("sha256").update(JSON.stringify(Object.entries(env)
  .filter(([name, value]) => value && !NOT_SETTINGS.includes(name) && (/^(?:NEXT_PUBLIC_|KEEPWISE_|PRICING_)/.test(name) || ["PLUS_ON_SALE", "APP_URL", ...ON_THE_WORKER, ...SECRETS].includes(name)))
  .map(([name, value]) => [name, SECRETS.includes(name) ? "set" : value]).sort(([a], [b]) => a < b ? -1 : 1))).digest("hex");
/** Dates on the pages move, so a pass is good for a day. */
const DAY = 86_400_000;

/** Whether this exact commit, with nothing changed since and the same settings, passed for this release in the last day. Anything it can't tell is a no. */
export function launchChecked(release, { note = NOTE, commit = () => git("rev-parse", "HEAD"), changes = changed, settings = settingsCode } = {}) {
  try {
    if (!existsSync(note)) return false;
    const saved = JSON.parse(readFileSync(note, "utf8"));
    const age = Date.now() - Date.parse(saved.at);
    return saved.release === release && saved.settings === settings() && age >= 0 && age <= DAY && saved.commit === commit() && changes() === "";
  } catch { return false; }
}

/** The tests set their own release, address and Worker settings, so the real ones must not reach them: deletion on, for one, fails the tests for deletion off. */
export const plainEnv = (env = process.env) => Object.fromEntries(Object.entries(env)
  .filter(([name]) => !/^(?:NEXT_PUBLIC_|KEEPWISE_|PRICING_|RETENTION_|SUPABASE_|RESEND_|STRIPE_|APPLE_|SUPPORT_|NOTICES_|ERASURE_|BILLING_|PLAN_KEPT_)/.test(name) && !["PLUS_ON_SALE", "APP_URL"].includes(name)));

function main() {
  rmSync(NOTE, { force: true });
  const fail = (why) => { console.error(`✖ Not ready to launch: ${why}`); process.exit(1); };
  if (process.env.KEEPWISE_RELEASE !== FULL) fail(`the full launch is KEEPWISE_RELEASE=${FULL}.`);
  if (!forTheRealSite()) fail("set APP_URL and NEXT_PUBLIC_APP_URL to https://keepwise.uk, as for the build.");
  if (leftOn().length) fail(`switch off ${leftOn().join(", ")} here and in the Worker's settings. It is only for Apple's review.`);
  if (changed()) fail(`there are changes or new files that aren't committed:\n${changed()}`);
  const commit = git("rev-parse", "HEAD");
  const run = (name, command, args, env = process.env) => {
    console.log(`\n→ ${name}`);
    if (spawnSync(command, args, { cwd: ROOT, stdio: "inherit", env }).status !== 0) fail(`${name} failed.`);
  };
  const plain = plainEnv();
  const settings = settingsCode();
  // Next also reads these files when it builds, and the checks don't.
  const files = [".env", ".env.local", ".env.production", ".env.production.local"].filter((name) => existsSync(join(ROOT, name)));
  if (files.length) fail(`give the settings in the environment, not in ${files.join(", ")}.`);
  run("Files the checks read", "npm", ["run", "-s", "pretypecheck"], plain);
  run("Launch switches, the privacy notice and the claims", "npx", ["vitest", "run", "--config", "scripts/gate/vitest.ready.ts"]);
  run("Claims register", "node", ["scripts/claims-check.mjs"]);
  run("Content", "node", ["scripts/content-lint.mjs"]);
  run("Privacy guard", "node", ["scripts/gate/privacy-guard.mjs"]);
  run("Types", "npx", ["tsc", "--noEmit", "-p", "."]);
  run("Every test", "npm", ["test"], plain);
  if (git("rev-parse", "HEAD") !== commit || changed()) fail("the code changed while the checks ran.");
  writeFileSync(NOTE, JSON.stringify({ commit, release: FULL, settings, at: new Date().toISOString() }) + "\n");
  console.log(`\n✓ ${commit} passed every launch check. Build it now, with nothing changed: npm run build:cloudflare`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
