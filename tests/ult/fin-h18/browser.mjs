// Private synthetic harness dated 2026-12-05. Intercepted origin; nothing leaves the browser.
// Run: node tests/ult/fin-h18/browser.mjs (needs playwright-core and a Chromium; set PLAYWRIGHT_CHROMIUM_EXECUTABLE).
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const origin = "https://fictional-fin-h18.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outfile: "fin-h18.js",
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  plugins: [{ name: "fin-h18-readers", setup(builder) {
    builder.onResolve({ filter: /_shell\/generated-state$/ }, () => ({ path: "fin-h18-readers", namespace: "fin-h18" }));
    builder.onLoad({ filter: /.*/, namespace: "fin-h18" }, () => ({
      resolveDir: root,
      contents: 'import { readSlice } from "./features/household-home/state"; export const sliceReaders = { "household-home": readSlice };',
    }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { FirstSession } from "./features/first-session/ui/session";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    createRoot(document.querySelector("main")).render(React.createElement(FirstSession, { baseSchema }));
  ` },
});
const script = outputFiles.find((file) => file.path.endsWith(".js")).text;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const outside = [];
  await context.route("**/*", (route) => route.request().url() === `${origin}/`
    ? route.fulfill({ contentType: "text/html", body: `<main></main><script>${script}</script>` })
    : (outside.push(route.request().url()), route.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(origin);
  const keep = page.getByRole("button", { name: /household plan/ });
  const status = page.locator("p[role=status]");

  // Make a card, then edit the form without remaking it: keeping saves the card as shown.
  await page.getByLabel("What is changing?").selectOption("travel");
  await page.getByLabel("When will you review it?").fill("2027-01-05");
  await page.getByRole("button", { name: "Make action card" }).click();
  await page.getByLabel("What is changing?").selectOption("new-device");
  await page.getByLabel("Who will start?").selectOption("together");
  await page.getByLabel("When will you review it?").fill("2027-03-01");
  await keep.click();
  assert.match(await status.innerText(), /Kept in your household plan/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("member:slices:v2"))["household-home"]);
  assert.equal(saved.event, "travel");
  assert.deepEqual(saved.assignments, [{ id: "screen-routine", owner: "adult" }]);
  assert.deepEqual(saved.reviews, [{ id: "screen-routine", day: "2027-01-05" }]);

  // Storage refuses the write: the page must not claim the card was kept.
  await page.getByRole("button", { name: "Make action card" }).click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await keep.click();
  assert.match(await status.innerText(), /Could not keep this card/);
  assert.equal(await keep.innerText(), "Keep it in your household plan");
  assert.equal(await keep.isEnabled(), true);

  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  console.log(JSON.stringify({ fixtureDate: "2026-12-05", checks: "keeps the shown card not later form edits; storage failure is reported", outside }));
  await context.close();
} finally {
  await browser.close();
}
