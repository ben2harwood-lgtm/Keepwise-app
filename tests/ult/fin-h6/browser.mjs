// Independent host runner: actual pinned app, never a component-only mount.
// Start the admitted app with LAUNCH_ALL=1 LIBRARY_PREVIEW=1 on an unused
// loopback port. Supply FIN_H6_BASE_URL and PLAYWRIGHT_CHROMIUM_EXECUTABLE.
import assert from "node:assert/strict";
import { serialiseKeptChoices } from "../../../lib/first-phone/choices.ts";
import { chromium } from "playwright-core";
import { expectedRoutes } from "./expected-routes.mjs";
import { geometry } from "./geometry.mjs";

const base = new URL(process.env.FIN_H6_BASE_URL);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "synthetic loopback app only");
assert.ok(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, "host must name its admitted browser executable");
const choicesKey = "first-phone:choices:v1";
const progressKey = "keepwise:first-phone:v1";
const choices = serialiseKeptChoices({ ageBand: "11-12", parentPhone: "iphone", childPhone: "iphone", apps: ["whatsapp"] });
const progress = JSON.stringify({ version: 2, activeStage: "today", completed: { "today:iphone-family-group": "2026-11-11" } });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, headless: true });
const geometryFailures = [];
async function checkGeometry(page, mode) {
  const g = await geometry(page, mode);
  // Keep the whole-document check even if the overflow is inherited. Collect
  // failures so offline, saved-plan and other viewport evidence still executes.
  if (g.document > g.viewport) geometryFailures.push(`${mode}: document ${g.document}/${g.viewport}`);
  if (g.feature.scrollWidth > g.feature.clientWidth || g.outsideFeature.length) {
    geometryFailures.push(`${mode}: H6 boundary overflow; see emitted element geometry`);
  }
}
try {
  for (const width of [375, 640, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: width === 640 ? 2 : 1 });
    // No public-provider requests leave the browser, including link clicks.
    await context.route(/^https?:/, route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const open = () => page.goto(new URL("/library/x/platform-guides", base).href);
    await open();
    const phone = page.getByRole("combobox", { name: "Phone pairing", exact: true });
    await phone.waitFor(); // fails if host preview/access/index is not ready
    await page.evaluate(({ choicesKey, progressKey, choices, progress }) => {
      localStorage.setItem(choicesKey, choices);
      localStorage.setItem(progressKey, progress);
    }, { choicesKey, progressKey, choices, progress });
    await page.reload();
    const selected = page.getByRole("link", { name: /provider setup instructions/ });
    const saved = page.getByRole("link", { name: "Open the saved household first-phone walkthrough", exact: true });
    const snapshot = () => page.evaluate(({ choicesKey, progressKey }) => [localStorage.getItem(choicesKey), localStorage.getItem(progressKey)], { choicesKey, progressKey });
    assert.equal(await selected.count(), 0);
    for (const { id, name, href } of expectedRoutes) {
      await phone.selectOption(id);
      const exactAction = page.getByRole("link", { name, exact: true });
      assert.equal(await exactAction.count(), 1, `${id}: exact accessible setup name`);
      assert.equal(await selected.getAttribute("href"), href, `${id}: exact setup destination`);
      assert.equal(await exactAction.getAttribute("href"), href);
      assert.deepEqual(await snapshot(), [choices, progress]);
    }
    for (const mismatch of ["version", "missing-menu", "account", "region"]) {
      await page.getByRole("combobox", { name: "What differs on your screen?", exact: true }).selectOption(mismatch);
      assert.ok((await page.getByRole("status").allTextContents()).some(text => text.length > 30));
    }
    // Exercise the ordinary anchor click; abort externally at the browser boundary.
    const href = await selected.getAttribute("href");
    const request = page.waitForRequest(href);
    await selected.click({ noWaitAfter: true });
    assert.equal((await request).url(), href);
    await open();
    assert.deepEqual(await snapshot(), [choices, progress]);
    await phone.selectOption("other");
    assert.equal(await selected.count(), 0);
    assert.ok(await page.getByText(/Pairing coverage is unknown/).isVisible());
    // Known preceding ordinary link, followed by a real Tab into the select.
    // Native Mac/Chromium typeahead was observed by the independent checker.
    await page.getByRole("link", { name: "Open the new-app decision worksheet", exact: true }).focus();
    await page.keyboard.press("Tab");
    assert.ok(await phone.evaluate(el => el === document.activeElement), "Tab from adjacent worksheet link reaches phone");
    await page.keyboard.type("Your Android phone");
    await page.keyboard.press("Tab");
    assert.equal(await phone.inputValue(), "android-iphone", "native keyboard typeahead selection");
    assert.equal(await selected.getAttribute("href"), expectedRoutes[1].href);
    assert.deepEqual(await snapshot(), [choices, progress]);
    await page.keyboard.press("Shift+Tab");
    assert.ok(await phone.evaluate(el => el === document.activeElement), "reverse Tab returns to phone");
    await page.keyboard.press("Space");
    await page.keyboard.press("Escape");
    assert.equal(await phone.inputValue(), "android-iphone", "cancel native menu preserves selection");
    assert.deepEqual(await snapshot(), [choices, progress]);
    await checkGeometry(page, width === 640 ? "equivalent 1280px/200% reflow: 640 CSS px at DPR2" : `normal ${width}px`);
    await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
    await checkGeometry(page, `CSS zoom2 at ${width}px; not native browser-menu zoom`);
    await page.evaluate(() => { document.documentElement.style.zoom = "1"; });
    await checkGeometry(page, `reset CSS zoom1 at ${width}px`);
    await context.setOffline(true);
    await phone.selectOption("none-android");
    assert.equal(await page.getByRole("link", { name: expectedRoutes[5].name, exact: true }).getAttribute("href"), expectedRoutes[5].href);
    await phone.selectOption("android-android");
    assert.equal(await selected.getAttribute("href"), expectedRoutes[4].href);
    assert.ok(await page.getByText(/leave the setting unconfirmed and return when connected/).isVisible());
    assert.deepEqual(await snapshot(), [choices, progress]);
    await context.setOffline(false);
    await saved.click();
    await page.locator("[data-walkthrough]").waitFor();
    assert.ok((await page.locator("[data-pairing]").innerText()).includes("your child's iPhone"));
    assert.equal((await snapshot())[0], choices);
    await page.evaluate(key => localStorage.removeItem(key), choicesKey);
    await page.reload();
    await page.locator("[data-no-answers]").waitFor();
    assert.ok(await page.getByRole("link", { name: "four questions", exact: true }).isVisible());
    console.log(`PASS interactions at ${width}px: exact six routes, blocked native click, saved iPhone separation, missing answers, unsupported, keyboard selection/cancel, loaded-page offline; geometry verdict follows separately`);
    await context.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(geometryFailures, [], "Whole-document and feature reflow checks remain required; concrete element geometry emitted above");
