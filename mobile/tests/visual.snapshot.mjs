// Run separately from mobile-only CI with the root Playwright Chromium installation.
// node --test mobile/tests/visual.snapshot.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

test("bundled pages at 390 × 844 in light and dark", async t => {
  const browser = await chromium.launch({
    args: process.platform === "darwin" ? ["--single-process", "--no-zygote", "--disable-gpu"] : [],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, locale: "en-GB", timezoneId: "Europe/London",
  });
  await page.clock.setFixedTime(new Date("2026-12-20T19:00:00Z"));
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Serve the real bundle in memory. No web server, external sites or device bridge.
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://localhost" || !/^\/(fonts\/)?[\w.-]+$/.test(url.pathname)) {
      errors.push(url.href);
      return route.abort();
    }
    return route.fulfill({ path: fileURLToPath(new URL("../www" + url.pathname, import.meta.url)) });
  });

  const screens = ["index", "emergency", "check-in", "account-deletion"];
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    for (const name of screens) {
      await page.goto("https://localhost/" + name + ".html");
      if (name === "emergency") await page.locator("summary").nth(3).click();
      await page.evaluate(() => document.fonts.ready);
      assert.deepEqual(await page.evaluate(() => [...document.fonts].map(f => f.status)), ["loaded", "loaded"]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      const file = new URL(`snapshots/${name}-${colorScheme}.png`, import.meta.url);
      const actual = await page.screenshot();
      assert.ok(actual.equals(readFileSync(file)), file.pathname.split("/").pop());
    }
  }
  // Exercise solid panels, device fonts and large text with the network disconnected.
  await page.route("**/*.woff2", route => route.abort());
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await session.send("Network.overrideNetworkState", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
  });
  await page.setViewportSize({ width: 320, height: 640 });
  for (const name of screens) {
    await page.goto("https://localhost/" + name + ".html");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
      document.querySelectorAll("details").forEach(card => { card.open = true; });
    });
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await page.evaluate(() => [...document.fonts].map(f => f.status)), ["error", "error"]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, name);
    assert.equal(await page.locator("details, .reminder, li, section.card").first()
      .evaluate(el => getComputedStyle(el).backdropFilter), "none");
    if (name === "index") {
      assert.ok(await page.locator("#offline-note").isVisible());
      assert.equal(await page.locator("[data-site]:visible, #check-form").count(), 0);
      assert.ok(await page.locator(".urgent a").isVisible());
    }
    if (name === "emergency") {
      const targets = page.locator('a[href^="tel:"], a[href^="sms:"]');
      assert.equal(await targets.count(), 16);
      assert.ok(await targets.evaluateAll(links => links.every(link => link.offsetHeight >= 48)));
    }
  }
  assert.deepEqual(errors, []);
});
