import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { chromium, type Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The gate (components/household/BrowserBoundary.tsx) keeps the server HTML and holds hydration until the saved-choices
// check passes. Once it passes, the held page must hydrate in place: React must never throw the server HTML away and
// draw the page again. The slow-phone report (23 Dec): React hydrates a finished Suspense boundary in a later,
// low-priority pass, so a check that passed before that pass reached the held page sent "ready" into a boundary that
// had not started hydrating, and React drew it again on the client. Built with the React the app runs (Next's own).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const root = fileURLToPath(new URL("../..", import.meta.url));
const nextReact: Plugin = { name: "next-react", setup(b) {
  b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: createRequire(root + "package.json").resolve("next/dist/compiled/" + args.path) }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const usePathname = () => '/library';" }));
} };
// The held page, a check that passes at once (signed out), and beside them the rest of a slow phone's first render:
// urgent work that keeps React busy until well after the check has passed, so the held page's own hydration pass
// has not started when "ready" arrives.
const tree = `
  import React, { useEffect, useState } from "react";
  import { BrowserGate } from "./components/household/BrowserBoundary";
  import { AdultPage } from "./components/household/AdultPage";
  import { SignedOutNotice } from "./components/household/ClearSavedChoices";
  function Busy() {
    const [n, setN] = useState(0);
    useEffect(() => { if (n < 30) setN(n + 1); }, [n]);
    const until = typeof performance === "undefined" ? 0 : performance.now() + 10;
    while (typeof window !== "undefined" && performance.now() < until);
    return React.createElement("p", null, "Header");
  }
  export const tree = () => React.createElement(React.Fragment, null, React.createElement(Busy),
    React.createElement(BrowserGate, { checkAction: async () => { if (window.offline) throw new TypeError("Load failed"); return { owner: "a", backup: "key", expires: Date.now() + 3600000, member: true, offline: 86400000 }; } },
      React.createElement(AdultPage, { owner: "a" }, React.createElement("main", { id: "held" }, React.createElement("h1", null, "Held page"),
        React.createElement(SignedOutNotice, { everywhereLine: null })))));
`;
const bundle = async (contents: string, platform: "node" | "browser") => (await build({
  absWorkingDir: root, bundle: true, write: false, platform, format: platform === "node" ? "cjs" : "iife",
  define: { "process.env.NODE_ENV": '"production"' }, plugins: [nextReact],
  stdin: { resolveDir: root, loader: "tsx", contents },
})).outputFiles[0].text;

