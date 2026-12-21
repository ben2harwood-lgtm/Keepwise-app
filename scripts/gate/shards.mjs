#!/usr/bin/env node
/**
 * Splits the pages a change touches into parts that run at the same time (.github/workflows/browser-pages.yml).
 *   node scripts/gate/shards.mjs [--base <ref>] [--routes /a,/b]   # neither = every page
 * Prints count=, shards= and indirect= for $GITHUB_OUTPUT.
 */
import { fileURLToPath } from "node:url";
import { affectedRoutes, changedFiles } from "./routes.mjs";

export const MAX_PARTS = 5; // Free plan: 20 jobs at once across every pull request.
export const PAGES_PER_PART = 12; // Each part first spends about 4 minutes building, so small changes stay in one.

/** Deals pages out in turn, so slow neighbours (member pages, guides) are shared between the parts. */
export function split(routes) {
  const parts = Math.min(MAX_PARTS, Math.ceil(routes.length / PAGES_PER_PART));
  return Array.from({ length: parts }, (_, i) => ({ part: i + 1, routes: routes.filter((_route, at) => at % parts === i).join(",") }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (name) => { const at = process.argv.indexOf(name); return at > 0 ? process.argv[at + 1] ?? "" : ""; };
  const asked = arg("--routes").split(",").map((route) => route.trim()).filter(Boolean);
  const { routes, indirect, missingSamples } = asked.length ? { routes: asked, indirect: [], missingSamples: [] }
    : affectedRoutes(arg("--base") ? changedFiles(arg("--base")) : "all");
  if (missingSamples.length) {
    console.error(`Add a sample URL to scripts/gate/config.json dynamicSamples for: ${missingSamples.join(", ")}`);
    process.exit(1);
  }
  console.log(`count=${routes.length}\nshards=${JSON.stringify(split(routes))}\nindirect=${indirect.join(",")}`);
}
