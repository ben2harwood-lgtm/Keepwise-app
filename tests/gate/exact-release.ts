// Run only via scripts/gate/vitest.release.ts against the CI runner's own next start.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { isLaunchPath } from "../../lib/launch";
import { isSalesPath } from "../../lib/release";
import { gbpPence } from "../../lib/pricing";
import { auditPage, parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { axeViolations, isMemberRoute, layoutProblems } from "../../scripts/gate/browser.mjs";
import { CURRENT, memberCookie, SESSION_COOKIE, sessionHeader } from "../../scripts/gate/member.mjs";
import { releaseWalk } from "../../scripts/gate/release";
import { checkPage } from "../../scripts/gate/rendered-claims.mjs";
import { CONFIG } from "../../scripts/gate/routes.mjs";
import { isClosedCheckoutPage } from "../../scripts/hosted-rehearsal/settings.mjs";

const base = "http://localhost:3101";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const release = process.env.KEEPWISE_RELEASE;
const free = release === "r0";
const sales = release === "r1";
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

// Signed out, the invitation page asks for a sign-in first. The members test below opens it signed in.
it.each(open.filter(path => path !== "/founding" || !process.env.FOUNDING_FAMILIES))("checks the rendered public page %s", async path => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    expect(await checkPage(page, base, path, claims)).toEqual([]);
    const body = parsePage(await page.locator("body").innerHTML());
    for (const el of body.querySelectorAll("script, style")) el.remove();
    const served = (target: string) => open.includes(target) ||
      (!free && (sales || !isSalesPath(target)) && isLaunchPath(target) && (isMemberRoute(target) || target.startsWith("/api/")));
    expect(auditPage(path, body, base, served, free)).toEqual([]);
    if (path === "/checkout/system") expect(isClosedCheckoutPage(body.toString())).toBe(true);
    if (path === "/") expect(await page.locator('a[href="/pricing"]').count() > 0).toBe(sales);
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
    await page.context().addCookies([CURRENT, { name: SESSION_COOKIE, value: cookie }].map(c => ({ ...c, url: base, secure: true })));
    const response = await fetch(base + "/api/account/export", {
      redirect: "manual", headers: { cookie: sessionHeader(cookie) },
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

// Members, no checkout: sign-in and an invited family's free year must work with every buying route closed.
if (release === "r0m") it("signs in, redeems an invitation and opens the library without offering a sale", async () => {
  const { appUrl, outboxUrl, supabaseUrl } = read("gate-out/member/member.json");
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const use = (cookie: string) => page.context().addCookies([CURRENT, { name: SESSION_COOKIE, value: cookie }].map(c => ({ ...c, url: base, secure: true })));
  const visit = async (path: string) => {
    expect((await page.goto(base + path, { waitUntil: "networkidle" }))?.status()).toBe(200);
    expect(page.url()).toBe(base + path);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/£\s?\d/);
    expect(await page.locator('a[href^="/checkout"], a[href^="/pricing"], a[href^="/gift"], form[action^="/api/billing/checkout"]').count()).toBe(0);
    await accessibility(page);
    return text;
  };
  const post = (path: string, fields: Record<string, string>, cookie: string) => fetch(base + path, {
    method: "POST", redirect: "manual", body: new URLSearchParams(fields).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: appUrl, cookie },
  });
  try {
    const cookie = await memberCookie({ server: base, outboxUrl });
    await use(cookie);
    expect(await visit("/library")).toContain("This account has no membership yet. Nothing is being charged.");
    expect(await page.locator("[data-member-home]").count()).toBe(0);
    expect(await visit("/founding")).toContain("Use your invitation code");

    const code = execFileSync(process.execPath, ["scripts/founding-codes.mjs", "create", "1", "gate"],
      { encoding: "utf8", env: { ...process.env, SUPABASE_URL: supabaseUrl } }).trim();
    const session = sessionHeader(cookie);
    expect((await post("/api/billing/founding", { code: "0".repeat(32) }, session)).headers.get("location")).toBe("/founding?result=invalid");
    expect((await post("/api/billing/founding", { code }, session)).headers.get("location")).toBe("/library");
    await visit("/library");
    expect(await page.locator("[data-member-home]").count()).toBe(1);
    expect(await visit("/founding")).toContain("Your free year is running");
    await visit("/account");
    for (const path of ["/api/billing/checkout", "/api/billing/gift"]) {
      expect((await post(path, {}, session)).status, path).toBe(404);
    }
    expect((await post("/api/account/membership", { action: "upgrade" }, session)).status).toBe(404);
    // Leaving stays open. This adult has nothing to cancel, so the page says it could not finish.
    expect((await post("/api/account/membership", { action: "cancel" }, session)).headers.get("location")).toBe("/account?result=held");

    // The "never had" store-review account: no email, the fixed code from server settings, and no membership of its own.
    const flow = await post("/auth/request", { email: process.env.REVIEWER_NONE_EMAIL!, adult: "yes", next: "/library" }, "");
    const jar = flow.headers.getSetCookie().map(line => line.split(";")[0]).join("; ");
    const wrong = await post("/auth/code", { code: "0000000000", next: "/library" }, jar);
    expect(wrong.headers.get("location")).toContain("reason=code-invalid");
    const right = await post("/auth/code", { code: process.env.REVIEWER_NONE_CODE!, next: "/library" }, jar);
    const reviewer = right.headers.getSetCookie().map(line => line.split(";")[0]).filter(pair => /^kw_adult_(session-|current=)./.test(pair) && !pair.endsWith("="));
    expect(reviewer).toHaveLength(2);
    await page.context().clearCookies();
    await page.context().addCookies(reviewer.map(pair => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: base, secure: true })));
    expect(await visit("/library")).toContain("This account has no membership yet.");
  } finally {
    await page.close();
  }
}, 120_000);
