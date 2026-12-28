#!/usr/bin/env node
/**
 * 10/10 gate, browser checks (Part A): for each route, against a running production build,
 *  - screenshots at 375px and 1280px in light and dark, plus 375px at 200% zoom;
 *  - no sideways scroll and no clipped text in any of those views;
 *  - axe: 0 serious or critical issues at 375px and 1280px, light and dark;
 *  - Lighthouse mobile: scores, LCP, CLS and TBT (lab stand-in for INP) against config.json thresholds;
 *  - JavaScript each route loads (compressed), compared with the base build when --base-url is given.
 *
 *   node scripts/gate/browser.mjs --url http://localhost:3100 --routes /,/pricing [--base-url http://localhost:3200]
 *        [--indirect /a,/b] [--out gate-out] [--no-lighthouse] [--js-only]
 * Routes in --indirect were reached only through shared code; with --base-url they must be no worse than the base
 * build (same problems or fewer, metrics within lab noise). Every other route must meet the full bar.
 * Writes <out>/report.json, <out>/report.md and <out>/screens/*.png. Exit 1 when any check fails.
 * Tools (axe-core, lighthouse, playwright-core) load from GATE_TOOLS_DIR; see scripts/gate/README.md.
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { CONFIG, ROOT, darkRouteErrors, darkRouteFor } from "./routes.mjs";
import { isLaunchPath } from "../../lib/launch.ts";
import { CURRENT, memberCookie, SESSION_COOKIE, sessionHeader } from "./member.mjs";
import { skipAuditsFor } from "./crawl.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const flag = (name) => args.includes(name);

const toolsDir = process.env.GATE_TOOLS_DIR ?? join(tmpdir(), "keepwise-gate-tools");
const requireTool = createRequire(join(toolsDir, "package.json"));
const importTool = (name) => import(pathToFileURL(requireTool.resolve(name)).href);

const T = CONFIG.thresholds;
const slug = (route) => (route === "/" ? "home" : route.slice(1).replace(/[^a-zA-Z0-9]+/g, "-"));

async function launch() {
  const { chromium } = requireTool("playwright-core");
  const executablePath = process.env.CHROME_PATH || undefined;
  return chromium.launch({ executablePath, args: ["--no-sandbox"] });
}

/** Member routes (config.json member) are checked signed in as the gate's made-up paid member (member.mjs). */
const memberInfo = arg("--member") ? JSON.parse(readFileSync(arg("--member"), "utf8")) : null;
export const isMemberRoute = (route, config = CONFIG) =>
  config.member.routes.some((p) => route === p || route.startsWith(`${p}/`));
const withQuery = (route) => route + (CONFIG.member.query[route] ?? "").replace("{purchase}", encodeURIComponent(memberInfo?.purchase ?? ""));
/** A fresh session for each route and server, so none runs out during a long run. */
const sessionFor = (server) => memberCookie({ server, outboxUrl: memberInfo.outboxUrl });
async function signedIn(ctx, url, cookie) {
  if (cookie) await ctx.addCookies([CURRENT, { name: SESSION_COOKIE, value: cookie }]
    .map((c) => ({ ...c, url: new URL(url).origin, httpOnly: true, secure: true, sameSite: "Lax" })));
}

/** Compressed bytes of JavaScript a route loads on first view at 375px. */
async function jsBytes(browser, url, cookie) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await signedIn(ctx, url, cookie);
  const page = await ctx.newPage();
  const responses = [];
  page.on("response", (r) => { if (r.request().resourceType() === "script") responses.push(r); });
  const res = await page.goto(url, { waitUntil: "networkidle", timeout: 60_000 });
  if (!res || res.status() >= 400) { await ctx.close(); return null; }
  let total = 0;
  for (const r of responses) {
    try { total += (await r.request().sizes()).responseBodySize; } catch { /* aborted */ }
  }
  await ctx.close();
  return total;
}

