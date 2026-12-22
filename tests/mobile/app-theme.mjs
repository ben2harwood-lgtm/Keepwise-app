// Offline CSS regression check. Run with node tests/mobile/app-theme.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const css = ["app/tokens.css", "app/brand.css", "app/globals.css", "app/store-app.css",
  "app/app/learn/learn.css"].map(path => readFileSync(path, "utf8")).join("\n");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, offline: true });
  await page.setContent(`<!doctype html><style>${css}</style>
    <main class="kw-backdrop">
      <section class="page-hero"><h1 class="page-title">Plan</h1></section>
      <section class="kw-glass">Guide</section><div class="card">Card</div>
      <button class="button button-primary">Continue</button>
    </main>
    <div class="app-learn app-emerald">
      <ol class="app-glass learn-list"><li><a class="learn-row">Session <small>10 min</small></a></li></ol>
    </div>
    <nav class="app-glass app-tabs"><a>Learn</a><a aria-current="page">Plan</a></nav>`);
  const style = (selector, key = "backgroundColor") => page.$eval(selector, (el, k) => getComputedStyle(el)[k], key);
  const cdp = await page.context().newCDPSession(page);
  for (const scheme of ["light", "dark"]) {
    for (const reduced of [false, true]) {
      await cdp.send("Emulation.setEmulatedMedia", { features: [
        { name: "prefers-color-scheme", value: scheme },
        { name: "prefers-reduced-motion", value: "reduce" },
        { name: "prefers-reduced-transparency", value: reduced ? "reduce" : "no-preference" },
      ] });
      const light = scheme === "light";
      const web = light ? "rgb(238, 241, 236)" : "rgb(10, 15, 13)";
      assert.equal(await style("html"), web);
      await page.evaluate(() => { document.documentElement.dataset.app = "1"; });
      if (light) {
        assert.equal(await style("html"), "rgb(237, 242, 236)");
        assert.equal(await style("main"), "rgb(237, 242, 236)");
      } else {
        assert.match(await style("html", "backgroundImage"), /radial-gradient/);
      }
      const panel = light ? (reduced ? "rgb(249, 251, 248)" : "rgba(255, 255, 255, 0.72)")
        : (reduced ? "rgb(13, 49, 40)" : "rgba(10, 42, 35, 0.55)");
      for (const selector of [".kw-glass", ".card", ".learn-list"]) assert.equal(await style(selector), panel, selector);
      for (const selector of [".kw-glass", ".card", ".learn-list", ".page-hero", ".app-tabs"]) {
        assert.equal(await style(selector, "backdropFilter"), reduced ? "none" : "blur(24px) saturate(1.6)", selector);
        if (reduced) assert.match(await style(selector), /^rgb\(/, selector);
      }
      assert.equal(await style(".page-title", "color"), "rgb(255, 255, 255)");
      assert.equal(await style(".app-tabs a", "color"), "rgb(255, 255, 255)");
      assert.equal(await style(".button-primary"), "rgb(239, 214, 167)");
      assert.equal(await style(".button-primary", "color"), "rgb(11, 57, 47)");
      await page.evaluate(() => { delete document.documentElement.dataset.app; });
      assert.equal(await style("html"), web);
    }
  }
} finally {
  await browser.close();
}
