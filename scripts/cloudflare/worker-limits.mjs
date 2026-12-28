#!/usr/bin/env node
/**
 * Fails when the built Worker is over Cloudflare's own limits, the same on every plan: 64 MiB uncompressed and one second to
 * start (https://developers.cloudflare.com/workers/platform/limits/). Cloudflare dropped the 3 MB compressed limit on
 * 4 September 2026 (https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/).
 * It warns from half of each limit, so growth shows long before a deploy is refused.
 * It measures only. A Worker that crashes while starting still gets a time here, so open a page of the built site as well
 * (npm run preview:cloudflare).
 *   npm run build:cloudflare && node scripts/cloudflare/worker-limits.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITS = { mib: 64, startMs: 1000 };

/** The uncompressed size in MiB, from what `wrangler deploy --dry-run` prints. */
export function uploadMib(printed) {
  const found = /Total Upload:\s*([\d.]+)\s*(KiB|MiB)\b/.exec(printed);
  if (!found) throw new Error("Wrangler didn't print the upload size.");
  return Number(found[1]) / (found[2] === "KiB" ? 1024 : 1);
}

/** The processing time in a startup profile, in milliseconds. Waiting for work isn't processing. */
export function startMs({ nodes, samples, timeDeltas } = {}) {
  if (!samples?.length || samples.length !== timeDeltas?.length) throw new Error("The startup profile has no samples.");
  const idle = new Set(nodes.filter((node) => node.callFrame.functionName === "(idle)").map((node) => node.id));
  return samples.reduce((total, id, i) => total + (idle.has(id) ? 0 : Math.max(0, timeDeltas[i])), 0) / 1000;
}

/** "ok", "warn" from half of the limit, or "over". Something that isn't a number is over. */
export const verdict = (value, limit) => !(value <= limit) ? "over" : value >= limit / 2 ? "warn" : "ok";

function main() {
  const folder = mkdtempSync(join(tmpdir(), "kw-worker-")), profile = join(folder, "startup.cpuprofile");
  const wrangler = (...args) => execFileSync("npx", ["wrangler", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 });
  // `validate-content --check-bundle` reads the packaged Worker from this folder next.
  const mib = uploadMib(wrangler("deploy", "--dry-run", "--outdir", ".wrangler/dry-run"));
  wrangler("check", "startup", "--outfile", profile);
  const start = startMs(JSON.parse(readFileSync(profile, "utf8")));
  for (const [name, value, limit, unit] of [["Worker size, uncompressed", mib, LIMITS.mib, "MiB"], ["Worker start, on this machine", start, LIMITS.startMs, "ms"]]) {
    const result = verdict(value, limit), line = `${name}: ${value.toFixed(1)} ${unit} of ${limit}`;
    if (result === "over") { console.error(`::error::${line}. Cloudflare would refuse this deploy.`); process.exitCode = 1; }
    else console.log(result === "warn" ? `::warning::${line}. Over half of the limit.` : `✓ ${line}`);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
