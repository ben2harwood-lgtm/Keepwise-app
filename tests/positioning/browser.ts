/// <reference types="vite/client" />
// npx vite-node -c vitest.config.ts tests/positioning/browser.ts (installed Chromium or CHROME_PATH).
// No server or hydration. Exercise the rendered links without following any URL.
import assert from "node:assert/strict";
import { chromium, type Locator } from "playwright-core";
import { renderToStaticMarkup } from "react-dom/server";
import globals from "../../app/globals.css?inline";
import storeApp from "../../app/store-app.css?inline";
import glass from "../../app/glass.css?inline";
import HomePage from "../../app/page";
import { layoutProblems } from "../../scripts/gate/browser.mjs";
import { firstClicks, limits, purpose } from "./home";

async function visible(locator: Locator) {
  assert.equal(await locator.count(), 1, locator.toString());
  assert(await locator.isVisible(), locator.toString());
  assert(await locator.evaluate(el => el.checkVisibility({ opacityProperty: true })), locator.toString());
}

// The same style sheets, in the same order, as app/layout.tsx.
const css = [globals, storeApp, glass].join("\n");
Object.assign(process.env, { KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "", BILLING_MODE: "off" });
assert(css.includes(".kw-home-urgent") && css.includes("prefers-color-scheme") && css.includes("@media print"));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const release of ["r0", "r1"]) {
    process.env.KEEPWISE_RELEASE = release;
    const html = renderToStaticMarkup(HomePage());
    for (const [width, height, colorScheme, media] of [
      [375, 812, "light", "screen"], [375, 812, "dark", "screen"],
      [1280, 800, "light", "screen"], [1280, 800, "dark", "screen"],
      [680, 1009, "light", "print"], // A4 content area with the site's 15mm margins
    ] as const) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme, offline: true, reducedMotion: "reduce" });
      page.setDefaultTimeout(3000);
      await page.emulateMedia({ media, colorScheme });
      await page.setContent(`<!doctype html><html lang="en-GB"><style>${css}</style><body>${html}</body></html>`);
      await page.evaluate(() => {
        document.addEventListener("click", event => {
          event.preventDefault();
          const link = (event.target as Element).closest("a");
          document.body.dataset.clicked = link?.getAttribute("href") ?? "";
        });
      });
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), colorScheme);
      assert.deepEqual(await page.evaluate(layoutProblems), []);
      const hero = page.locator("main .kw-home-hero");
      await visible(hero.getByRole("heading", { level: 1, name: /changing in your family/i }));
      await visible(page.locator("main").getByText(purpose));
      await visible(page.locator("main").getByText(limits));
      const urgent = hero.locator(".kw-home-urgent");
      await visible(urgent);
      assert.deepEqual(await urgent.locator("a").evaluateAll((links) => links.map((a) => a.getAttribute("href"))), ["/emergency#child-threatened", "/first-hour"]);
      const box = await urgent.boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, "Urgent help must fit before scrolling");
      for (const [name, path] of firstClicks) {
        const link = hero.getByRole("link", { name });
        await visible(link);
        assert.equal(await link.getAttribute("href"), path);
        if (media === "screen") {
          await link.click();
          assert.equal(await page.locator("body").getAttribute("data-clicked"), path);
        }
      }
      if (media === "screen") {
        const emergency = page.getByRole("main").getByRole("link", { name: "emergency signpost" }).first();
        await emergency.click();
        assert.equal(await page.locator("body").getAttribute("data-clicked"), "/emergency");
      }
      console.log(release, width, colorScheme, media, "passed");
      await page.close();
    }
  }
} finally {
  await browser.close();
}
