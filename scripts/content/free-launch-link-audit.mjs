#!/usr/bin/env node
/** Run with node scripts/content/free-launch-link-audit.mjs. Use the same Vitest renderer as CI
 * so that Next pages, CSS modules, middleware and the real guide MDX work without a running server. */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const { parse: parsePage } = createRequire(import.meta.url)("next/dist/compiled/node-html-parser");

const futureLabel = /(?:^|[–—:·-] )(?:planned|coming next)\b|^course planned for\b/i;
const salesPrompt = /\b(?:memberships?|subscribe|subscription|upgrade|pricing|become a member|free trial|start (?:a |your )?trial)\b/i;
const salesAction = /^(?:buy|join|purchase|sign up|get keepwise)\b/i;
const recurringPrice = /£\d+(?:\.\d+)?\s*(?:\/|a |per )(?:year|month)/i;
const normalise = (text) => text.replace(/\s+/g, " ").trim();

/** Names of our own drafts, content files and code. A reader should never see one, least of all as a source. */
const internalFile = /[\w./-]+\.(?:mdx?|json|tsx?)\b/i;

export function auditPage(screen, page, origin, served, freeOnly) {
  const failures = [];
  for (const link of page.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href");
    const url = new URL(href, origin + screen);
    if (url.origin !== origin) continue;
    const target = url.pathname.replace(/\/+$/, "") || "/";
    if (!served(target)) failures.push(`${screen} -> ${href}`);
  }
  const file = page.querySelectorAll("p, li, dt, dd, td, th, a, span, label, summary, h1, h2, h3, h4")
    .map((el) => internalFile.exec(el.text)?.[0]).find(Boolean);
  if (file) failures.push(`${screen}: shows our own file name "${file}"`);
  if (!freeOnly) return failures;

  if (!page.querySelectorAll("h1").some((h) => normalise(h.text))) failures.push(`${screen}: missing h1`);
  // Match labels, including dated tags, without flagging guide prose such as "further limits are planned".
  const labels = page.querySelectorAll("*")
    .flatMap((el) => [el.getAttribute("aria-label"), el.getAttribute("title"), el.text])
    .filter(Boolean).map(normalise);
  const label = labels.find((text) => futureLabel.test(text));
  if (label) failures.push(`${screen}: future label "${label.slice(0, 80)}"`);

  if (screen === "/emergency" || screen === "/first-hour") {
    if (page.querySelector("[data-buy], [data-buy-box], [data-kw-buy]") ||
        labels.some((text) => salesPrompt.test(text) || salesAction.test(text) || recurringPrice.test(text))) {
      failures.push(`${screen}: sales prompt`);
    }
  }
  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = spawnSync(process.execPath, [
    "node_modules/vitest/vitest.mjs", "run", "tests/release-links.test.tsx",
    "-t", "r0 renders", "--maxWorkers=1", "--minWorkers=1",
  ], { cwd: new URL("../../", import.meta.url), stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
