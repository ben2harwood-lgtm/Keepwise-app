// Host heavy-slot only. Actual pinned app with synthetic entitled-adult access;
// no provider navigation, accounts, credentials or live settings. Not a component mount.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = new URL(process.env.FIN_H8_BASE_URL);
assert.equal(base.protocol, "http:");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "loopback only");
assert.ok(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, "host must name admitted browser");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, headless: true });
try {
  for (const width of [375, 640, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 },
      ...(process.env.FIN_H8_SYNTHETIC_STORAGE_STATE ? { storageState: process.env.FIN_H8_SYNTHETIC_STORAGE_STATE } : {}) });
    const external = [];
    await context.route(/^https?:/, route => {
      if (new URL(route.request().url()).origin === base.origin) return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    const url = new URL("/library/x/privacy-review", base).href;
    await page.goto(url);
    await page.getByText("Which apps and devices does your family use?").waitFor(); // fail closed if preview or registration missing
    assert.ok(await page.getByText(/Your family’s privacy checklist/).isVisible());
    // Deny local persistence after hydration; the checklist keeps marks in page memory only.
    await page.evaluate(() => {
      for (const key of ["localStorage", "sessionStorage"]) Object.defineProperty(window, key, { configurable: true, get() { throw new Error("synthetic storage denied"); } });
    });
    const geometry = [];
    for (const name of ["Snapchat", "WhatsApp", "iPhone", "Smart TV"]) await page.getByRole("checkbox", { name, exact: true }).check();
    // Social apps first, then messaging, then location sharing, then devices.
    const titles = await page.locator("article h3").allInnerTexts();
    assert.deepEqual(titles, ["Snapchat", "WhatsApp", "Snap Map", "Location on iPhone", "Smart TV", "Another smart device"]);
    const done = page.getByRole("radio", { name: "Done", exact: true });
    const later = page.getByRole("radio", { name: "Not now", exact: true });
    await done.nth(0).check();
    await later.nth(1).check();
    assert.ok(await page.getByText(/Next step:/).isVisible());
    assert.ok(await page.getByText(/The underlying settings, provider access and outcomes are unknown/).isVisible());
    // Keyboard: arrow keys move between Done and Not now.
    await done.nth(2).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    assert.ok(await later.nth(2).isChecked());
    for (const zoom of [1, 2]) {
      await page.evaluate(value => { document.documentElement.style.zoom = String(value); }, zoom);
      const measured = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
      geometry.push({ width, zoom, ...measured });
    }
    await page.evaluate(() => { document.documentElement.style.zoom = "1"; });
    await page.emulateMedia({ media: "print" });
    assert.ok(await page.getByText(/KeepWise doesn’t save or send your marks/).isVisible());
    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Clear this review", exact: true }).click();
    assert.equal(await page.getByText("Your review plan", { exact: true }).count(), 0);
    assert.deepEqual(external, [], "no outbound provider requests");
    console.log(JSON.stringify({ width, geometry, interactions: "passed", zoomScope: "CSS zoom2 plus 640px equivalent reflow; native browser zoom remains separate" }));
    assert.ok(geometry.every(g => g.document <= g.viewport), "whole-document overflow remains a failure, even if inherited");
    await context.close();
  }
} finally { await browser.close(); }
