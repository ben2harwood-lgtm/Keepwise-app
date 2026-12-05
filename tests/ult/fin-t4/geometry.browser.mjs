// Component-only regression, following tests/ult/t1/browser.mjs.
// Run under host heavy-slot with installed dependencies and Chromium:
// node tests/ult/fin-t4/geometry.browser.mjs
// This does not exercise or activate the guarded application route.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: root,
  stdin: {
    resolveDir: root,
    contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import Drill from './features/backup-restore-drill/ui';
      createRoot(document.querySelector('main')).render(React.createElement(Drill));
    `,
  },
  outdir: "unused-test-output",
  bundle: true,
  write: false,
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  for (const width of [375, 188]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const requests = [];
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // In-process loopback document supplies a secure context for real Web Crypto;
    // no HTTP server, application guard override or provider connection exists.
    const fixture = "http://127.0.0.1/fin-t4-component-fixture";
    await page.route(/^https?:/, (route) => route.request().url() === fixture
      ? route.fulfill({ contentType: "text/html", body: '<meta name="viewport" content="width=device-width, initial-scale=1"><main style="padding:16px"></main>' })
      : route.abort());
    await page.goto(fixture);
    page.on("request", (request) => requests.push(request.url()));
    await page.addStyleTag({ content: readFileSync(new URL("../../../app/brand.css", import.meta.url), "utf8") });
    const css = outputFiles.find(({ path }) => path.endsWith(".css"));
    if (css) await page.addStyleTag({ content: css.text });
    await page.addScriptTag({ content: outputFiles.find(({ path }) => path.endsWith(".js")).text });
    const prepare = page.getByRole("button", { name: "Prepare a sample", exact: true });
    await prepare.waitFor();
    await measure("initial");
    await prepare.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("status").filter({ hasText: "Sample prepared" }).waitFor();
    await measure("prepared");
    const missing = page.getByRole("button", { name: "I could not find the copy", exact: true });
    await missing.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "No copy selected", exact: true }).waitFor();
    await measure("receipt");
    await page.getByRole("button", { name: "Clear drill", exact: true }).focus();
    await page.keyboard.press("Enter");
    assert(await prepare.evaluate((element) => element === document.activeElement));
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    await page.close();

    async function measure(stage) {
      const buttons = await page.locator("main button").evaluateAll((elements) => elements.map((element) => {
        const box = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        const style = getComputedStyle(element);
        return {
          label: element.textContent,
          left: box.left, right: box.right, width: box.width, height: box.height,
          clipped: element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1,
          labelInside: [...range.getClientRects()].every((text) => text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1),
          whiteSpace: style.whiteSpace,
          fontSize: parseFloat(style.fontSize),
        };
      }));
      assert(buttons.length > 0);
      for (const button of buttons) {
        assert(button.left >= 0 && button.right <= width + 1, JSON.stringify({ width, stage, button }));
        assert(button.width > 0 && button.height >= 44 && button.fontSize >= 16);
        assert(!button.clipped && button.labelInside, JSON.stringify({ width, stage, button }));
        assert.equal(button.whiteSpace, "normal");
      }
      // Do not hide or subtract document overflow: full-route shared chrome is independently attributed.
      console.log(JSON.stringify({ scope: "local feature buttons only", width, stage, buttons }));
    }
  }
} finally {
  await browser.close();
}
