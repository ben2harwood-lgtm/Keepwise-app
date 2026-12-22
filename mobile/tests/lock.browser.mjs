// Like visual.snapshot.mjs, run separately with the root Playwright installation.
// This simulates the native responses. Real system prompts need device tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

test("home, lock and offline help with a simulated device credential", async t => {
  const browser = await chromium.launch({
    args: process.platform === "darwin" ? ["--single-process", "--no-zygote", "--disable-gpu"] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://localhost" || !/^\/(fonts\/)?[\w.-]+$/.test(url.pathname)) {
      errors.push(url.href);
      return route.abort();
    }
    return route.fulfill({ path: fileURLToPath(new URL("../www" + url.pathname, import.meta.url)) });
  });
  await page.addInitScript(() => {
    let enabled = true;
    window.Capacitor = { Plugins: { StoreRules: {
      lockStatus: async () => ({ enabled, available: true }),
      changeLock: async () => { enabled = !enabled; return { success: true }; },
      unlock: async () => ({ success: window.granted === true }),
    } } };
  });
  const session = await page.context().newCDPSession(page);
  await session.send("Network.overrideNetworkState", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
  });
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.goto("https://localhost/index.html");
    await page.click("#lock-settings");
    assert.equal(await page.isChecked("#lock-choice"), true);
    await page.click("#lock-choice");
    await page.waitForFunction(() => !document.getElementById("lock-choice").checked);
    await page.click("#family-card");
    await page.waitForURL("**/lock.html#card");
    await page.click("#unlock");
    assert.ok(await page.isHidden("#callback"));
    await page.evaluate(() => { window.granted = true; });
    await page.click("#unlock");
    assert.ok(await page.isVisible("#callback"));
    assert.ok(await page.isHidden("#make-card"));
    await page.click(".help");
    await page.waitForURL("**/emergency.html");
    await page.goBack();
    assert.ok(await page.isHidden("#callback"));
    await page.goto("https://localhost/lock.html");
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.locator(".help").evaluate(link => link.getBoundingClientRect().bottom <= innerHeight));
  }
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  assert.equal(await page.locator(".lock-mark").evaluate(el => getComputedStyle(el).backdropFilter), "none");
  assert.deepEqual(errors, []);
});
