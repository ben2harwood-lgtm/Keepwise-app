import { existsSync } from "node:fs";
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
    React.createElement(BrowserGate, { checkAction: async () => ({ owner: "a", backup: "key", expires: Date.now() + 3600000 }) },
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
});
