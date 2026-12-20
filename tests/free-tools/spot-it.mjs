// Run with node tests/free-tools/spot-it.mjs. No server or release overrides.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const { outputFiles } = await build({
  bundle: true, write: false, outdir: "out",
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import "./app/globals.css";
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { SpotIt } from "./app/practice/SpotIt";
    createRoot(document.getElementById("root")).render(<SpotIt />);
  ` },
});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(3000);
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.setContent(`<!doctype html><html lang="en-GB"><style>${outputFiles.find(f => f.path.endsWith(".css")).text}</style><div id="root"></div></html>`);
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js")).text });
  const buttons = page.getByRole("button");
  const press = async key => {
    await page.keyboard.press("Tab");
    assert.ok(await buttons.first().evaluate(el => el === document.activeElement));
    await page.keyboard.press(key);
    await page.locator("h2:focus").waitFor();
  };
  await buttons.first().waitFor();
  for (let i = 0; i < 5; i++) {
    assert.equal(await buttons.count(), 3);
    const phrase = await buttons.first().innerText();
    await press("Enter");
    assert.ok((await page.locator("#play").innerText()).includes(phrase));
    const action = await buttons.first().innerText();
    await press("Space");
    const reveal = await page.locator("#play").innerText();
    assert.ok(reveal.includes(action) && reveal.includes(phrase));
    assert.doesNotMatch(reveal, /score|points|streak/i);
    await press("Enter");
  }
  assert.equal(await page.locator("h2:focus").innerText(), "What next?");
  await press("Enter");
  for (const width of [188, 375, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    assert.ok(await page.locator("button:visible, a:visible").evaluateAll(els =>
      els.every(el => el.offsetWidth >= 48 && el.offsetHeight >= 48 && el.getBoundingClientRect().right <= innerWidth)));
  }
  await buttons.last().click();
  await buttons.last().click();
  assert.equal(await buttons.count(), 1);
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator("button:visible").count(), 0);
  assert.equal(await page.locator("#paper article:visible").count(), 5);
  assert.match(await page.locator("body").innerText(), /Reveals for the adult/);
  assert.deepEqual(requests, []);
  console.log("Five keyboard rounds, replay, pointer choices, targets, print and no requests passed.");
} finally {
  await browser.close();
}
