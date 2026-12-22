// Run with pinned dependencies and headless Chromium.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "t11-out", loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import SharedDeviceHandBack from "./features/device-handover/ui/hand-back";
    createRoot(document.querySelector("main")).render(React.createElement(SharedDeviceHandBack));
  ` },
});

const profile = await mkdtemp(join(tmpdir(), "hand-back-test-"));
const origin = "https://fictional-household.test";
const script = outputFiles.find(({ path }) => path.endsWith(".js")).text;
let browser;
try {
  browser = await open();
  let page = await fixturePage(browser);
  await page.goto(origin);
  await page.evaluate(() => {
    localStorage.setItem("unrelated", "keep");
    sessionStorage.setItem("unrelated", "keep");
  });
  const guest = page.getByRole("radio", { name: "Guest session" });
  const notification = page.getByRole("button", { name: "Hide the pretend lock-screen preview" });
  const download = page.getByRole("button", { name: "Put away the pretend downloaded file" });
  const completion = page.getByRole("heading", { name: "All four fictional surfaces have been handled." });
  const clear = page.getByRole("button", { name: "End and clear practice" });
  await guest.focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Practise closing the guest window" }).focus();
  await page.keyboard.press("Enter");
  await assertFocused(notification);
  assert.equal(await page.getByText("The pretend tab closed with the guest window.").count(), 1);
  assert.match(await page.getByText(/Still visible in this rehearsal/).textContent(), /Notification preview, Downloaded file/);
  await page.keyboard.press("Enter");
  await assertFocused(download);
  await page.keyboard.press("Enter");
  await assertFocused(completion);
  await page.keyboard.press("Tab");
  await assertFocused(clear);
  await page.keyboard.press("Enter");
  await empty(page);
  await assertFocused(guest);
  assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]),
    [["unrelated"], ["unrelated"]]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);

  await page.getByRole("radio", { name: "Shared household device" }).click();
  await page.goto(origin + "/other");
  await page.goBack({ waitUntil: "commit" });
  await empty(page);
  await page.getByRole("radio", { name: "Personal device" }).click();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await empty(page);
  await page.getByRole("radio", { name: "Personal device" }).click();
  await page.reload();
  await empty(page);
  await page.getByRole("radio", { name: "Guest session" }).click();
  await browser.close();

  browser = await open();
  page = await fixturePage(browser);
  await page.goto(origin);
  await empty(page);
  assert.equal(await page.evaluate(() => localStorage.getItem("unrelated")), "keep");
  console.log("T11 Chromium: keyboard focus, explicit clear, back, reload, same-profile browser restart and untouched unrelated storage at 375px.");

  function open() {
    return chromium.launchPersistentContext(profile, {
      ignoreDefaultArgs: ["--disable-back-forward-cache"],
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      viewport: { width: 375, height: 680 }, isMobile: true, hasTouch: true,
    });
  }
  async function fixturePage(context) {
    const page = context.pages()[0] ?? await context.newPage();
    page.on("download", () => { throw new Error("The rehearsal must never create a download"); });
    await page.route(/^https?:/, (route) => {
      if (route.request().url() === origin + "/app.js") return route.fulfill({ contentType: "text/javascript", body: script });
      if (route.request().url() === origin + "/") return route.fulfill({
        contentType: "text/html",
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><main></main><script src="/app.js"></script>',
      });
      if (route.request().url() === origin + "/other") return route.fulfill({ contentType: "text/html", body: "Another page" });
      return route.abort();
    });
    return page;
  }
  async function empty(page) {
    await page.getByRole("radio", { name: "Guest session" }).waitFor();
    await page.getByRole("button", { name: "End and clear practice" }).waitFor({ state: "hidden" });
    for (const choice of await page.getByRole("group", { name: "Choose a pretend device" }).getByRole("radio").all()) {
      assert.equal(await choice.isChecked(), false);
    }
  }
  async function assertFocused(control) {
    assert.ok(await control.evaluate((element) => element === document.activeElement));
  }
} finally {
  await browser?.close();
  await rm(profile, { recursive: true, force: true });
}
