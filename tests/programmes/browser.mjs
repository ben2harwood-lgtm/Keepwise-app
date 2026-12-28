// Browser walk of household programmes with a fictional household map. Intercepted origin; nothing leaves the browser.
// Run: node tests/programmes/browser.mjs [screenshot-dir]
// (needs playwright-core or playwright and a Chromium; set PLAYWRIGHT_CHROMIUM_EXECUTABLE if it isn't found).
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const origin = "https://fictional-household.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "programmes",
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { ProgrammesApp } from "./components/programmes/ProgrammesApp";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    // ?sync=1 stands in for a site where household sharing is switched on.
    const syncOn = new URLSearchParams(location.search).has("sync");
    createRoot(document.querySelector("#app")).render(React.createElement(ProgrammesApp, { baseSchema, syncOn }));
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
const site = ["tokens", "brand", "globals"].map((f) => readFileSync(`${root}/app/${f}.css`, "utf8").replace(/@tailwind[^;]*;/g, "")).join("\n");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const html = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Programmes</title>
<style>${site}\n${css}</style><body><main class="section"><div class="container narrow"><h1 class="page-title">Programmes</h1><div id="app"></div></div></main><script>${script}</script>`;

const map = {
  version: 1, madeOn: "2026-11-01", shared: [], checkIns: [],
  people: [
    { id: "p1", role: "you", devices: ["iphone"], apps: [], ai: ["chatgpt"], account: "apple", recovery: "self", checksWith: "p2" },
    { id: "p2", role: "adult", relation: "partner", devices: ["android-phone"], apps: [], ai: [], account: "google", recovery: "p1", checksWith: "p1" },
    { id: "p3", role: "child", ageBand: "11-12", bandOn: "2026-11-01", devices: ["iphone", "switch"], apps: ["roblox"], ai: ["gemini"], account: "apple", recovery: "p1", checksWith: "p1" },
    { id: "p4", role: "older", relation: "grandparent", devices: ["landline"], apps: ["banking"], ai: [], account: "none", recovery: "unsure", checksWith: "p1" },
  ],
};

// Counts IndexedDB opens, so the walk can show a sync-off visit never opens one.
const countOpens = () => {
  window.__idbOpens = 0;
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (...args) { window.__idbOpens++; return open.apply(this, args); };
};

// With ?hold in the address, the page's opening of the sharing database waits until window.__release() is called,
// so the walk can look at the page while the viewer lookup is still pending.
const holdSharing = () => {
  if (!new URLSearchParams(location.search).has("hold")) return;
  let release; const released = new Promise((r) => { release = r; });
  window.__release = () => release();
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...rest) {
    const request = open.call(this, name, ...rest);
    if (name !== "keepwise-sync") return request;
    let handler = null;
    Object.defineProperty(request, "onsuccess", { configurable: true, get: () => handler, set: (fn) => { handler = fn; } });
    request.addEventListener("success", (event) => { released.then(() => handler && handler.call(request, event)); });
    return request;
  };
};

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  for (const [name, viewport, scheme] of [["phone", { width: 375, height: 800 }, "light"], ["desktop", { width: 1280, height: 900 }, "dark"]]) {
    const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: shots ? 2 : 1 });
    const outside = [];
    await context.route("**/*", (route) => route.request().url().startsWith(`${origin}/`)
      ? route.fulfill({ contentType: "text/html", body: html })
      : (outside.push(route.request().url()), route.abort()));
    await context.addInitScript(countOpens);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = async (label) => shots && page.screenshot({ path: `${shots}/${name}-${label}.png`, fullPage: true });
    const axe = async (label) => {
      await page.addScriptTag({ content: axeSource });
      const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] }))
        .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`));
      assert.deepEqual(found, [], `axe on ${label} at ${name}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `sideways scroll of ${overflow}px on ${label} at ${name}`);
    };

    // No map yet: points to the household map.
    await page.goto(`${origin}/`);
    await page.getByRole("heading", { name: "Start with your household map" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0, "a fresh browser stores nothing");
    assert.equal(await page.evaluate(() => window.__idbOpens), 0, "with sharing off, IndexedDB is never opened");
    await axe("no map");
    await shot("0-no-map");

    // With a map, from Child 1's card on the map.
    await page.evaluate((m) => localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": m })), map);
    // Anything but a person id in the address is ignored.
    await page.goto(`${origin}/#person=Sam%20Smith`);
    await page.reload(); // a fragment-only change keeps the same document
    await page.getByRole("heading", { name: "Start a programme", exact: true }).waitFor();
    assert.equal(await page.getByText("Sam").count(), 0);
    // The person id travels in the fragment only; a query string is ignored, since it would reach the server.
    await page.goto(`${origin}/?person=p3`);
    await page.getByRole("heading", { name: "Start a programme", exact: true }).waitFor();
    await page.goto(`${origin}/#person=p3`);
    await page.getByRole("heading", { name: "Start a programme for your child" }).waitFor();
    const consoleCard = page.getByRole("article", { name: "A new games console" });
    assert.equal(await consoleCard.getByLabel("Who is it for?").inputValue(), "p3");
    assert.equal(await consoleCard.getByLabel("Which console?").inputValue(), "switch");
    // The secondary-school programme offers only the child; relative-online only the adults.
    assert.deepEqual(await page.getByRole("article", { name: "Starting secondary school" }).getByLabel("Who is it for?").locator("option").allTextContents(), ["Your child"]);
    assert.deepEqual(await page.getByRole("article", { name: "A relative going online" }).getByLabel("Who is it for?").locator("option").allTextContents(), ["Choose someone", "Partner", "Grandparent"]);
    // A link for one person never quietly starts a programme for another.
    const otherCard = page.getByRole("article", { name: "A relative going online" });
    assert.equal(await otherCard.getByRole("button", { name: "Start this programme" }).isDisabled(), true);
    await otherCard.getByText("This programme doesn’t fit the person you selected.").waitFor();
    await axe("start");
    await shot("1-start");

    await consoleCard.getByRole("button", { name: "Start this programme" }).click();
    await page.getByText("Started. The first steps are below.").waitFor();
    const run = page.getByRole("region", { name: "Running now" }).getByRole("article", { name: "A new games console" });
    await run.getByText("Set up the right account for the Nintendo Switch").first().waitFor();
    await run.getByRole("button", { name: "Mark done: Set up the right account for the Nintendo Switch" }).first().click();
    await run.getByText("1 of 7 steps done.").waitFor();
    await page.getByRole("article", { name: "A trip away" }).getByRole("button", { name: "Start this programme" }).click();
    await page.waitForTimeout(500);
    // A step dated later can still be ticked, but the button says what that means.
    await run.getByText(/All \d+ steps/).click();
    await run.getByRole("button", { name: "Mark done: Check spending, friends and settings after a month" }).filter({ hasText: "I’ve already done this" }).waitFor();
    await axe("running");
    await shot("2-running");

    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")));
    assert.deepEqual(Object.keys(saved).sort(), ["household-map", "household-programmes"]);
    assert.deepEqual(saved["household-map"], map, "the household map is never changed");
    assert.equal(saved["household-programmes"].runs.length, 2);
    assert.deepEqual(Object.keys(saved["household-programmes"].runs[0].done), ["child-account"]);

    // Reload keeps it; undo and finish early work.
    await page.reload();
    const again = page.getByRole("region", { name: "Running now" }).getByRole("article", { name: "A new games console" });
    await again.getByText("1 of 7 steps done.").waitFor();
    await again.getByText("All 7 steps").click();
    await again.getByRole("button", { name: "Undo: Set up the right account for the Nintendo Switch" }).click();
    await again.getByText("0 of 7 steps done.").waitFor();
    await again.getByRole("button", { name: "Finish early" }).click();
    await again.getByRole("button", { name: "Yes, finish it now" }).click();
    await page.getByRole("region", { name: "Finished" }).getByText(/A new games console, Your child: 0 of 7 steps/).waitFor();
    await axe("finished");
    await shot("3-finished");

    assert.equal(await page.evaluate(() => window.__idbOpens), 0, "with sharing off, IndexedDB is never opened");
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`programmes walk passed at ${name} (${scheme})`);
  }

  // A shared plan, read on the partner's browser: the partner is "you" and the maker is "Partner".
  {
    const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
    await context.addInitScript(holdSharing);
    await context.route("**/*", (route) => route.request().url().startsWith(`${origin}/`)
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${origin}/`);
    await page.evaluate(async (m) => {
      localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": m }));
      await new Promise((resolve, reject) => {
        const request = indexedDB.open("keepwise-sync", 1);
        request.onupgradeneeded = () => { request.result.createObjectStore("device"); };
        request.onsuccess = () => {
          const tx = request.result.transaction("device", "readwrite");
          // A fictional record: only "key" (present) and "viewer" matter to the page.
          tx.objectStore("device").put({ household: "h", device: "d", publicKey: "", epoch: 1, version: 1, base: null, key: "present", viewer: "p2" }, "me");
          tx.oncomplete = () => { request.result.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      });
    }, map);
    // While the viewer lookup is held, nobody is labelled and nothing person-specific can be picked or started.
    await page.goto(`${origin}/?sync=1&hold=1#person=p2`);
    await page.locator("[aria-busy=true]").waitFor();
    await page.waitForTimeout(800);
    assert.equal(await page.locator("[aria-busy=true]").count(), 1, "still waiting on the viewer");
    assert.equal(await page.getByText(/\bYou\b|Partner|Your child|Grandparent/).count(), 0, "no person label while the viewer is unknown");
    assert.equal(await page.getByRole("combobox").count() + await page.getByRole("button").count() + await page.getByRole("link").count(), 0, "no controls while the viewer is unknown");
    assert.equal(await page.getByRole("heading", { name: /Start a programme/ }).count(), 0);
    await page.evaluate(() => window.__release());
    await page.getByRole("heading", { name: "Start a programme for you" }).waitFor();
    const relative = page.getByRole("article", { name: "A relative going online" });
    assert.deepEqual(await relative.getByLabel("Who is it for?").locator("option").allTextContents(), ["You", "Grandparent"]);
    const deviceOptions = await page.getByRole("article", { name: "A new phone, tablet or computer" }).getByLabel("Who is it for?").locator("option").allTextContents();
    assert.ok(deviceOptions.includes("Partner") && deviceOptions.includes("You"), `new-device options ${deviceOptions}`);
    await relative.getByRole("button", { name: "Start this programme" }).click();
    const run = page.getByRole("region", { name: "Running now" }).getByRole("article", { name: "A relative going online" });
    await run.getByText("Decide what you want to be able to do").first().waitFor();
    assert.equal(await run.getByText("You", { exact: true }).count(), 1, "the run is labelled You for the partner");
    assert.deepEqual(errors, []);
    await context.close();
    console.log("programmes walk passed on a shared plan (partner reading)");
  }
} finally {
  await browser.close();
}
