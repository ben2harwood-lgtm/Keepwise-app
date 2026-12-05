// Run from any directory with the repository's installed dependencies and a headless Chromium.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { pngTypes, seededJpeg, seededPng } from "./fixtures.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: root,
  stdin: {
    resolveDir: root,
    contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import PhotoCleaner from './features/photo-cleaner/ui';
      createRoot(document.querySelector('main')).render(React.createElement(PhotoCleaner));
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
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 375, height: 670 }, isMobile: true, hasTouch: true });
  const requests = [];
  const errors = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/^https?:/, (route) => route.abort());
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><main></main>');
  await page.addStyleTag({ content: outputFiles.find(({ path }) => path.endsWith(".css")).text });
  await page.addScriptTag({ content: outputFiles.find(({ path }) => path.endsWith(".js")).text });
  const png = seededPng(await sourceImage("image/png"));
  const jpeg = seededJpeg(await sourceImage("image/jpeg"));

  await choose("synthetic.png", png);
  await page.getByText("Embedded text", { exact: true }).waitFor();
  await page.getByText("Exif camera data", { exact: true }).waitFor();
  await page.getByText("Before you share", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);

  // Keyboard-accessible controls, with an offset crop that intersects the chosen redaction.
  await box(6, 8, 12, 10);
  assert.equal(await page.getByRole("button", { name: "Prepare PNG copy" }).isDisabled(), true);
  await page.getByRole("button", { name: "Cover selected area" }).click();
  await box(4, 5, 25, 20);
  await page.getByRole("button", { name: "Crop to selection" }).click();

  const copy = await downloadCopy();
  assert.deepEqual(await readImage(copy), {
    width: 25, height: 20,
    points: [[0, 127, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 127, 0, 255]],
  });
  assert.deepEqual(await readImage(png, [[6, 8]]), {
    width: 34, height: 28,
    points: [[255, 0, 0, 255]],
  });
  assert.equal(png.includes("FICTIONAL ADDRESS"), true);
  assert.equal(copy.includes("FICTIONAL ADDRESS"), false);
  const pngUrl = await page.getByRole("link", { name: "Download PNG copy" }).getAttribute("href");
  await page.getByRole("button", { name: "Reset edits" }).click();
  assert.equal(await page.getByRole("link", { name: "Download PNG copy" }).count(), 0);
  assert.equal(await canReadUrl(pngUrl), false);

  // Exercise pointer-to-pixel coordinates from a cropped preview.
  await box(0, 0, 30, 24);
  await page.getByRole("button", { name: "Crop to selection" }).click();
  await page.getByLabel("Draw a box on the preview").check();
  const preview = await page.getByRole("img", { name: "Edited photo preview" }).boundingBox();
  await page.mouse.move(preview.x + preview.width * 0.2, preview.y + preview.height * 0.25);
  await page.mouse.down();
  await page.mouse.move(preview.x + preview.width * 0.6, preview.y + preview.height * 0.75);
  await page.mouse.up();
  for (const [label, value] of [["From left", "6"], ["From top", "6"], ["Width", "12"], ["Height", "12"]]) {
    assert.equal(await page.getByLabel(label, { exact: true }).inputValue(), value);
  }

  await choose("synthetic.jpg", jpeg);
  await page.getByText("JPEG header · 28 × 34 pixels as displayed").waitFor();
  await page.getByText("XMP data", { exact: true }).waitFor();
  const rotatedCopy = await downloadCopy();
  assert.equal(rotatedCopy.includes("SYNTHETIC XMP MARKER"), false);
  const rotated = await readImage(rotatedCopy, [[11, 6], [2, 2]]);
  assert.deepEqual([rotated.width, rotated.height], [28, 34]);
  assert.ok(rotated.points[0][0] > 210 && rotated.points[0][1] < 40);

  const rotatedUrl = await page.getByRole("link", { name: "Download PNG copy" }).getAttribute("href");
  await page.getByRole("button", { name: "Clear photo and edits" }).click();
  assert.equal(await canReadUrl(rotatedUrl), false);
  assert.equal(await page.getByRole("img").count(), 0);
  assert.equal(await page.getByRole("link", { name: "Download PNG copy" }).count(), 0);
  assert.equal(await page.getByLabel("Choose a photo").inputValue(), "");

  await choose("unsupported.png", Buffer.from("<svg/>"));
  await page.getByRole("alert").getByText("Choose a JPEG or a still PNG image.").waitFor();
  assert.equal(await page.getByRole("img").count(), 0);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("Headless Chromium: 375px layout, redacted PNG pixels, clipped crop, rotation, chunk/CRC checks, source retained, clear and zero requests passed.");

  async function sourceImage(type) {
    const base64 = await page.evaluate((mime) => {
      const canvas = document.createElement("canvas");
      canvas.width = 34;
      canvas.height = 28;
      const context = canvas.getContext("2d");
      context.fillStyle = "#007f00";
      context.fillRect(0, 0, 34, 28);
      context.fillStyle = "#ff0000";
      context.fillRect(6, 8, 12, 10);
      return canvas.toDataURL(mime, 1).split(",")[1];
    }, type);
    return Buffer.from(base64, "base64");
  }

  async function readImage(buffer, points = [[0, 0], [2, 3], [13, 12], [14, 12]]) {
    return page.evaluate(async ({ data, points }) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(data)], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      image.close();
      return { width: canvas.width, height: canvas.height, points: points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]) };
    }, { data: [...buffer], points });
  }

  async function choose(name, buffer) {
    await page.getByLabel("Choose a photo").setInputFiles({ name, mimeType: name.endsWith(".jpg") ? "image/jpeg" : "image/png", buffer });
  }

  async function box(x, y, width, height) {
    for (const [label, value] of [["From left", x], ["From top", y], ["Width", width], ["Height", height]]) {
      await page.getByRole("spinbutton", { name: label, exact: true }).fill(String(value));
    }
  }

  async function downloadCopy() {
    await page.getByRole("button", { name: "Prepare PNG copy" }).click();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download PNG copy" }).click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(), "photo-copy.png");
    const body = [];
    for await (const chunk of await download.createReadStream()) body.push(chunk);
    const png = Buffer.concat(body);
    const types = pngTypes(png);
    assert.ok(types.includes("IDAT"));
    assert.deepEqual([...new Set(types)], ["IHDR", "IDAT", "IEND"]);
    return png;
  }

  async function canReadUrl(url) {
    return page.evaluate(async (url) => {
      try {
        return (await fetch(url)).ok;
      } catch {
        return false;
      }
    }, url);
  }
} finally {
  await browser.close();
}
