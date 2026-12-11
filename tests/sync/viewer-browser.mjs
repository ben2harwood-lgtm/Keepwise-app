// Browser check (Astra, PR 76 round 5) of two things a unit test can't show: a household map open in one window
// learns at once when another window of the same browser joins a shared household, and a browser that joined is
// asked which person it is before the map is shown (so the adult who made the map never reads as "You").
// Real Chromium: two windows of one browser profile, real IndexedDB and BroadcastChannel. Fictional data only;
// the sync server is a stub on an intercepted origin, and nothing leaves the browser.
// Run: node tests/sync/viewer-browser.mjs (needs playwright-core or playwright and a Chromium;
// set PLAYWRIGHT_CHROMIUM_EXECUTABLE if it isn't found).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const origin = "https://fictional-household.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "household",
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { joinHousehold } from "./lib/sync/client";
    window.__join = () => joinHousehold("fictional-invite-token");
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    if (!location.hash.includes("blank")) createRoot(document.querySelector("main")).render(React.createElement(HouseholdApp, { baseSchema, syncOn: true }));
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
const html = `<!doctype html><html lang="en-GB"><title>Household</title><style>${css}</style><body><main></main><script>${script}</script>`;

const you = { id: "p1", role: "you", devices: ["iphone"], apps: [], ai: [], account: "apple", recovery: "self", checksWith: "p2" };
const partner = { id: "p2", role: "adult", relation: "partner", devices: [], apps: [], ai: [], account: "unsure", recovery: "unsure", checksWith: "p1" };
const today = new Date().toLocaleDateString("en-CA");
const map = { version: 1, madeOn: today, people: [you, partner], shared: [], checkIns: [] };

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const outside = []; const calls = [];
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (url === `${origin}/` || url === `${origin}/#blank`) return route.fulfill({ contentType: "text/html", body: html });
    if (url === `${origin}/api/sync`) {
      const body = JSON.parse(route.request().postData() ?? "{}"); calls.push(body.action);
      if (body.action === "join") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ household: crypto.randomUUID(), device: crypto.randomUUID() }) });
      return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "sync_unavailable" }) });
    }
    outside.push(url); return route.abort();
  });
  const errors = [];
  const first = await context.newPage(); first.on("pageerror", (e) => errors.push(e.message));
  await first.goto(`${origin}/#blank`);
  await first.evaluate((m) => localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": m, "household-marks": { version: 1, marks: {} } })), map);
  await first.goto(`${origin}/`);
  // Window 1: the map, not shared, says so.
  await first.getByText("Kept in this browser only.").waitFor();

  // Window 2 of the same browser joins a household. Window 1 stays open and visible, with no focus or visibility change.
  const second = await context.newPage(); second.on("pageerror", (e) => errors.push(e.message));
  await second.goto(`${origin}/#blank`);
  await second.evaluate(() => window.__join());
  assert.deepEqual(calls, ["join"]);

  // Window 1 learns at once: it no longer promises local-only, and while the household's plan hasn't arrived it
  // shows nothing to edit and nothing to choose from (a person on this older map may be someone else there).
  await first.getByRole("heading", { name: "Waiting for the household plan" }).waitFor({ timeout: 5000 });
  assert.equal(await first.getByText("Kept in this browser only.").count(), 0);
  assert.equal(await first.getByRole("button", { name: "Mark done" }).count(), 0);
  assert.equal(await first.getByLabel("I am").count(), 0);

  // The household lets it in, the numbers are checked and the first sync brings the plan (simulated in the record:
  // a key and a synced copy), announced as the real code does. Now it asks which person this adult is.
  await second.evaluate((m) => new Promise((resolve, reject) => {
    crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]).then((key) => {
      const open = indexedDB.open("keepwise-sync", 1);
      open.onsuccess = () => {
        const tx = open.result.transaction("device", "readwrite"); const store = tx.objectStore("device"); const get = store.get("me");
        get.onsuccess = () => store.put({ ...get.result, key, epoch: 1, version: 1, base: { map: m, marks: { version: 1, marks: {} } } }, "me");
        tx.oncomplete = () => { open.result.close(); const c = new BroadcastChannel("keepwise-sync-record"); c.postMessage("changed"); c.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }), map);
  await first.getByRole("heading", { name: "Which one is you on the map?" }).waitFor({ timeout: 5000 });
  assert.equal(await first.getByRole("button", { name: "Mark done" }).count(), 0, "no map to edit until a person is chosen");
  assert.equal(await first.getByText("You", { exact: true }).count(), 0);

  // Choosing the partner shows the map, with the partner as "You" and the maker not.
  await first.getByLabel("I am").selectOption("p2");
  await first.getByRole("heading", { name: "Which one is you on the map?" }).waitFor({ state: "detached" });
  await first.getByText("Kept in this browser only.").waitFor({ state: "detached" });
  const record = await first.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("keepwise-sync", 1);
    open.onsuccess = () => { const get = open.result.transaction("device").objectStore("device").get("me");
      get.onsuccess = () => { resolve({ viewer: get.result.viewer, viewerChosen: get.result.viewerChosen }); open.result.close(); }; get.onerror = () => reject(get.error); };
  }));
  assert.deepEqual(record, { viewer: "p2", viewerChosen: true });

  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("viewer walk passed: another window's join is seen at once, and a joined browser chooses its person first");
} finally {
  await browser.close();
}