/** In-page: sideways scroll and clipped text. Runs in the browser. */
export function layoutProblems() {
  const problems = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > window.innerWidth + 1) problems.push(`page scrolls sideways (${doc.scrollWidth}px content in a ${window.innerWidth}px view)`);
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  };
  for (const el of document.querySelectorAll("body *")) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    if (el.clientWidth <= 1 || el.clientHeight <= 1) continue; // visually-hidden helpers
    const clipsX = ["hidden", "clip"].includes(cs.overflowX) || cs.textOverflow === "ellipsis";
    const clipsY = ["hidden", "clip"].includes(cs.overflowY) || cs.webkitLineClamp !== "none";
    const overX = el.scrollWidth > el.clientWidth + 1;
    const overY = el.scrollHeight > el.clientHeight + 1;
    if ((clipsX && overX) || (clipsY && overY)) problems.push(`clipped text in ${describe(el)}: "${el.textContent.trim().slice(0, 60)}"`);
    if (problems.length > 12) break;
  }
  return problems;
}

export async function axeViolations(page, axeSource) {
  await page.addScriptTag({ content: axeSource });
  const run = await page.evaluate(() =>
    // eslint-disable-next-line no-undef
    axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } }));
  return run.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, target: v.nodes[0]?.target?.join(" ") }));
}

async function viewChecks(browser, base, route, outDir, axeSource, cookie) {
  const results = [];
  for (const view of CONFIG.views) {
    const ctx = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: view.scale,
      colorScheme: view.scheme,
      reducedMotion: "reduce",
    });
    await signedIn(ctx, base, cookie);
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200)); });
    const res = await page.goto(base + withQuery(route), { waitUntil: "networkidle", timeout: 60_000 });
    let status = res?.status() ?? 0;
    // A member page that sends the browser elsewhere (sign-in, pricing) means the member session was refused.
    const landed = new URL(page.url()).pathname;
    if (cookie && landed !== route) status = 401;
    await page.evaluate(() => document.fonts?.ready);
    const shot = `screens/${slug(route)}__${view.id}.png`;
    await page.screenshot({ path: join(outDir, shot), fullPage: true });
    const layout = await page.evaluate(layoutProblems);
    const noindex = await page.evaluate(() => /noindex/i.test(document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? ""));
    const axe = view.axe ? await axeViolations(page, axeSource) : null;
    results.push({ view: view.id, status, landed, screenshot: shot, layout, axe, consoleErrors, noindex });
    await ctx.close();
  }
  return results;
}