describe.skipIf(!existsSync(chrome))("the saved-choices check keeps the server-rendered page", () => {
  let browser: Browser;
  let html: string;
  let script: string;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: chrome });
    const server = await bundle(`${tree}
      import { renderToString } from "react-dom/server.node";
      module.exports = renderToString(tree());`, "node");
    const mod = { exports: "" };
    new Function("module", "exports", "require", server)(mod, mod.exports, createRequire(root + "package.json"));
    html = mod.exports;
    script = await bundle(`${tree}
      import { hydrateRoot } from "react-dom/client";
      window.recovered = [];
      window.server = document.getElementById("held");
      hydrateRoot(document.getElementById("root"), tree(),
        { onRecoverableError: (error) => window.recovered.push(String(error && error.message || error)) });`, "browser");
  }, 60_000);
  afterAll(async () => { await browser?.close(); });

  it("hydrates the held page in place once the check passes, without drawing it again", async () => {
    // Nothing is usable while the check runs.
    expect(html).toMatch(/<div style="display:contents" inert="" data-kw-checking="true">.*<div data-kw-adult="a"[^>]*><main id="held"><h1>Held page<\/h1><\/main>/);
    for (let i = 0; i < 5; i++) {
      const page = await browser.newPage();
      // A real origin, so the check can use storage as on the site. Nothing leaves the browser.
      await page.route("**/*", (route) => route.request().url().startsWith("http://127.0.0.1:9/library")
        ? route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en-GB"><body><div id="root">${html}</div><script>${script}</script></body></html>` })
        : route.fulfill({ status: 404 }));
      await page.goto("http://127.0.0.1:9/library");
      await page.waitForFunction(() => !document.querySelector("[inert]"));
      await page.waitForTimeout(300);
      const result = await page.evaluate(() => ({
        kept: (window as unknown as { server: Element }).server.isConnected,
        recovered: (window as unknown as { recovered: string[] }).recovered,
        text: document.getElementById("held")?.textContent,
      }));
      await page.close();
      expect(result).toEqual({ kept: true, recovered: [], text: "Held page" });
    }
  }, 60_000);

  it("keeps what the server made for an adult out of sight while only the app's offline leave has opened the page (roll-80 Q07 J01-2)", async () => {
    const context = await browser.newContext({ userAgent: "Mozilla/5.0 KeepWiseApp/1.0" });
    await context.addInitScript(() => Object.assign(window, { Capacitor: { Plugins: { StoreRules: { householdUnlocked: async () => ({ unlocked: true }) } } } }));
    const css = readFileSync(root + "app/globals.css", "utf8").split("\n").filter((line) => line.includes("data-kw-adult")).join("\n");
    await context.route("**/*", (route) => route.fulfill({ contentType: "text/html",
      body: `<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div id="root">${html}</div><script>${script}</script></body></html>` }));
    const page = await context.newPage();
    const open = () => page.waitForFunction(() => !document.querySelector("[inert]"));
    await page.goto("http://127.0.0.1:9/library");
    await open();
    await expect.poll(() => page.locator("#held").isVisible()).toBe(true);
    // The next page arrives just before the connection goes, so nobody has said whose sign-in this is.
    await page.addInitScript(() => { Object.assign(window, { offline: true }); });
    await page.reload();
    await open();
    await page.waitForTimeout(500);
    expect(await page.locator("#held").isVisible()).toBe(false);
    await page.evaluate(() => { Object.assign(window, { offline: false }); window.dispatchEvent(new Event("online")); });
    await expect.poll(() => page.locator("#held").isVisible(), { timeout: 10_000 }).toBe(true);
    await context.close();
  }, 60_000);

  // Part of a slow page can be on screen before React reaches it, after the check has passed for a page that named
  // nobody. It stays hidden until the server has been asked whose sign-in this is (Astra roll-44 Q03 J01-5).
  it("keeps private content that hydrates late out of sight until the server is asked again", async () => {
    const late = `
      import React, { lazy, Suspense } from "react";
      import { BrowserGate } from "./components/household/BrowserBoundary";
      import { AdultPage } from "./components/household/AdultPage";
      const Late = lazy(() => new Promise((resolve) => {
        const done = () => resolve({ default: () => React.createElement(AdultPage, { owner: "a" }, React.createElement("p", { id: "private" }, "Private")) });
        if (typeof window === "undefined") done(); else window.arrive = done;
      }));
      const checkAction = async () => (await fetch("/check")).json();
      export const tree = () => React.createElement(BrowserGate, { checkAction }, React.createElement("main", { id: "held" },
        React.createElement(Suspense, { fallback: null }, React.createElement(Late))));
    `;
    const server = await bundle(`${late}
      import { renderToPipeableStream } from "react-dom/server.node";
      import { PassThrough } from "node:stream";
      module.exports = new Promise((resolve) => {
        let html = "";
        const out = new PassThrough().on("data", (part) => { html += part; }).on("end", () => resolve(html));
        const { pipe } = renderToPipeableStream(tree(), { onAllReady() { pipe(out); } });
      });`, "node");
    const mod = { exports: Promise.resolve("") };
    new Function("module", "exports", "require", server)(mod, mod.exports, createRequire(root + "package.json"));
    const client = await bundle(`${late}
      import { hydrateRoot } from "react-dom/client";
      hydrateRoot(document.getElementById("root"), tree());`, "browser");
    const css = readFileSync(root + "app/globals.css", "utf8").split("\n").filter((line) => line.includes("data-kw-adult")).join("\n");
    const page = await browser.newPage();
    let asked = 0;
    let answer = () => {};
    const body = `<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div id="root">${await mod.exports}</div><script>${client}</script></body></html>`;
    // The part that comes late is not there when the gate reads whose page this is.
    const slow = body.replace("<div data-kw-adult=", "<div data-late=").replace("<script>", "<script>const late = document.querySelector('[data-late]'); setTimeout(() => { late.dataset.kwAdult = 'a'; delete late.dataset.late; }, 400);");
    expect(slow).toContain("data-late=");
    await page.route("**/*", async (route) => {
      if (route.request().url().endsWith("/check")) {
        if (++asked > 1) await new Promise<void>((resolve) => { answer = resolve; });
        return route.fulfill({ json: { owner: "a", backup: "key", expires: Date.now() + 3_600_000 } });
      }
      return route.fulfill({ contentType: "text/html", body: slow });
    });
    await page.goto("http://127.0.0.1:9/library");
    await page.waitForFunction(() => "arrive" in window && !document.querySelector("[inert]"));
    const seen = () => page.locator("#private").isVisible();
    // React may also drop what it hasn't reached and draw it later. Neither way may it show before the answer.
    for (let i = 0; i < 10; i++) { expect(await seen()).toBe(false); await page.waitForTimeout(100); }
    await page.evaluate(() => (window as unknown as { arrive: () => void }).arrive());
    await expect.poll(() => asked).toBe(2);
    expect(await seen()).toBe(false);
    answer();
    await expect.poll(seen).toBe(true);
    await page.close();
  }, 60_000);
});
