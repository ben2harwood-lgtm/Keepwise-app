// Run with pinned dependencies and headless Chromium.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { seededPng, seededJpeg, pngTypes } from "../t1/fixtures.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import PrivacyExport from "./features/privacy-export/ui";
    import CombinedClues from "./features/combined-clues/ui";
    createRoot(document.getElementById("photo")).render(React.createElement(PrivacyExport));
    createRoot(document.getElementById("clues")).render(React.createElement(CombinedClues));
  ` },
});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 680 }, isMobile: true, hasTouch: true });
  const requests = [];
  const errors = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/^https?:/, (route) => route.abort());
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><main id="photo"></main><main id="clues"></main>');
  await page.addScriptTag({ content: outputFiles[0].text });

  const originalPng = seededPng(await sourceImage("image/png"));
  const originalJpeg = seededJpeg(await sourceImage("image/jpeg"));
  await choose("fictional-input.png", "image/png", originalPng);
  await page.getByText("Embedded text", { exact: true }).waitFor();
  await page.getByText("Exif camera data", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
  assert.equal(await page.getByText("fictional-input.png", { exact: false }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "Prepare checked PNG" }).isDisabled(), true);
  await box(4, 5, 25, 20);
  await page.getByRole("button", { name: "Crop to selected area" }).click();
  await box(2, 3, 12, 10);
  await page.getByRole("button", { name: "Cover selected area" }).click();

  const first = await prepareCopy();
  assert.deepEqual(await pixels(first.bytes, [[0, 0], [2, 3], [13, 12], [14, 12]]), {
    width: 25, height: 20,
    pixels: [[0, 127, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 127, 0, 255]],
  });
  assert.equal(first.bytes.includes("FICTIONAL ADDRESS"), false);
  assert.equal(originalPng.includes("FICTIONAL ADDRESS"), true);
  assert.deepEqual((await pixels(originalPng, [[6, 8]])).pixels, [[255, 0, 0, 255]]);
  await page.getByRole("button", { name: "Remove cover 1" }).click();
  assert.equal(await page.getByRole("link", { name: "Download PNG copy" }).count(), 0);
  assert.equal(await page.evaluate((url) => fetch(url).then(() => true, () => false), first.url), false);

  await choose("fictional-input.jpg", "image/jpeg", originalJpeg);
  await page.getByText("JPEG header. Displayed size 28 × 34 pixels.").waitFor();
  await box(10, 6, 10, 12);
  await page.getByRole("button", { name: "Cover selected area" }).click();
  const rotated = await prepareCopy();
  assert.equal(rotated.bytes.includes("SYNTHETIC XMP MARKER"), false);
  assert.deepEqual(await pixels(rotated.bytes, [[11, 6]]), { width: 28, height: 34, pixels: [[0, 0, 0, 255]] });
  const clearPhoto = page.getByRole("button", { name: "Clear photo and edits", exact: true });
  const photoChooser = page.getByLabel("Choose a fictional image");
  for (let presses = 0; presses < 50 && !await clearPhoto.evaluate((element) => element === document.activeElement); presses += 1) {
    await page.keyboard.press("Tab");
  }
  assert.equal(await clearPhoto.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  await clearPhoto.waitFor({ state: "hidden" });
  assert.equal(await page.getByRole("link", { name: "Download PNG copy" }).count(), 0);
  assert.equal(await page.evaluate((url) => fetch(url).then(() => true, () => false), rotated.url), false);
  assert.equal(await photoChooser.evaluate((element) => element === document.activeElement), true,
    "Keyboard clear should return focus to the empty file chooser");
  assert.equal(await photoChooser.inputValue(), "");
  await choose("damaged.png", "image/png", originalPng.subarray(0, -5));
  await page.getByText("Could not open that image.", { exact: false }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Download PNG copy" }).count(), 0);

  const compare = page.getByRole("button", { name: "Compare selected clues" });
  const poster = page.getByRole("checkbox", { name: /Thursdays at six/ });
  const caption = page.getByRole("checkbox", { name: /always go to Paper Boat Club/ });
  await poster.check();
  await caption.check();
  await compare.click();
  await page.getByText(/links the fictional household to that weekly routine/).waitFor();
  await poster.uncheck();
  await compare.click();
  await page.getByText(/do not form a routine or absence/).waitFor();
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("T8 Chromium: 375px, required manual review, seeded PNG layers, retained source, cropped and rotated covers, CRCs, revoked copies, keyboard clear with focus return, malformed input and clue reversal.");

  async function sourceImage(type) {
    const base64 = await page.evaluate((mime) => {
      const canvas = document.createElement("canvas");
      canvas.width = 34;
      canvas.height = 28;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#007f00";
      ctx.fillRect(0, 0, 34, 28);
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(6, 8, 12, 10);
      return canvas.toDataURL(mime, 1).split(",")[1];
    }, type);
    return Buffer.from(base64, "base64");
  }
  async function pixels(buffer, points) {
    return page.evaluate(async ({ data, points }) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      const { width, height } = image;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      image.close();
      return { width, height, pixels: points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]) };
    }, { data: [...buffer], points });
  }
  async function choose(name, mimeType, buffer) {
    await page.getByLabel("Choose a fictional image").setInputFiles({ name, mimeType, buffer });
  }
  async function box(x, y, width, height) {
    for (const [name, value] of [["From left", x], ["From top", y], ["Width", width], ["Height", height]]) {
      await page.getByRole("spinbutton", { name, exact: true }).fill(String(value));
    }
  }
  async function prepareCopy() {
    await page.getByRole("checkbox", { name: "I have looked at the edited picture" }).check();
    await page.getByRole("button", { name: "Prepare checked PNG" }).click();
    const link = page.getByRole("link", { name: "Download PNG copy" });
    const url = await link.getAttribute("href");
    const downloaded = page.waitForEvent("download");
    await link.click();
    const download = await downloaded;
    assert.equal(download.suggestedFilename(), "edited-photo.png");
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    assert.deepEqual([...new Set(pngTypes(bytes))], ["IHDR", "IDAT", "IEND"]);
    return { bytes, url };
  }
} finally {
  await browser.close();
}
