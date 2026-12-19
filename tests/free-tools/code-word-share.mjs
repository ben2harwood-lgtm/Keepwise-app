// Offline browser check. Intercept the document itself and make no external requests.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const origin = "https://example.invalid";
const expected = "Can we agree a family code word face to face? Keep the word out of messages. Here’s our callback rule and a card to print: " + origin + "/code-word/join";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  for (const route of ["/code-word", "/code-word/join"]) {
    const builder = route === "/code-word";
    const { outputFiles } = await build({
      bundle: true, write: false, outdir: "out",
      define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_CODE_WORD_SHARE": '"1"' },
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
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const requests = [];
    await page.route("**/*", request => {
      if (request.request().isNavigationRequest()) {
        return request.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en-GB"><style>${css}</style><div id="root"></div></html>` });
      }
      requests.push(request.request().url());
      return request.abort();
    });
    await page.goto(origin + route + "?private=QUERY#FRAGMENT");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: async data => { window.shared = data; } });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } });
    });
    await page.addScriptTag({ content: js });
    await page.locator("main h1").waitFor();
    if (builder) {
      await page.getByText("Suggest a word pair").click();
      const word = await page.locator("output").innerText();
      const inputs = await page.locator("main input:not([type=checkbox])").all();
      assert.equal(inputs.length, 10);
      for (const [index, input] of inputs.entries()) await input.fill("SECRET" + index);
      await page.getByLabel("Older child").check();
      await page.getByRole("button", { name: "Share message" }).click();
      await page.getByRole("button", { name: "Copy text" }).click();
      const { shared, copied } = await page.evaluate(() => ({ shared: window.shared, copied: window.copied }));
      assert.deepEqual(shared, { text: expected });
      assert.equal(copied, expected);
      assert.ok(!expected.includes(word));
      for (const [name, prefix] of [["WhatsApp", "https://wa.me/?text="], ["SMS", "sms:?body="]]) {
        const href = await page.getByRole("link", { name }).getAttribute("href");
        assert.equal(href, prefix + encodeURIComponent(expected));
      }
    }
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, route + " at " + width);
    }
    await page.emulateMedia({ media: "print" });
    const text = await page.locator("body").innerText();
    assert.match(text, /call back/i);
    assert.doesNotMatch(text, /Send to your family|Who still needs one|WhatsApp/);
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true });
    assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, 1, route);
    assert.deepEqual(requests, []);
    console.log(route, "passed at 320/390/768/1440 and on one A4 sheet");
    await page.close();
  }
} finally {
  await browser.close();
}