const LIGHTHOUSE_TIMEOUT_MS = 240_000;
async function lighthouseRun(url, { noindex = false, cookie } = {}) {
  const { default: lighthouse } = await importTool("lighthouse");
  const robotsTxt = await fetch(new URL("/robots.txt", url), { signal: AbortSignal.timeout(15_000) }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const chromeLauncher = await importTool("chrome-launcher");
  const chrome = await chromeLauncher.launch({
    chromePath: process.env.CHROME_PATH || undefined,
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });
  // A stuck Chrome has hung whole CI runs for hours. Fail this attempt after four minutes instead.
  let timer;
  const stuck = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Lighthouse stalled on ${url} for ${LIGHTHOUSE_TIMEOUT_MS / 1000}s`)), LIGHTHOUSE_TIMEOUT_MS); });
  try {
    const { lhr } = await Promise.race([stuck, lighthouse(url, {
      port: chrome.port,
      logLevel: "error",
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      ...(cookie ? { extraHeaders: { Cookie: sessionHeader(cookie) } } : {}),
      // A page or site that asks not to be crawled (sign-in, or search held across releases) isn't marked down for it.
      ...(skipAuditsFor({ noindex, robotsTxt }).length ? { skipAudits: skipAuditsFor({ noindex, robotsTxt }) } : {}),
    })]);
    const scores = Object.fromEntries(Object.entries(lhr.categories).map(([k, c]) => [k, Math.round((c.score ?? 0) * 100)]));
    const failing = Object.values(lhr.audits)
      .filter((a) => a.scoreDisplayMode === "binary" && a.score !== null && a.score < 1)
      .map((a) => `${a.id}: ${a.title}`);
    return {
      scores,
      lcpMs: Math.round(lhr.audits["largest-contentful-paint"].numericValue),
      cls: Number(lhr.audits["cumulative-layout-shift"].numericValue.toFixed(3)),
      tbtMs: Math.round(lhr.audits["total-blocking-time"].numericValue),
      failingAudits: failing.slice(0, 15),
    };
  } finally {
    clearTimeout(timer);
    await chrome.kill();
  }
}

function lighthouseProblems(lh) {
  const p = [];
  for (const [cat, min] of Object.entries(T.lighthouse)) if ((lh.scores[cat] ?? 0) < min) p.push(`Lighthouse ${cat} ${lh.scores[cat]} (needs ${min})`);
  if (lh.lcpMs >= T.lcpMs) p.push(`LCP ${lh.lcpMs} ms (needs under ${T.lcpMs})`);
  if (lh.cls >= T.cls) p.push(`CLS ${lh.cls} (needs under ${T.cls})`);
  if (lh.tbtMs >= T.tbtMs) p.push(`TBT ${lh.tbtMs} ms (needs under ${T.tbtMs}; lab stand-in for INP)`);
  return p;
}

/** Best of up to three runs, so one noisy run on a shared CI machine doesn't fail a page. */
async function lighthouseBest(url, opts) {
  let best;
  for (let i = 0; i < 3; i++) {
    let lh;
    for (let attempt = 0; ; attempt++) {
      try { lh = await lighthouseRun(url, opts); break; }
      catch (error) { if (attempt >= 1 || !/stalled/.test(String(error?.message))) throw error; console.error(`${error.message}; trying once more`); }
    }
    lh.problems = lighthouseProblems(lh);
    if (!best || lh.problems.length < best.problems.length || (lh.problems.length === best.problems.length && lh.scores.performance > best.scores.performance)) best = { ...lh, runs: i + 1 };
    if (best.problems.length === 0) break;
    // Retry only for timing problems; a failed audit won't change on a re-run.
    if (!lh.problems.every((p) => /^(LCP|CLS|TBT|Lighthouse performance)/.test(p))) break;
  }
  return best;
}

/** Problems for a route on the base build (views without screenshots kept, plus Lighthouse). */
async function checkBase(browser, baseUrl, route, outDir, axeSource, cookie) {
  const problems = [];
  const views = await viewChecks(browser, baseUrl, route, join(outDir, "base"), axeSource, cookie);
  for (const v of views) {
    if (v.status >= 400) return { problems: [] }; // new route: nothing to compare with, so everything counts
    for (const l of v.layout) problems.push(`${v.view}: ${l}`);
    for (const a of v.axe ?? []) if (T.axeFailImpacts.includes(a.impact)) problems.push(`${v.view}: axe ${a.impact} ${a.id} (${a.nodes}x) ${a.help}${a.target ? ` at ${a.target}` : ""}`);
  }
  if (!flag("--no-lighthouse")) problems.push(...(await lighthouseBest(baseUrl + withQuery(route), { noindex: views.some((v) => v.noindex), cookie })).problems);
  return { problems };
}

/**
 * HTTP status problems for one route. An error status fails, except on a route listed in config.json `darkRoutes`
 * (built dark behind a default-off flag): that must answer exactly 404 in every view, have a reason and be off the
 * launch list. A dark route that serves a page has been released, so it fails until it is taken off `darkRoutes`.
 */
export function statusProblems(route, views, config = CONFIG, launched = isLaunchPath) {
  const key = darkRouteFor(route, config);
  if (!key) {
    const problems = views.flatMap((v) => v.status === 401 ? [`${v.view}: the member session was refused (landed on ${v.landed})`]
      : v.status >= 400 ? [`${v.view}: HTTP ${v.status}`] : []);
    return { dark: false, problems, warnings: [] };
  }
  const problems = darkRouteErrors({ darkRoutes: { [key]: config.darkRoutes[key] } }, launched);
  if (launched(route) && !problems.some((p) => p.includes("launch list"))) problems.push(`${route}: listed in darkRoutes (${key}) but on the launch list (lib/launch.ts); remove it from darkRoutes`);
  const other = [...new Set(views.map((v) => v.status).filter((s) => s !== 404))];
  if (other.length) problems.push(`${route}: listed in darkRoutes (${key}) as 404 until released, but answered HTTP ${other.join(", ")}; if it is released, remove it from darkRoutes so the gate checks it in full`);
  return { dark: true, problems, warnings: problems.length ? [] : [`dark until released, answered 404 as expected: ${config.darkRoutes[key]}`] };
}

/** Lab noise allowed before a metric counts as worse than the base branch. */
const NOISE = { performance: 3, accessibility: 0, "best-practices": 0, seo: 0, LCP: 150, CLS: 0.01, TBT: 60 };
const metricOf = (p) => {
  let m = /^Lighthouse (\S+) (\d+)/.exec(p);
  if (m) return { key: m[1], value: Number(m[2]), higherIsBetter: true };
  m = /^(LCP|CLS|TBT) ([\d.]+)/.exec(p);
  if (m) return { key: m[1], value: Number(m[2]), higherIsBetter: false };
  return null;
};
const shape = (p) => p.replace(/\(\d+x\)/, "").replace(/\d+px/g, "Npx").trim();

/** Is this problem new, or worse than the same problem on the base branch? */
export function isWorse(problem, baseProblems) {
  const metric = metricOf(problem);
  if (metric) {
    const before = baseProblems.map(metricOf).find((b) => b && b.key === metric.key);
    if (!before) return true;
    const slack = NOISE[metric.key] ?? 0;
    return metric.higherIsBetter ? metric.value < before.value - slack : metric.value > before.value + slack;
  }
  const count = (p) => Number(/\((\d+)x\)/.exec(p)?.[1] ?? 1);
  const same = baseProblems.find((b) => shape(b) === shape(problem));
  return !same || count(problem) > count(same);
}

async function main() {
  const base = arg("--url", "http://localhost:3100").replace(/\/$/, "");
  let baseUrl = arg("--base-url");
  const memberUrl = arg("--member-url", "http://localhost:3101").replace(/\/$/, "");
  const baseMemberUrl = arg("--base-member-url")?.replace(/\/$/, "");
  const routes = (arg("--routes", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const indirect = new Set((arg("--indirect", "") || "").split(",").map((s) => s.trim()).filter(Boolean));
  const outDir = join(ROOT, arg("--out", "gate-out"));
  mkdirSync(join(outDir, "screens"), { recursive: true });
  mkdirSync(join(outDir, "base", "screens"), { recursive: true });
  const browser = await launch();
  const axeSource = flag("--js-only") ? "" : readFileSync(requireTool.resolve("axe-core/axe.min.js"), "utf8");
  const report = { generatedAt: new Date().toISOString(), url: base, thresholds: T, routes: [] };
  const plainBase = base; const plainBaseUrl = baseUrl;
  for (const route of routes) {
    process.stderr.write(`gate: ${route}\n`);
    const entry = { route, problems: [], warnings: [] };
    const member = isMemberRoute(route);
    let cookie = null; let baseCookie = null; let base = plainBase; baseUrl = plainBaseUrl;
    if (member) {
      entry.member = true;
      if (!memberInfo) {
        entry.problems.push("member page: run with --member (the test member, scripts/gate/member.mjs) to check it signed in");
        entry.pass = false; report.routes.push(entry); continue;
      }
      base = memberUrl; cookie = await sessionFor(memberUrl);
      baseUrl = baseMemberUrl;
      if (baseUrl) { try { baseCookie = await sessionFor(baseUrl); } catch (e) { entry.warnings.push(`base member sign-in failed, so nothing to compare with: ${e.message}`); baseUrl = undefined; } }
    }
    const kb = (bytes) => (bytes === null ? null : Math.round(bytes / 1024));
    entry.jsKb = kb(await jsBytes(browser, base + withQuery(route), cookie)) ?? 0;
    if (baseUrl) {
      try {
        entry.baseJsKb = kb(await jsBytes(browser, baseUrl + withQuery(route), baseCookie));
      } catch { entry.baseJsKb = null; }
      // A new route is compared with the base build's front page, i.e. the framework JavaScript every page loads.
      if (entry.baseJsKb === null) entry.baseRef = "/";
      const ref = entry.baseJsKb ?? kb(await jsBytes(browser, baseUrl + "/")) ?? 0;
      const added = entry.jsKb - ref;
      if (added > T.jsAddedKb) entry.problems.push(`adds ${added} KB of JavaScript over ${entry.baseRef ? "the base front page" : "the base build"} (budget ${T.jsAddedKb} KB)`);
    }
    if (!flag("--js-only")) {
      entry.views = await viewChecks(browser, base, route, outDir, axeSource, cookie);
      entry.mode = indirect.has(route) && baseUrl ? "no-worse" : "full";
      const status = statusProblems(route, entry.views);
      if (status.dark) {
        // A dark route is only checked for its 404 (or, once it serves a page, failed until taken off darkRoutes).
        entry.dark = true; entry.mode = "dark";
        entry.problems.push(...status.problems); entry.warnings.push(...status.warnings);
        entry.pass = entry.problems.length === 0; report.routes.push(entry); continue;
      }
      entry.problems.push(...status.problems);
      for (const v of entry.views) {
        for (const l of v.layout) entry.problems.push(`${v.view}: ${l}`);
        for (const a of v.axe ?? []) {
          const line = `${v.view}: axe ${a.impact} ${a.id} (${a.nodes}x) ${a.help}${a.target ? ` at ${a.target}` : ""}`;
          if (T.axeFailImpacts.includes(a.impact)) entry.problems.push(line); else entry.warnings.push(line);
        }
        for (const c of v.consoleErrors) entry.warnings.push(`${v.view}: console error ${c}`);
      }
      // A page that only answers with an error has nothing to score (and Lighthouse can stall on it).
      if (!flag("--no-lighthouse") && entry.views.some((v) => v.status < 400)) {
        entry.noindex = entry.views.some((v) => v.noindex);
        entry.lighthouse = await lighthouseBest(base + withQuery(route), { noindex: entry.noindex, cookie });
        entry.problems.push(...entry.lighthouse.problems);
        for (const a of entry.lighthouse.failingAudits) entry.warnings.push(`Lighthouse audit: ${a}`);
      }
    }
    if (entry.mode === "no-worse") {
      // Reached only through shared code: hold it to "no worse than the base branch". Its own PR brings it to the bar.
      const baseEntry = await checkBase(browser, baseUrl, route, outDir, axeSource, baseCookie);
      entry.baseProblems = baseEntry.problems;
      const kept = entry.problems.filter((p) => isWorse(p, baseEntry.problems));
      for (const p of entry.problems) if (!kept.includes(p)) entry.warnings.unshift(`already on the base branch: ${p}`);
      entry.problems = kept;
    }
    entry.pass = entry.problems.length === 0;
    report.routes.push(entry);
  }
  await browser.close();
  report.pass = report.routes.every((r) => r.pass);
  writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2));
  writeFileSync(join(outDir, "report.md"), toMarkdown(report));
  process.stdout.write(toMarkdown(report));
  if (!report.pass) process.exitCode = 1;
}

function toMarkdown(report) {
  const lines = ["### Browser checks (axe, Lighthouse mobile, screenshots, layout, JavaScript)", ""];
  if (!report.routes.length) return lines.concat(["No public route changed, so there was nothing to check.", ""]).join("\n");
  lines.push("| Route | Result | Perf | A11y | BP | SEO | LCP | CLS | TBT | JS KB |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const r of report.routes) {
    const lh = r.lighthouse;
    const js = r.baseJsKb != null ? `${r.jsKb} (base ${r.baseJsKb})` : r.baseRef ? `${r.jsKb} (new route)` : `${r.jsKb}`;
    lines.push(`| \`${r.route}\`${r.mode === "no-worse" ? " (shared change: no worse than base)" : r.mode === "dark" ? " (dark until released: must be 404)" : ""} | ${r.pass ? "pass" : `**fail (${r.problems.length})**`} | ${lh?.scores.performance ?? "-"} | ${lh?.scores.accessibility ?? "-"} | ${lh?.scores["best-practices"] ?? "-"} | ${lh?.scores.seo ?? "-"} | ${lh ? `${lh.lcpMs} ms` : "-"} | ${lh?.cls ?? "-"} | ${lh ? `${lh.tbtMs} ms` : "-"} | ${js} |`);
  }
  for (const r of report.routes) {
    if (!r.problems.length && !r.warnings.length) continue;
    lines.push("", `<details><summary><code>${r.route}</code>: ${r.problems.length} to fix, ${r.warnings.length} notes</summary>`, "");
    for (const p of r.problems) lines.push(`- ✖ ${p}`);
    for (const w of [...new Set(r.warnings)].slice(0, 25)) lines.push(`- ○ ${w}`);
    lines.push("", "</details>");
  }
  lines.push("", "TBT (total blocking time) stands in for INP, which needs real taps to measure.", "");
  return lines.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e); process.exitCode = 1; });
