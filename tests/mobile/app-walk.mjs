// Run after the R1 release build, local test member and server from tests/gate/exact-release.ts.
// node tests/mobile/app-walk.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { isLaunchPath } from "../../lib/launch.ts";
import { isStoreAppBlockedPath } from "../../lib/store-app.ts";
import { affectedRoutes, CONFIG } from "../../scripts/gate/routes.mjs";
import { axeViolations, isMemberRoute, layoutProblems } from "../../scripts/gate/browser.mjs";
import { CURRENT, memberCookie, SESSION_COOKIE } from "../../scripts/gate/member.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const server = "http://localhost:3101";
const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const { routes, missingSamples } = affectedRoutes("all");
assert.deepEqual(missingSamples, []);
const { env } = read(".next/required-server-files.json").config;
assert.equal(env.KEEPWISE_RELEASE, "r1");
assert(!env.KEEPWISE_PREVIEW && !env.KEEPWISE_STUDY && !env.LAUNCH_ALL);
assert.equal(process.env.BILLING_MODE, "off");
const { outboxUrl, purchase } = read("gate-out/member/member.json");
const generated = Object.keys(read(".next/prerender-manifest.json").routes);
const pages = new Set([...routes, ...generated].filter(path => isLaunchPath(path) && !path.includes(".") && !path.startsWith("/api/")));
pages.add("/app/learn");

function phoneProblems() {
  const errors = [];
  const visible = selector => Array.from(document.querySelectorAll(selector)).filter(el => el.getClientRects().length);
  if (document.documentElement.dataset.app !== "1" || visible(".app-tabs [aria-current=page]").length !== 1) errors.push("Missing app shell");
  if (visible('.site-header, .footer, [data-kw-buy], [data-buy], a[href*="stripe.com"]').length) errors.push("Web chrome or purchase visible");
  for (const el of visible("a[href], button, input, select, summary, textarea")) {
    const target = el.labels?.[0] ?? el;
    const { width, height } = target.getBoundingClientRect();
    if (width < 44 || height < 44) errors.push(`${el.tagName} ${el.className} ${width}×${height}`);
  }
  return errors;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const failures = [];
try {
  for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme,
      isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 Mobile KeepWiseApp/1 (ios)" });
    for (const path of pages) {
      try {
        await page.context().clearCookies();
        if (isMemberRoute(path)) {
          await page.context().addCookies([CURRENT, { name: SESSION_COOKIE, value: await memberCookie({ server, outboxUrl }) }]
            .map((c) => ({ ...c, url: server, httpOnly: true, secure: true, sameSite: "Lax" })));
        }
        const query = (CONFIG.member.query[path] ?? "").replace("{purchase}", encodeURIComponent(purchase));
        const response = await page.goto(server + path + query, { waitUntil: "networkidle" });
        assert.equal(response?.status(), isStoreAppBlockedPath(path) ? 404 : 200);
        if (isStoreAppBlockedPath(path)) continue;
        assert.equal(new URL(page.url()).pathname, path);
        await page.evaluate(() => document.fonts.ready);
        const issues = [...await page.evaluate(layoutProblems), ...await page.evaluate(phoneProblems), ...await axeViolations(page, axe)];
        if (issues.length) failures.push({ path, colorScheme, issues });
      } catch (error) {
        failures.push({ path, colorScheme, error: error.message });
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(pages.size, "routes in light and dark");
assert.deepEqual(failures, []);
