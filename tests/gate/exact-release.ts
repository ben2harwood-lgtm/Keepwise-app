// Run only via scripts/gate/vitest.release.ts against the CI runner's own next start.
import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { isLaunchPath } from "../../lib/launch";
import { gbpPence } from "../../lib/pricing";
import { auditPage, parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { axeViolations, isMemberRoute, layoutProblems } from "../../scripts/gate/browser.mjs";
import { memberCookie, SESSION_COOKIE } from "../../scripts/gate/member.mjs";
import { releaseWalk } from "../../scripts/gate/release";
import { checkPage } from "../../scripts/gate/rendered-claims.mjs";
import { CONFIG } from "../../scripts/gate/routes.mjs";
import { checkSignedIn, checkSignedOutMemberPages, signedInSeeds } from "../../scripts/gate/signed-in-claims.mjs";
import { isClosedCheckoutPage } from "../../scripts/hosted-rehearsal/settings.mjs";

const base = "http://localhost:3101";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const release = process.env.KEEPWISE_RELEASE;
const free = release === "r0";
const { open, closed } = releaseWalk(release, read(".next/required-server-files.json").config.env,
  read(".next/prerender-manifest.json").routes);

let browser: Browser;
const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
beforeAll(async () => {
  expect(process.env.BILLING_MODE).toBe("off");
  console.log(release, process.env.GITHUB_SHA, readFileSync(".next/BUILD_ID", "utf8"), open.length, "public pages");
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
}, 60_000);
afterAll(async () => { await browser?.close(); });

it.each(closed)("returns 404 without redirecting %s", async path => {
  const response = await fetch(base + path, { redirect: "manual" });
  expect(response.status).toBe(404);
});

async function accessibility(page: Page) {
  // Reflow at the CSS width of a 1280px desktop at 400%. Real zoom and AT still need a human walk.
  await page.setViewportSize({ width: 320, height: 200 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(layoutProblems)).toEqual([]);
  const issues = await axeViolations(page, axeSource);
  expect(issues.filter((issue: { impact: string }) => CONFIG.thresholds.axeFailImpacts.includes(issue.impact))).toEqual([]);
}

it.each(open)("checks the rendered public page %s", async path => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    expect(await checkPage(page, base, path, claims)).toEqual([]);
    const body = parsePage(await page.locator("body").innerHTML());
    for (const el of body.querySelectorAll("script, style")) el.remove();
    const served = (target: string) => open.includes(target) ||
      (!free && isLaunchPath(target) && (isMemberRoute(target) || target.startsWith("/api/")));
    expect(auditPage(path, body, base, served, free)).toEqual([]);
    if (path === "/checkout/system") expect(isClosedCheckoutPage(body.toString())).toBe(true);
    if (path === "/") expect(await page.locator('a[href="/pricing"]').count() > 0).toBe(!free);
    await accessibility(page);
  } finally {
    await page.close();
  }
});

if (release === "r1") it("matches the signed-in account, receipt and export for the synthetic member", async () => {
  const { outboxUrl, purchase, email } = read("gate-out/member/member.json");
  const cookie = await memberCookie({ server: base, outboxUrl });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    await page.context().addCookies([{ name: SESSION_COOKIE, value: cookie, url: base, secure: true }]);
    const response = await fetch(base + "/api/account/export", {
      redirect: "manual", headers: { cookie: SESSION_COOKIE + "=" + cookie },
    });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.email).toBe(email);
    expect(data.payments).toHaveLength(1);
    const payment = data.payments[0];
    const { amount_pence, paid_at, period_end, subscription_id } = payment;
    expect(payment).toMatchObject({ renewal: false, refunded: false });
    expect(data.refunds).toEqual([]);
    expect(data.purchases).toMatchObject([{ id: purchase, amount_pence, currency: "GBP", paid_at, period_end }]);
    expect(data.subscriptions).toMatchObject([{ id: subscription_id, intent_id: purchase, current_period_end: period_end }]);
    const day = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Europe/London", dateStyle: "long" });
    for (const path of ["/library", "/account", "/account/receipt?purchase=" + purchase]) {
      expect((await page.goto(base + path, { waitUntil: "networkidle" }))?.status()).toBe(200);
      expect(page.url()).toBe(base + path);
      const text = await page.locator("main").innerText();
      if (path === "/library") expect(await page.locator("[data-member-home]").count()).toBe(1);
      else if (path === "/account") expect(text).toContain(`${gbpPence(amount_pence)} on ${day(paid_at)}, first year.`);
      else {
        expect(text).toContain("Reference: " + purchase);
        expect(text).toContain(gbpPence(amount_pence) + " GBP");
        expect(text).toContain(`Paid: ${day(paid_at)} · Paid until: ${day(period_end)}`);
      }
      await accessibility(page);
    }
  } finally {
    await page.close();
  }
});

if (release === "r1") it("shows a signed-in member no unapproved wording on any page they can reach", async () => {
  const { outboxUrl, purchase } = read("gate-out/member/member.json");
  const cookie = await memberCookie({ server: base, outboxUrl });
  const seeds = signedInSeeds(read(".next/prerender-manifest.json").routes);
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    await context.addCookies([{ name: SESSION_COOKIE, value: cookie, url: base, httpOnly: true, secure: true, sameSite: "Lax" }]);
    const { pages, problems } = await checkSignedIn({
      newPage: () => context.newPage(), base, seeds, claims, query: { "/account/receipt": "?purchase=" + purchase },
    });
    console.log(pages.length, "pages checked signed in");
    expect(problems).toEqual([]);
    for (const area of ["courses", "platforms", "practice", "tools"]) {
      expect(pages.some((path: string) => path.startsWith(`/library/${area}/`)), area).toBe(true);
    }
  } finally {
    await context.close();
  }
}, 600_000);

if (release === "r1") it("shows a signed-out visitor no unapproved wording on the member pages that answer them", async () => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const { pages, problems } = await checkSignedOutMemberPages({
      newPage: () => context.newPage(), base, seeds: signedInSeeds(read(".next/prerender-manifest.json").routes), claims,
    });
    expect(problems).toEqual([]);
    expect(pages).toEqual(expect.arrayContaining(["/library", "/account/delete"]));
  } finally {
    await context.close();
  }
}, 300_000);
