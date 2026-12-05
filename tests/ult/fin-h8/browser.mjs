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
    const review = page.getByRole("combobox", { name: "Choose a review", exact: true });
    await review.waitFor(); // fail closed if preview, entitlement or registration missing
    assert.ok(await page.getByText(/Draft adult practice/).isVisible());
    // Deny local persistence after hydration; this feature requires none.
    await page.evaluate(() => {
      for (const key of ["localStorage", "sessionStorage"]) Object.defineProperty(window, key, { configurable: true, get() { throw new Error("synthetic storage denied"); } });
    });
    const choices = await review.locator("option").evaluateAll(nodes => nodes.map(n => n.value).filter(Boolean));
    assert.equal(choices.length, 10);
    const geometry = [];
    for (const id of choices) {
      await review.selectOption(id);
      const guide = page.locator('section[aria-labelledby$="-guide"]');
      assert.ok((await guide.innerText()).includes("Applies to"));
      assert.ok((await guide.innerText()).includes("not a provider update date"));
      const tasks = guide.getByRole("combobox");
      assert.equal(await tasks.count(), 2);
      await tasks.nth(0).selectOption("unknown");
      await tasks.nth(1).selectOption("complete");
      assert.equal(await tasks.nth(0).inputValue(), "unknown");
      assert.ok(await page.getByText(/The underlying settings, provider access and outcomes are unknown/).isVisible());
      await review.selectOption("");
      await review.selectOption(id);
      assert.equal(await tasks.nth(0).inputValue(), "unknown");
      assert.equal(await tasks.nth(1).inputValue(), "complete");
    }
    // Keyboard focus and native selection, never a provider click.
    await review.focus();
    await page.keyboard.press("Tab");
    assert.ok(await page.locator('section[aria-labelledby$="-guide"] select').first().evaluate(el => el === document.activeElement));
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    for (const zoom of [1, 2]) {
      await page.evaluate(value => { document.documentElement.style.zoom = String(value); }, zoom);
      const measured = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
      geometry.push({ width, zoom, ...measured });
    }
    await page.evaluate(() => { document.documentElement.style.zoom = "1"; });
    await context.setOffline(true);
    await review.selectOption("google-ads");
    await page.getByRole("combobox", { name: "Review the personalised ads choice", exact: true }).selectOption("unknown");
    assert.ok(await page.getByText(/a permission is denied, or you are offline/).isVisible());
    await page.emulateMedia({ media: "print" });
    assert.ok(await page.getByText(/Draft adult practice/).isVisible());
    assert.ok(await page.getByText(/Removal is not guaranteed/).first().isVisible());
    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Clear this review", exact: true }).click();
    assert.equal(await review.inputValue(), "");
    assert.ok(await review.evaluate(el => el === document.activeElement));
    assert.equal(await page.getByText("Your review plan", { exact: true }).count(), 0);
    assert.deepEqual(external, [], "no outbound provider requests");
    console.log(JSON.stringify({ width, geometry, interactions: "passed", zoomScope: "CSS zoom2 plus 640px equivalent reflow; native browser zoom remains separate" }));
    assert.ok(geometry.every(g => g.document <= g.viewport), "whole-document overflow remains a failure, even if inherited");
    await context.close();
  }
} finally { await browser.close(); }
