// Host-admitted headless test of the actual, pinned, synthetic authenticated app.
// FIN_T1_APP_URL=http://127.0.0.1:<port>/library/x/photo-cleaner
// FIN_T1_STORAGE_STATE=<host-created synthetic adult session.json>
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright-core";
import { pngChunk, pngTypes, seededPng, syntheticPng } from "../t1/fixtures.mjs";

const target = new URL(process.env.FIN_T1_APP_URL || "http://invalid/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "Use an isolated loopback app");
assert.equal(target.pathname, "/library/x/photo-cleaner");
assert.equal(target.protocol, "http:");
const source = seededPng(picture(34, 28));
const original = Buffer.from(source);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 375, height: 810 }]) {
    const context = await browser.newContext({ viewport, acceptDownloads: true,
      storageState: process.env.FIN_T1_STORAGE_STATE });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => {
        const native = window.createImageBitmap.bind(window);
        let next = 0;
        const pending = new Map();
        const closed = [];
        window.__finT1 = { pending, closed, native, get next() { return next; } };
        // Delay only native decode completion. The real input/change, parser,
        // component lifecycle, editor, raster and export paths remain in use.
        window.createImageBitmap = async (...args) => {
          const id = ++next;
          try {
            await new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
          } finally {
            pending.delete(id);
          }
          const image = await native(...args);
          const close = image.close.bind(image);
          image.close = () => { closed.push(id); close(); };
          return image;
        };
      });
      await page.goto(target.href, { waitUntil: "networkidle" });
      const picker = page.getByLabel("Choose a photo", { exact: true });
      await picker.waitFor(); // Failure here means auth/preview setup is not ready.
      const requests = [];
      page.on("request", (request) => {
        if (/^https?:/.test(request.url())) requests.push(request.url());
      });
      await context.setOffline(true);
      const storage = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
      const beforeStorage = await storage();
      const clear = page.getByRole("button", { name: "Clear photo and edits", exact: true });
      const opening = page.getByText("Opening the image…", { exact: true });
      const preview = page.getByRole("img", { name: "Edited photo preview", exact: true });
      const copyLink = page.getByRole("link", { name: "Download PNG copy", exact: true });
      // Photo errors belong to this feature, not Next's page-wide route announcer.
      const photoFeature = page.getByRole("main").filter({
        has: page.getByRole("heading", { name: "Photo detail cleaner", exact: true }),
      });
      const alert = photoFeature.getByRole("alert");
      const choose = async (buffer = source) => {
        const id = await page.evaluate(() => window.__finT1.next + 1);
        await picker.setInputFiles({ name: "synthetic-2026-12-03.png", mimeType: "image/png", buffer });
        await page.waitForFunction((id) => window.__finT1.pending.has(id), id);
        assert.equal(await picker.isDisabled(), true);
        await opening.waitFor();
        return id;
      };
      const settle = async (id, fail = false) => {
        await page.evaluate(({ id, fail }) => {
          const job = window.__finT1.pending.get(id);
          if (fail) job.reject(new Error("Synthetic decode refusal"));
          else job.resolve();
        }, { id, fail });
        await page.waitForFunction((id) => !window.__finT1.pending.has(id), id);
      };
      const cleared = async () => {
        await clear.click();
        // Baseline fails here: picker remains disabled until cancelled decode settles.
        assert.equal(await picker.isEnabled(), true, "Clear must immediately enable the picker");
        assert.equal(await opening.count(), 0);
        assert.equal(await preview.count(), 0);
        assert.equal(await alert.count(), 0);
      };
      const closed = (id) => page.waitForFunction((id) => window.__finT1.closed.includes(id), id);
      const ready = async () => {
        await preview.waitFor();
        assert.equal(await picker.isEnabled(), true);
        assert.equal(await opening.count(), 0);
        assert.equal(await alert.count(), 0);
      };
      const box = async (x, y, width, height) => {
        for (const [label, value] of [["From left", x], ["From top", y], ["Width", width], ["Height", height]]) {
          await page.getByRole("spinbutton", { name: label, exact: true }).fill(String(value));
        }
      };

      // Ordinary pending -> clear -> no replacement, then a late successful return.
      const abandoned = await choose();
      await cleared();
      await settle(abandoned);
      await closed(abandoned);
      assert.equal(await preview.count(), 0);
      assert.equal(await picker.isEnabled(), true);

      // Cancelled success and failure must leave a replacement's loading state alone.
      for (const fail of [false, true]) {
        const old = await choose();
        await cleared();
        const replacement = await choose(picture(40, 32));
        await settle(old, fail);
        if (!fail) await closed(old);
        else await page.evaluate(() => new Promise(requestAnimationFrame));
        assert.equal(await picker.isDisabled(), true);
        await opening.waitFor();
        assert.equal(await alert.count(), 0);
        await settle(replacement);
        await ready();
        await page.getByText("PNG file · 40 × 32 pixels as displayed", { exact: true }).waitFor();
        await clear.click();
        await closed(replacement);
      }

      // A late return also cannot replace an already-edited replacement or revoke its copy.
      for (const fail of [false, true]) {
        const old = await choose(picture(40, 32));
        await cleared();
        const replacement = await choose();
        await settle(replacement);
        await ready();
        await page.getByText("Embedded text", { exact: true }).waitFor();
        await page.getByText("Exif camera data", { exact: true }).waitFor();
        await box(6, 8, 12, 10);
        assert.equal(await page.getByRole("button", { name: "Prepare PNG copy", exact: true }).isDisabled(), true);
        await page.getByRole("button", { name: "Cover selected area", exact: true }).click();
        await box(4, 5, 25, 20);
        await page.getByRole("button", { name: "Crop to selection", exact: true }).click();
        // Exercise actual keyboard activation rather than click the export control.
        await page.getByRole("button", { name: "Prepare PNG copy", exact: true }).focus();
        await page.keyboard.press("Enter");
        await copyLink.waitFor();
        const href = await copyLink.getAttribute("href");
        await settle(old, fail);
        if (!fail) await closed(old);
        else await page.evaluate(() => new Promise(requestAnimationFrame));
        await ready();
        assert.equal(await copyLink.getAttribute("href"), href);
        assert.equal(await page.getByRole("spinbutton", { name: "Width", exact: true }).inputValue(), "");
        const downloadEvent = page.waitForEvent("download");
        await copyLink.click();
        const download = await downloadEvent;
        const chunks = [];
        for await (const chunk of await download.createReadStream()) chunks.push(chunk);
        const copy = Buffer.concat(chunks);
        assert.deepEqual([...new Set(pngTypes(copy))], ["IHDR", "IDAT", "IEND"]);
        assert.equal(copy.includes("FICTIONAL ADDRESS"), false);
        assert.deepEqual(await pixels(copy, [[0, 0], [2, 3], [13, 12], [14, 12]]), {
          width: 25, height: 20, points: [[0, 127, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 127, 0, 255]],
        });
        assert.deepEqual(await pixels(source, [[6, 8]]), { width: 34, height: 28, points: [[255, 0, 0, 255]] });
        await clear.click();
        await closed(replacement);
        assert.equal(await copyLink.count(), 0);
        assert.equal(await page.evaluate(async (url) => {
          try { return (await fetch(url)).ok; } catch { return false; }
        }, href), false);
      }

      // Preserve a newer real parser error when the cancelled decode returns.
      const old = await choose();
      await cleared();
      await picker.setInputFiles({ name: "unsupported.png", mimeType: "image/png", buffer: Buffer.from("<svg/>") });
      await alert.getByText("Choose a JPEG or a still PNG image.", { exact: true }).waitFor();
      await settle(old);
      await closed(old);
      await alert.getByText("Choose a JPEG or a still PNG image.", { exact: true }).waitFor();
      assert.equal(await picker.isEnabled(), true);
      await clear.click();

      // Existing pagehide cleanup must likewise invalidate pending work immediately.
      const hidden = await choose();
      await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
      assert.equal(await picker.isEnabled(), true);
      await settle(hidden);
      await closed(hidden);
      assert.equal(await preview.count(), 0);
      assert.equal(await storage(), beforeStorage);
      assert.deepEqual(source, original);
      assert.deepEqual(requests, [], "No HTTP requests during local/offline photo work");
      assert.deepEqual(errors, []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log(`FIN-T1 actual app ${target.href}: ${viewport.width}px offline cancellation/replacement, keyboard export, pixels, metadata, URL cleanup and storage passed`);

      async function pixels(buffer, points) {
        return page.evaluate(async ({ bytes, points }) => {
          const image = await window.__finT1.native(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(image, 0, 0);
          image.close();
          return { width: canvas.width, height: canvas.height,
            points: points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]) };
        }, { bytes: [...buffer], points });
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

function picture(width, height) {
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const red = x >= 6 && x < 18 && y >= 8 && y < 18;
      const offset = y * (width * 4 + 1) + 1 + x * 4;
      rows.set(red ? [255, 0, 0, 255] : [0, 127, 0, 255], offset);
    }
  }
  const header = syntheticPng(width, height).subarray(0, 33);
  return Buffer.concat([header, pngChunk("IDAT", deflateSync(rows)), pngChunk("IEND")]);
}
