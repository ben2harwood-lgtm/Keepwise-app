import { existsSync, readFileSync } from "node:fs";
import postcss, { type Rule } from "postcss";
import { chromium } from "playwright-core";
import { describe, expect, it } from "vitest";

// Dry run 28 Dec: once the site's pages cover the safe areas in the apps, scrolled text showed through under the
// clock. A strip as tall as the status bar, in the page's own background (light, and Night Forest when dark), stays
// over it. Inside the apps only: the web has no such strip.
const css = readFileSync("app/store-app.css", "utf8");
const strips: Rule[] = [];
postcss.parse(css).walkRules((rule) => { if (rule.selector.includes("body::before")) strips.push(rule); });

it("puts a strip in the page's own background under the status bar, inside the apps only", () => {
  expect(strips.length).toBe(1);
  const [strip] = strips;
  expect(strip.selectors.every((selector) => selector.startsWith('html[data-app="1"]'))).toBe(true);
  const decl = (prop: string) => strip.nodes.find((node) => node.type === "decl" && node.prop === prop)?.toString().split(":").slice(1).join(":").trim();
  expect(decl("position")).toBe("fixed");
  expect(decl("top")).toBe("0");
  expect(decl("height")).toBe("env(safe-area-inset-top, 0px)");
  expect(decl("background")).toBe("var(--kw-app-wash) fixed");
  expect(decl("pointer-events")).toBe("none");
});

const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const sheets = ["app/tokens.css", "app/store-app.css"].map((file) => readFileSync(file, "utf8").replace(/^@import[^;]+;$/gm, "")).join("\n");

describe.skipIf(!existsSync(chrome))("the strip in a browser", () => {
  for (const scheme of ["light", "dark"] as const) {
    it(`matches the app page's background (${scheme}), and the web has none`, async () => {
      const browser = await chromium.launch({ executablePath: chrome });
      try {
        const page = await browser.newPage({ colorScheme: scheme });
        const look = async (app: boolean) => {
          await page.setContent(`<!doctype html><html${app ? ' data-app="1"' : ""}><style>${sheets}</style><body><p>Text</p></body></html>`);
          return page.evaluate(() => {
            const strip = getComputedStyle(document.body, "::before");
            return { content: strip.content, position: strip.position, image: strip.backgroundImage, colour: strip.backgroundColor,
              pageImage: getComputedStyle(document.documentElement).backgroundImage, pageColour: getComputedStyle(document.documentElement).backgroundColor };
          });
        };
        const app = await look(true);
        expect(app.position).toBe("fixed");
        expect([app.image, app.colour]).toEqual([app.pageImage, app.pageColour]);
        expect((await look(false)).content).toBe("none");
      } finally { await browser.close(); }
    });
  }
});
