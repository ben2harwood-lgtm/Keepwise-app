#!/usr/bin/env node
/**
 * One full launch (Ben, 28 December 2026): keepwise.uk opens once, with everything in it. This runs every launch check on
 * the exact commit and, only if all pass, notes that commit in .release-ready.json. A build made for keepwise.uk stops
 * without that note (next.config.mjs), and a build without it can't open keepwise.uk whatever its settings say (lib/holding.ts).
 *   npm run release:ready          with the same environment as the build
 * The whole test suite is part of it. It already fails while a launch page shows words that are pending or failed.
 */
import { execFileSync, spawnSync } from "node:child_process";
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

/** Whether this exact commit, with nothing changed since, passed for this release. Anything it can't tell is a no. */
export function launchChecked(release, { note = NOTE, commit = () => git("rev-parse", "HEAD"), changes = () => git("status", "--porcelain", "--untracked-files=no") } = {}) {
  try {
    if (!existsSync(note)) return false;
    const saved = JSON.parse(readFileSync(note, "utf8"));
    return saved.release === release && saved.commit === commit() && changes() === "";
  } catch { return false; }
}

function main() {
  rmSync(NOTE, { force: true });
  const fail = (why) => { console.error(`✖ Not ready to launch: ${why}`); process.exit(1); };
  if (process.env.KEEPWISE_RELEASE !== FULL) fail(`the full launch is KEEPWISE_RELEASE=${FULL}.`);
  if (!forTheRealSite()) fail("set APP_URL and NEXT_PUBLIC_APP_URL to https://keepwise.uk, as for the build.");
  if (git("status", "--porcelain", "--untracked-files=no")) fail("there are changes that aren't committed.");
  const commit = git("rev-parse", "HEAD");
  const run = (name, command, args, env = process.env) => {
    console.log(`\n→ ${name}`);
    if (spawnSync(command, args, { cwd: ROOT, stdio: "inherit", env }).status !== 0) fail(`${name} failed.`);
  };
  // The tests set their own release and address, so the build's own must not reach them.
  const { KEEPWISE_RELEASE: _release, KEEPWISE_HOLDING: _holding, APP_URL: _app, NEXT_PUBLIC_APP_URL: _public, ...plain } = process.env;
  run("Launch switches, the privacy notice and the claims", "npx", ["vitest", "run", "--config", "scripts/gate/vitest.ready.ts"]);
  run("Claims register", "node", ["scripts/claims-check.mjs"]);
  run("Content", "node", ["scripts/content-lint.mjs"]);
  run("Privacy guard", "node", ["scripts/gate/privacy-guard.mjs"]);
  run("Types", "npx", ["tsc", "--noEmit", "-p", "."]);
  run("Every test", "npm", ["test"], plain);
  if (git("rev-parse", "HEAD") !== commit || git("status", "--porcelain", "--untracked-files=no")) fail("the code changed while the checks ran.");
  writeFileSync(NOTE, JSON.stringify({ commit, release: FULL, at: new Date().toISOString() }) + "\n");
  console.log(`\n✓ ${commit} passed every launch check. Build it now, with nothing changed: npm run build:cloudflare`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
