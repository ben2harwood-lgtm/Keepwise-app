#!/usr/bin/env node
// Draws the app icons and splash screens from the KeepWise mark (app/icon.svg) with the pre-installed
// Chromium. Run from mobile/: node scripts/icons.mjs. Every PNG keeps the size of the file it replaces.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FOREST = "#0f3b2e";
const PAPER = "#f4f1ea";
const MIST = "#eef1ec";
const K = "M21 16h7v13.5L39.5 16H48L35.6 30.2 49 48h-8.6l-9.6-13.2-2.8 3.1V48h-7z";

const pngSize = (file) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
// The K, centred and scaled so the glyph's 64-unit box is `box` pixels wide.
const glyph = (w, h, box, fill) => `<g transform="translate(${(w - box) / 2} ${(h - box) / 2}) scale(${box / 64})"><path d="${K}" fill="${fill}"/></g>`;

const jobs = [];
const res = join(root, "android/app/src/main/res");
// iOS: one 1024 square, no transparency and no rounded corners (iOS rounds it).
jobs.push({ file: join(root, "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"),
  draw: (w, h) => svg(w, h, `<rect width="${w}" height="${h}" fill="${FOREST}"/>${glyph(w, h, w * 0.92, PAPER)}`), opaque: true });
for (const dir of readdirSync(res).filter((d) => d.startsWith("mipmap-") && !d.includes("anydpi"))) {
  jobs.push({ file: join(res, dir, "ic_launcher.png"),
    draw: (w, h) => svg(w, h, `<rect width="${w}" height="${h}" rx="${w * 0.22}" fill="${FOREST}"/>${glyph(w, h, w * 0.92, PAPER)}`) });
  jobs.push({ file: join(res, dir, "ic_launcher_round.png"),
    draw: (w, h) => svg(w, h, `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}" fill="${FOREST}"/>${glyph(w, h, w * 0.86, PAPER)}`) });
  // Adaptive icon foreground: 108dp canvas, keep the glyph inside the 66dp safe circle.
  jobs.push({ file: join(res, dir, "ic_launcher_foreground.png"), draw: (w, h) => svg(w, h, glyph(w, h, w * 0.62, PAPER)) });
}
const splash = (bg, fg, mark) => (w, h) => {
  const s = Math.min(w, h) * 0.22;
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${bg}"/><rect x="${(w - s) / 2}" y="${(h - s) / 2}" width="${s}" height="${s}" rx="${s * 0.22}" fill="${mark}"/>${glyph(w, h, s, fg)}`);
};
for (const dir of readdirSync(res).filter((d) => d === "drawable" || /^drawable-(land|port)-/.test(d))) {
  const file = join(res, dir, "splash.png");
  try { statSync(file); jobs.push({ file, draw: splash(MIST, PAPER, FOREST), opaque: true }); } catch {}
}
const splashSet = join(root, "ios/App/App/Assets.xcassets/Splash.imageset");
for (const f of readdirSync(splashSet).filter((f) => f.endsWith(".png"))) {
  jobs.push({ file: join(splashSet, f), draw: splash(MIST, PAPER, FOREST), opaque: true });
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const job of jobs) {
  const [w, h] = pngSize(job.file);
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:transparent">${job.draw(w, h)}</body></html>`);
  const buf = await page.screenshot({ omitBackground: !job.opaque, clip: { x: 0, y: 0, width: w, height: h } });
  writeFileSync(job.file, buf);
}
await browser.close();

// Adaptive icon background colour.
const bgXml = join(res, "values/ic_launcher_background.xml");
writeFileSync(bgXml, readFileSync(bgXml, "utf8").replace(/#[0-9A-Fa-f]{6}/, FOREST.toUpperCase()));
console.log(`Drew ${jobs.length} images`);
