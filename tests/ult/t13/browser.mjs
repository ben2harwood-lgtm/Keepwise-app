// Generate the preview capability index before running this test with headless Chromium.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { PortablePackView } from "./features/portable-household-pack/ui/pack-view";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    createRoot(document.querySelector("main")).render(React.createElement(PortablePackView, { baseSchema }));
  ` },
});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const origin = "https://fictional-pack.test";
const options = { viewport: { width: 375, height: 680 }, isMobile: true, hasTouch: true };

try {
  const source = await browser.newPage(options);
  await source.addInitScript(() => {
    localStorage.setItem("member:slices:v2", JSON.stringify({
      "household-home": { version: 1, event: "travel", focus: null, confirmations: [
        { id: "app-decision", day: "2026-11-20", contentVersion: 1 },
      ] },
    }));
  });
  await mount(source);
  const outgoing = source.getByRole("group", { name: "Choose what to download" });
  await outgoing.getByRole("checkbox", { name: "Make a plan for one app" }).check();
  await outgoing.getByRole("checkbox", { name: "Prepare a handover sheet" }).check();
  const tasksOnly = JSON.parse(await download(source));
  assert.equal(tasksOnly.items[0].observation, null);
  assert.equal(tasksOnly.items[1].task, "handover-sheet");
  await outgoing.getByRole("checkbox", { name: "Include dated adult confirmations in the download" }).check();
  const file = await download(source);
  assert.equal(JSON.parse(file).items[0].observation.day, "2026-11-20");

  const destination = await browser.newPage(options);
  await mount(destination);
  const incoming = destination.getByRole("group", { name: "Preview a pack from another browser" });
  const fileInput = incoming.getByLabel("Household pack file");
  const added = destination.getByRole("region", { name: "Tasks added to this browser" });
  await chooseFile(incoming, file);
  await incoming.getByText("Available to add.").first().waitFor();
  assert.equal(await destination.evaluate(() => localStorage.length), 0);
  await incoming.getByRole("button", { name: "Close preview" }).press("Enter");
  assert.equal(await fileInput.evaluate((input) => input === document.activeElement), true, "focus after closing import preview");
  assert.equal(await destination.evaluate(() => localStorage.length), 0);
  await chooseFile(incoming, file);
  await incoming.getByRole("checkbox", { name: "Include dated adult confirmations for selected tasks" }).check();
  await incoming.getByRole("checkbox", { name: "Make a plan for one app" }).check();
  await incoming.getByRole("button", { name: "Add selected tasks to this browser" }).press("Enter");
  await destination.getByText(/Selected tasks added to this browser/).waitFor();
  assert.equal(await added.getByRole("heading").evaluate((heading) => heading === document.activeElement), true, "focus after adding tasks");
  await destination.reload();
  await added.getByRole("link", { name: "Make a plan for one app" }).waitFor();
  assert.equal(await added.getByText("2026-11-20").count(), 1);
  assert.equal(await added.getByRole("link", { name: "Prepare a handover sheet" }).count(), 0);
  assert.deepEqual(await destination.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("member:slices:v2")))),
    ["portable-household-pack"]);
  await chooseFile(incoming, JSON.stringify(tasksOnly));
  await incoming.getByText(/Conflict. This browser’s pack entry will be kept/).waitFor();
  assert.equal(await incoming.getByRole("checkbox", { name: "Make a plan for one app" }).isDisabled(), true);
  assert.equal(await destination.evaluate(() => document.documentElement.scrollWidth), 375);
  console.log("T13 Chromium: optional dates, no writes before confirmation, focus after close and apply, saved selection after reload and conflict retained at 375px.");

  async function mount(page) {
    await page.route(/^https?:/, (route) => {
      if (route.request().url() === origin + "/app.js") {
        return route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text });
      }
      if (route.request().url() === origin + "/") return route.fulfill({
        contentType: "text/html",
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><main></main><script src="/app.js"></script>',
      });
      return route.abort();
    });
    await page.goto(origin);
  }
  async function download(page) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download selected tasks" }).click();
    const chunks = [];
    const result = await pending;
    assert.equal(result.suggestedFilename(), "household-readiness-pack.json");
    for await (const chunk of await result.createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8");
  }
  async function chooseFile(group, contents) {
    await group.getByLabel("Household pack file").setInputFiles({
      name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(contents),
    });
  }
} finally {
  await browser.close();
}
