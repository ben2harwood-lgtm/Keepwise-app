// A4 household plan offline, walked in Chromium with the store app's user agent.
// Needs a server built or started with KEEPWISE_APP_OFFLINE=1 on localhost (service workers need a secure origin).
//   Release build: run after the R1 release build, local test member and server from tests/gate/exact-release.ts
//     (KEEPWISE_APP_OFFLINE=1 at build time). The synthetic member's cookie is used.
//   Local: KEEPWISE_APP_OFFLINE=1 LIBRARY_PREVIEW=1 KEEPWISE_PREVIEW=1 npx next dev -p 3101
//     (preview shows the pending chip and note; LIBRARY_PREVIEW opens the library outside production only).
// node tests/mobile/app-offline.mjs   (KW_BASE overrides http://localhost:3101, CHROME_PATH picks the browser)
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { CURRENT, memberCookie, SESSION_COOKIE } from "../../scripts/gate/member.mjs";

const server = process.env.KW_BASE ?? "http://localhost:3101";
const household = "/library/household";
const APP_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile KeepWiseApp/1 (ios)";

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: APP_UA, serviceWorkers: "allow" });
  if (existsSync("gate-out/member/member.json")) {
    const { outboxUrl } = JSON.parse(readFileSync("gate-out/member/member.json", "utf8"));
    await context.addCookies([CURRENT, { name: SESSION_COOKIE, value: await memberCookie({ server, outboxUrl }) }]
      .map((c) => ({ ...c, url: server, httpOnly: true, secure: true, sameSite: "Lax" })));
  }
  // Stand-in for the native bridge (StoreRules). window.__kwLock is what A3's householdUnlocked would answer;
  // openEmergency records the call instead of loading the bundled page.
  await context.addInitScript(() => {
    window.__kwLock = { unlocked: true };
    window.__kwEmergency = 0;
    window.Capacitor = { Plugins: { StoreRules: {
      householdUnlocked: async () => window.__kwLock,
      openEmergency: async () => { window.__kwEmergency++; localStorage.setItem("kw-a4-emergency", String(window.__kwEmergency)); },
      setPlanSaved: async ({ saved }) => { localStorage.setItem("kw-a4-plan-saved", String(saved)); },
    } } };
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  // 1. Online visit in the app: the page registers the worker and asks it to keep the plan page.
  const response = await page.goto(server + household, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200);
  assert.equal(new URL(page.url()).pathname, household, "signed-in member (or LIBRARY_PREVIEW) required");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.app), "1");
  const preview = await page.locator('[aria-label="Preview site"]').count() > 0;
  const chip = page.getByText("Plans made here are saved on this phone", { exact: true });
  assert.equal(await chip.isVisible(), preview, "the pending chip shows on the preview only");

  // Save a marker in the app's own storage, the way the plan is kept, to prove it survives the offline reload.
  await page.evaluate(() => localStorage.setItem("kw-a4-walk", "kept"));
  await page.waitForFunction(async path => {
    const cache = await caches.open("kw-offline-app-v1");
    const keys = (await cache.keys()).map(request => new URL(request.url).pathname);
    return keys.includes(path) && keys.some(key => key.endsWith(".js"));
  }, household, { timeout: 30_000 });

  // The other kept pages (family agreement where this build serves it, the printable pack).
  const kept = JSON.parse((await (await fetch(server + "/kw-offline.js")).text()).split("\n", 1)[0]
    .replace(/^const config = |;$/g, "")).app.filter(path => path !== household);
  for (const path of kept) {
    await page.goto(server + path, { waitUntil: "networkidle" });
    await page.waitForFunction(async path => (await (await caches.open("kw-offline-app-v1")).keys())
      .some(request => new URL(request.url).pathname === path), path, { timeout: 30_000 });
  }
  await page.goto(server + household, { waitUntil: "networkidle" });

  // 2. Airplane mode: reload, then open the plan again from a cold page.
  await context.setOffline(true);
  for (const open of [() => page.reload({ waitUntil: "load" }), () => page.goto(server + household, { waitUntil: "load" })]) {
    const offline = await open();
    assert.equal(offline?.status(), 200);
    assert.equal(await page.getByRole("heading", { level: 1 }).first().innerText(), "Your household");
    assert.doesNotMatch(await page.locator("body").innerText(), /Offline outline/);
    assert.equal(await page.evaluate(() => localStorage.getItem("kw-a4-walk")), "kept");
    // Hydration proves the page's scripts came from the saved copies: the store tab bar is client-rendered.
    await page.locator(".app-tabs [aria-current=page]").waitFor({ timeout: 15_000 });
    if (preview) {
      await page.getByText("You’re offline. Changes you make here are saved on this phone.").waitFor();
      assert(await chip.isVisible());
    }
  }

  // Help on a saved page opens the bundled contacts (native), not the uncached /emergency.
  await page.locator('.app-tabs a:has-text("Help")').click();
  await page.waitForFunction(() => localStorage.getItem("kw-a4-emergency") === "1");
  assert.equal(new URL(page.url()).pathname, household);
  assert.equal(await page.evaluate(() => localStorage.getItem("kw-a4-plan-saved")), "true");
  // So does the signpost at the top of the page, a Next <Link> (it would otherwise navigate to the uncached page).
  await page.locator('.emergency-band a[href="/emergency"]').click();
  await page.waitForFunction(() => localStorage.getItem("kw-a4-emergency") === "2");
  assert.equal(new URL(page.url()).pathname, household);
  // Offline, the Plan tab opens the saved plan, not the dashboard (never kept), starting from another kept page.
  await page.goto(server + "/library/first-phone/pack", { waitUntil: "load" });
  await page.locator(".app-tabs [aria-current=page]").waitFor({ timeout: 15_000 });
  await page.locator('.app-tabs a:has-text("Plan")').click();
  await page.waitForURL(url => new URL(url).pathname === household, { timeout: 15_000 });
  await page.locator(".app-tabs [aria-current=page]").waitFor({ timeout: 15_000 });
  assert.equal(await page.getByRole("heading", { level: 1 }).first().innerText(), "Your household");

  // Without a passed device lock (A3 missing, or not passed) the plan never opens offline.
  for (const answer of [null, { unlocked: false }]) {
    await page.addInitScript(value => {
      const rules = window.Capacitor.Plugins.StoreRules;
      window.__kwLock = value;
      if (value) rules.householdUnlocked = async () => window.__kwLock;
      else delete rules.householdUnlocked;
    }, answer);
    await page.goto(server + household, { waitUntil: "load" });
    await page.getByText("Saved choices are unavailable").waitFor({ timeout: 15_000 });
    assert.doesNotMatch(await page.locator("body").innerText(), /Plans made here are saved on this phone/);
  }
  await page.close();
  const fresh = await context.newPage();
  fresh.on("pageerror", error => errors.push(error.message));

  for (const path of kept) {
    assert.equal((await fresh.goto(server + path, { waitUntil: "load" }))?.status(), 200, path);
    await fresh.locator(".app-tabs [aria-current=page]").waitFor({ timeout: 15_000 });
    assert.doesNotMatch(await fresh.locator("body").innerText(), /Saved choices are unavailable/, path);
  }

  // 3. Pages that were never kept still fail closed offline rather than showing a stale or member copy.
  await assert.rejects(fresh.goto(server + "/library", { waitUntil: "load" }));

  // 4. Back online and signed out: the copies go.
  await context.setOffline(false);
  await fresh.goto(server + household, { waitUntil: "networkidle" });
  const status = await fresh.evaluate(async () => (await fetch("/auth/sign-out", { method: "POST", redirect: "manual" })).status);
  await fresh.waitForFunction(async () => !(await caches.keys()).includes("kw-offline-app-v1"), null, { timeout: 10_000 })
    .catch(() => assert.fail(`app copies survived sign-out (POST answered ${status})`));
  // The next page in the app tells the home there is no saved plan any more.
  await fresh.goto(server + "/guides", { waitUntil: "networkidle" });
  await fresh.waitForFunction(() => localStorage.getItem("kw-a4-plan-saved") === "false", null, { timeout: 10_000 });
  assert.deepEqual(errors.filter(message => !/Failed to fetch|NetworkError|Load failed/.test(message)), []);
  console.log("A4 offline walk passed:", [household, ...kept].join(", "), preview ? "(preview: chip and note shown)" : "(live: pending copy hidden)");
} finally {
  await browser.close();
}
