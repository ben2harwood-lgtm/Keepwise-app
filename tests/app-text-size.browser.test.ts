import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import postcss from "postcss";
import { chromium, type Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
const appTextSize = createRequire(import.meta.url)("../lib/postcss/app-text-size.cjs");

// Helper three (28 Dec): the app-only text size rules change nothing on the web. Every class in the site's global
// style sheets is given an element; its computed font size and line height on the web are snapshotted, and must be
// the same with and without the app-only rules. In the app, the default text size is unchanged too.
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const files = ["app/tokens.css", "app/brand.css", "app/globals.css", "app/store-app.css", "app/glass.css"];
const raw = files.map((file) => readFileSync(file, "utf8").replace(/^@import[^;]+;$/gm, "")).join("\n");
const built = postcss([appTextSize()]).process(raw, { from: undefined }).css;
const classes = [...new Set([...raw.matchAll(/(?:^|[\s,{}])\.([a-z][\w-]*)(?=\s*[,{])/gm)].map((match) => match[1]))].sort();
const markup = `<main class="container">${["h1", "h2", "h3", "h4", "p", "small"].map((tag) => `<${tag}>Text</${tag}>`).join("")}
  ${classes.map((name) => `<div class="${name}">Text</div>`).join("")}</main>`;

describe.skipIf(!existsSync(chrome))("the app-only text size rules change nothing on the web", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await chromium.launch({ executablePath: chrome }); });
  afterAll(async () => { await browser?.close(); });

  async function sizes(css: string, width: number, app: string | null) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.setContent(`<!doctype html><html${app ? ` data-app="1" class="kw-store-app" style="--kw-type-scale: ${app}"` : ""}><style>${css}</style>${markup}</html>`);
    const found = await page.evaluate(() => [...document.querySelectorAll("main > *")].map((element) => {
      const style = getComputedStyle(element);
      return `${element.className || element.tagName.toLowerCase()} ${style.fontSize} ${style.lineHeight}`;
    }));
    await page.close();
    return found;
  }

  it("has an element for every class", () => {
    expect(classes.length).toBeGreaterThan(300);
  });

  for (const width of [375, 1280]) {
    it(`on the web at ${width} px: the same computed sizes, snapshotted`, async () => {
      const web = await sizes(raw, width, null);
      expect(await sizes(built, width, null)).toEqual(web);
      expect(web.join("\n")).toMatchSnapshot();
    });

    it(`in the app at ${width} px: the same at the default text size, larger at the largest`, async () => {
      const before = await sizes(raw, width, "1");
      expect(await sizes(built, width, "1")).toEqual(before);
      const largest = await sizes(built, width, "3.118");
      largest.forEach((line, index) => {
        const was = parseFloat(before[index].split(" ")[1]);
        const now = parseFloat(line.split(" ")[1]);
        expect(now, line).toBeGreaterThanOrEqual(was);
        if (was < 20 && !line.startsWith("app-tabs")) expect(now, line).toBeGreaterThan(was * 2);
        // Lines never overlap: where the web's line height was at least the text size, so is the app's.
        const [, , wasHeight] = before[index].split(" ");
        const [, , nowHeight] = line.split(" ");
        if (wasHeight.endsWith("px") && parseFloat(wasHeight) >= was) expect(parseFloat(nowHeight), line).toBeGreaterThanOrEqual(now * 0.99);
      });
    });
  }
});
