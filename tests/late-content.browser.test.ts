import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { describe, expect, it } from "vitest";

// Part of a slow page that arrives after the browser check has passed is on screen before React reaches it. The style
// sheet hides it until AdultPage has asked the server whose it is (Astra roll-44 Q03 J01-5).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const rules = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").split("\n").filter((line) => line.includes("data-kw-adult"));

describe.skipIf(!existsSync(chrome))("what was made for one adult and arrives late", () => {
  it("shows only once it is marked as checked, or where there are no scripts", async () => {
    expect(rules).toHaveLength(2);
    const body = `<style>${rules.join("\n")}</style><div data-kw-adult="a"><p>Private</p></div><div data-kw-adult="a" data-kw-sure=""><p>Checked</p></div>`;
    const browser = await chromium.launch({ executablePath: chrome });
    try {
      for (const javaScriptEnabled of [true, false]) {
        const page = await (await browser.newContext({ javaScriptEnabled })).newPage();
        await page.setContent(body);
        expect([await page.getByText("Private").isVisible(), await page.getByText("Checked").isVisible()]).toEqual([!javaScriptEnabled, true]);
      }
    } finally { await browser.close(); }
  }, 30_000);
});
