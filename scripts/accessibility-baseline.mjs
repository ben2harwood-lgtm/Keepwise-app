// Run from the repo root against the local R0 build. See docs/launch/accessibility-check-pack.md.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { CONFIG } from "./gate/routes.mjs";

export const paths = [
  "/", "/checklist", "/sample", "/start", "/plan", "/code-word",
  "/first-hour", "/emergency", "/guides", "/topics", "/everything-we-cover", "/trust",
];
const origin = "http://127.0.0.1:3101";
const output = "docs/launch/accessibility-axe-baseline.json";

export function checkBuild(env) {
  assert.equal(env.KEEPWISE_RELEASE, "r0", "Build with KEEPWISE_RELEASE=r0");
  for (const flag of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) assert.equal(env[flag], "", flag);
}

export function recordScan(path, view, actualPath, scan) {
  assert.equal(actualPath, path, "Unexpected page after navigation");
  const findings = rules => rules.map(({ id, impact, nodes }) => ({
    id, impact, targets: nodes.map(node => node.target),
  }));
  return { path, view, violations: findings(scan.violations), incomplete: findings(scan.incomplete) };
}

async function scanPage(browser, view, path, axeSource) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height }, colorScheme: view.scheme,
    reducedMotion: "reduce", serviceWorkers: "block",
  });
  try {
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      return url.origin === origin && (paths.includes(url.pathname) || url.pathname.startsWith("/_next/"))
        ? route.continue() : route.abort();
    });
    const start = path === "/plan" ? "/start" : path;
    const res = await page.goto(origin + start, { waitUntil: "networkidle" });
    assert.equal(res?.status(), 200, start);
    assert.equal(page.url(), origin + start);
    if (path === "/plan") {
      for (const name of ["11 to 12", /^Android /, "iPhone", "None yet or not sure", "See my plan"]) {
        await page.getByRole("button", { name }).click();
        // A new question ignores presses for a moment (components/FirstPhoneQuestions.tsx SETTLE_MS).
        await page.waitForTimeout(600);
      }
      await page.waitForURL(origin + path);
      await page.locator("#fp-steps-title").waitFor();
    }
    await page.locator("main h1").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.addScriptTag({ content: axeSource });
    const scan = await page.evaluate(async () => {
      const { violations, incomplete } = await window.axe.run(document);
      return { violations, incomplete };
    });
    return recordScan(path, view.id, new URL(page.url()).pathname, scan);
  } finally {
    await page.close();
  }
}

export async function makeReport({ buildId, chromium, axe }, scan) {
  const rows = [];
  for (const view of CONFIG.views.filter(view => view.axe)) {
    for (const path of paths) rows.push(await scan(view, path));
  }
  return { automatedOnly: true, recordedAt: new Date().toISOString(), buildId, chromium, axe, rows };
}

async function main() {
  const read = file => readFileSync(file, "utf8");
  checkBuild(JSON.parse(read(".next/required-server-files.json")).config.env);
  const buildId = read(".next/BUILD_ID").trim();
  const { chromium } = await import("playwright-core");
  const axeSource = read("node_modules/axe-core/axe.min.js");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const report = await makeReport({
      buildId, chromium: browser.version(), axe: JSON.parse(read("node_modules/axe-core/package.json")).version,
    }, (view, path) => scanPage(browser, view, path, axeSource));
    writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
    console.log(`Recorded ${report.rows.length} automated scans in ${output}`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
