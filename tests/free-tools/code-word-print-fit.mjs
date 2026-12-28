#!/usr/bin/env node
/**
 * Full-size print check for the /code-word wallet card (Astra R41 J01-16). Not run by vitest: it needs a dev server.
 *   LIBRARY_PREVIEW=1 LAUNCH_ALL=1 npx next dev --webpack -p 3417, then node tests/free-tools/code-word-print-fit.mjs http://localhost:3417
 * Fills every box to its limit (four 30-character names, 20-character numbers that pass the UK mobile check, a 60-character backup, a 40-character
 * title), emulates print and checks each face of the wallet card is 85.6 x 54 mm with nothing past its edge. Exit 1 if not.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = process.argv[2] ?? "http://localhost:3417";
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const page = await browser.newPage();
await page.goto(`${base}/code-word`, { waitUntil: "networkidle" });
const inputs = page.locator("main input[maxlength]");
const n = await inputs.count();
for (let i = 0; i < n; i += 1) {
  const box = inputs.nth(i);
  const max = Number(await box.getAttribute("maxlength")) || 20;
  const tel = (await box.getAttribute("type")) === "tel";
  await box.fill(tel ? "+44 (0) 7700 900 123".slice(0, max) : "Wwwwwwwwww Wwwwwwwwww Wwwwwwwwww Wwwwwwwwww Wwwwwwwwww Wwwwwwwwww".slice(0, max));
}
await page.emulateMedia({ media: "print" });
// The corrected card folds: each face must be 85.6 x 54 mm. The held card is one face.
const faces = await page.evaluate(() => {
  const card = document.querySelector('[aria-label="Wallet card preview"]');
  const mm = 96 / 25.4;
  const parts = card.querySelectorAll(":scope > div").length ? [...card.querySelectorAll(":scope > div")] : [card];
  return parts.map((el) => {
    const r = el.getBoundingClientRect();
    const bottom = [...el.querySelectorAll("p, h3, dl")].reduce((m, c) => Math.max(m, c.getBoundingClientRect().bottom), r.top);
    return { width: r.width / mm, height: r.height / mm, content: (bottom - r.top) / mm, scroll: el.scrollHeight / mm };
  });
});
await browser.close();
const fits = faces.every((f) => f.width >= 85 && f.width <= 85.7 && Math.abs(f.height - 54) < 0.3 && f.content <= 54 && f.scroll <= 54.3);
console.log(JSON.stringify({ faces, fits }));
process.exit(fits ? 0 : 1);
