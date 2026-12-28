// Run with node tests/free-tools/print.mjs. Render the actual pages and styles without a server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

async function a4Pages(page) {
  // Chromium emits a /Page object per sheet and a separate /Pages tree.
  const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true });
  return pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

const held = /helpPagesHeld = \(\): boolean => true;/.test(readFileSync(new URL("../../lib/safety/help-pages-held.ts", import.meta.url), "utf8"));
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: process.argv.slice(2),
});
try {
  const page = await browser.newPage();
  for (const route of ["/first-hour", "/emergency"]) {
    const { outputFiles } = await build({
      bundle: true, write: false, external: ["/fonts/*", "/images/*"], outdir: "out",
      define: { "process.env.NODE_ENV": '"production"' },
      banner: { js: "var process = { env: {} };" },
      stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
        import "./app/globals.css";
        import React from "react";
        import { createRoot } from "react-dom/client";
        import Page from "./app${route}/page";
        createRoot(document.getElementById("root")).render(<Page />);
      ` },
    });
    const css = outputFiles.find(file => file.path.endsWith(".css")).text;
    const js = outputFiles.find(file => file.path.endsWith(".js")).text;
    await page.emulateMedia({ media: "screen" });
    await page.setContent(`<!doctype html><html lang="en-GB"><style>${css}</style><div id="root"></div></html>`);
    await page.addScriptTag({ content: js });
    await page.locator("header nav").waitFor();
    const firstHour = route === "/first-hour";
    // The rebuilt help (held in lib/safety/help-pages-held.ts) has a card for someone who can't speak, which the old pages don't.
    const rebuilt = !held;
    // Seven steps, other incidents and easy-read, or eight emergency contacts.
    // The missing child card (held in lib/safety/missing-child-help.ts) adds one more, and also needs the third sheet. So does the hurt child card (lib/safety/help-page-lines.ts).
    // The abuse at home card (held in lib/safety/home-abuse-help.ts) is for the screen only.
    const sections = page.locator(firstHour ? "main section[id], section[aria-labelledby=other]" : "main article:not(.no-print)");
    // The bullying card (held in lib/safety/picture-help.ts) adds a ninth contact and, only while it shows, a third sheet.
    // Two sheets is possible at 11pt with every step kept, but only with almost no space between lines and paragraphs,
    // and repeated web addresses removed. A small edit could then push it over. We chose a third sheet that is easy to
    // read instead (22 December 2026). Without either card, two is the limit.
    const bullying = await page.locator("#bullying").count();
    const missing = await page.locator("#missing").count();
    const hurt = await page.locator("#hurt").count();
    const banner = page.locator(firstHour ? '[aria-label="Urgent help"]' : ".emergency-band");
    const urgentText = await banner.innerText();
    // The warning about a checked device is for screens only. The hero keeps its copy, which print must hide.
    await sections.locator(rebuilt ? "p.no-print, [class*=screenOnly]" : "p.no-print").evaluateAll((lines) => lines.forEach((line) => line.remove()));
    const screenText = await sections.allInnerTexts();
    if (firstHour) {
      const ids = await sections.evaluateAll(nodes => nodes.map(node => node.id || node.getAttribute("aria-labelledby")));
      assert.deepEqual(ids, ["stop", "bank", "secure", "evidence", "report", "rules", "family", "other", "easy-read"]);
      assert.match(screenText.at(-1), rebuilt ? /^Short steps after a scam\..*1\. Stop contact.*5\. Report it/s : /^Short steps, in this order\..*1\. Stop all contact.*5\. Report it/s);
    } else {
      assert.equal(screenText.length, rebuilt ? 13 : 8 + bullying + missing + hurt, route);
    }

    await page.emulateMedia({ media: "print" });
    const text = await page.locator("body").innerText();
    assert.ok(text.startsWith(urgentText), route);
    assert.match(text, /^(?:If [^\n]+call|Call) 999/, route);
    if (rebuilt) assert.match(text, firstHour ? /Stop contact with the scammer.*Call your bank.*159/s : /Need police but can't speak safely\?.*Blackmail, sexual pressure.*Don't pay, send anything or meet.*101 now/s);
    else assert.match(text, firstHour ? /Stop all contact.*Call your bank.*159/s : /Sextortion or blackmail in progress.*Stop replying\. Don't pay,(?: and)? don't send any more images or videos.*101 now/s);
    assert.match(text, /Last checked/);
    assert.doesNotMatch(text, /Afraid of someone at home|Someone who checks this device|Someone checking this device/, route);
    if (rebuilt) assert.match(text, /Don't ask to see pictures\./);
    else if (firstHour) {
      assert.match(text, /Never (?:screenshot, save or forward a nude or sexual image or video of anyone under 18|open, screenshot, record, save or share a nude or sexual image or video of anyone who may have been under 18).*Only if no image or video is visible, and never an image or video of anyone under 18: screenshot the messages/s);
    }
    assert.doesNotMatch(text, /nothing to (buy|sell)|everything here is free/i);
    const chrome = page.locator("header, nav, button, footer a, [data-kw-buy]");
    assert.equal(await chrome.filter({ visible: true }).count(), 0, route);
    assert.deepEqual(await sections.filter({ visible: true }).allInnerTexts(), screenText, route);

    const count = await a4Pages(page);
    let originalPages = count;
    if (firstHour) {
      const easyRead = page.locator("main #easy-read");
      assert.equal(await easyRead.evaluate(node => getComputedStyle(node).breakBefore), "page");
      // Keep the original two-sheet limit, including sources, and require the
      // large-print version to start on an additional sheet.
      await page.addStyleTag({ content: "#easy-read { display: none !important; }" });
      originalPages = await a4Pages(page);
      assert.ok(count > originalPages, `${route} missing separate easy-read pages`);
    }
    // The corrected first-hour words (lib/safety/help-page-lines.ts) add the Northern Ireland police number and more
    // steps, which need a third sheet. On /emergency they need a fourth, kept at the same easy-to-read size.
    const longer = firstHour && (await page.locator("main").innerText()).includes("028 9065 0222");
    assert.ok(originalPages >= 1 && originalPages <= (hurt ? 4 : bullying || missing || longer ? 3 : 2), `${route} original printed ${originalPages} pages`);
    console.log(`${route}: ${count} A4 pages`);
  }
} finally {
  await browser.close();
}
