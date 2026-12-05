// Private synthetic harness dated 2026-12-05. Intercepted origin; nothing leaves the browser.
// Run: node tests/ult/fin-h1/browser.mjs (needs playwright-core and a Chromium; set PLAYWRIGHT_CHROMIUM_EXECUTABLE).
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const origin = "https://fictional-fin-h1.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outfile: "fin-h1.js",
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  plugins: [{ name: "fin-h1-readers", setup(builder) {
    builder.onResolve({ filter: /_shell\/generated-state$/ }, () => ({ path: "fin-h1-readers", namespace: "fin-h1" }));
    builder.onLoad({ filter: /.*/, namespace: "fin-h1" }, () => ({
      resolveDir: root,
      contents: 'import { readSlice } from "./features/household-home/state"; export const sliceReaders = { "household-home": readSlice };',
    }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { HouseholdHome } from "./features/household-home/ui/home";
    import { publicFacts } from "./lib/first-phone/plan";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    createRoot(document.querySelector("main")).render(React.createElement(HouseholdHome, { baseSchema, facts: publicFacts, consultations: [] }));
  ` },
});
const script = outputFiles.find((file) => file.path.endsWith(".js")).text;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 }, acceptDownloads: true });
  const outside = [];
  await context.route("**/*", (route) => route.request().url() === `${origin}/`
    ? route.fulfill({ contentType: "text/html", body: `<meta name="viewport" content="width=device-width, initial-scale=1"><main></main><script>${script}</script>` })
    : (outside.push(route.request().url()), route.abort()));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(origin);
  await page.getByLabel("What is changing?").selectOption("travel");
  const items = page.locator("#family-actions ~ ol > li");
  await items.first().waitFor();
  const titles = async () => (await items.locator("a").allInnerTexts());
  assert.deepEqual(await titles(), ["Write down a routine for the week", "Prepare a handover sheet"]);

  // Reorder with the keyboard-reachable buttons.
  await items.nth(1).getByText("Change this action").click();
  await items.nth(1).getByRole("button", { name: /Move up/ }).click();
  assert.deepEqual(await titles(), ["Prepare a handover sheet", "Write down a routine for the week"]);

  // Assign, mark complete, record who, set a review date and download a calendar file.
  const first = items.nth(0);
  if (!(await first.locator("details").evaluate((d) => d.open))) await first.getByText("Change this action").click();
  await first.getByLabel("Who will do it?").selectOption("together");
  await first.getByRole("button", { name: /Mark complete/ }).click();
  await page.getByLabel("Who did this?").selectOption("another-adult");
  assert.match(await page.locator("#family-action-record ~ ul").innerText(), /Marked complete by another adult in your household, as you recorded it/);
  if (!(await first.locator("details").evaluate((d) => d.open))) await first.getByText("Change this action").click();
  await first.getByLabel("Review date (optional)").fill("2027-01-05");
  const download = page.waitForEvent("download");
  await first.getByRole("button", { name: /Download review date/ }).click();
  assert.equal((await download).suggestedFilename(), "household-reminder.ics");

  // Set aside and put back; all survives a reload.
  await items.nth(1).getByText("Change this action").click();
  await items.nth(1).getByRole("button", { name: /Set aside for now/ }).click();
  assert.deepEqual(await titles(), ["Prepare a handover sheet"]);
  await page.reload();
  await page.getByText("Set aside for now", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Who will do it?").first().inputValue(), "together");
  await page.getByRole("button", { name: /Put back in the plan/ }).click();
  assert.deepEqual(await titles(), ["Prepare a handover sheet", "Write down a routine for the week"]);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("member:slices:v2"))["household-home"]);
  assert.deepEqual(saved.assignments, [{ id: "handover-sheet", owner: "together" }]);
  assert.deepEqual(saved.reviews, [{ id: "handover-sheet", day: "2027-01-05" }]);
  assert.equal(saved.confirmations[0].by, "another-adult");
  assert.equal(JSON.stringify(saved).includes("Prepare a handover"), false, "No guide text is stored");

  await page.evaluate(() => { document.body.style.zoom = "2"; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "375px at 200% must not overflow");
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  console.log(JSON.stringify({ fixtureDate: "2026-12-05", checks: "reorder, assign, mark, who, review date, calendar file, set aside, restore, reload, 375px/200%", outside }));
  await context.close();
} finally {
  await browser.close();
}
