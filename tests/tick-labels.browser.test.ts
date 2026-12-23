import { existsSync, readFileSync } from "node:fs";
import { chromium, type Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The site's own style sheets, in the order app/layout.tsx loads them (globals.css imports tokens.css and brand.css).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const css = (file: string) => readFileSync(file, "utf8").replace(/^@import[^;]+;$/gm, "");
const sheets = ["app/tokens.css", "app/brand.css", "app/globals.css", "app/store-app.css", "app/glass.css", "components/household/household.module.css"];

// The lesson's tick box (components/MemberCourse.tsx) and Got a new phone?'s radios (components/household/PersonChanges.tsx).
const markup = `<main class="container">
  <label id="lesson" style="display: block; padding: 1rem 0"><input type="checkbox"> Mark this lesson complete</label>
  <fieldset class="fieldset"><legend>Who is the phone for?</legend><div class="row">
    <label id="same"><input type="radio" name="phone" checked> Same person, new phone</label>
    <label id="different"><input type="radio" name="phone"> Someone different</label>
  </div></fieldset></main>`;

describe.skipIf(!existsSync(chrome))("tick boxes and radio buttons sit beside their labels (flow review, 23 Dec)", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await chromium.launch({ executablePath: chrome }); });
  afterAll(async () => { await browser?.close(); });

  for (const width of [375, 768, 1280]) it(`at ${width} px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.setContent(`<!doctype html><style>${sheets.map(css).join("\n")}</style>${markup}`);
    const boxes = await page.evaluate(() => ["lesson", "same", "different"].map((id) => {
      const label = document.getElementById(id)!;
      const input = label.querySelector("input")!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents([...label.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!);
      const text = range.getBoundingClientRect();
      return { id, gap: text.left - input.right, rise: Math.abs((text.top + text.bottom) / 2 - (input.top + input.bottom) / 2), width: input.width };
    }));
    await page.close();
    for (const box of boxes) {
      expect(box.width, box.id).toBeLessThan(40);
      expect(box.gap, box.id).toBeGreaterThanOrEqual(0);
      expect(box.gap, box.id).toBeLessThan(16);
      expect(box.rise, box.id).toBeLessThan(8);
    }
  });
});
