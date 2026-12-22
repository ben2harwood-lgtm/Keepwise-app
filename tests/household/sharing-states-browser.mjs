// Runs the household page and the switched-off Sharing page in a real browser, one sharing state at a time, and
// checks what each screen says (/mnt/project-files/dashboard/wording/household-sharing-states.md). Fictional data;
// the origin is intercepted and /api/sync answers as each state needs. Run: node tests/household/sharing-states-browser.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const origin = "https://fictional-household.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "states", external: ["/images/*"],
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  plugins: [{ name: "nav", setup(builder) {
    builder.onResolve({ filter: /^next\/(navigation|link)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
    builder.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ resolveDir: root, contents: a.path === "next/link"
      ? `import React from "react"; export default function Link({ href, children, ...rest }) { return React.createElement("a", { href, ...rest }, children); }`
      : `export const useRouter = () => ({ push: () => {}, replace: () => {} }); export const usePathname = () => location.pathname;` }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { SharingApp, SharingOff } from "./components/sync/SharingApp";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    // A small fictional plan: you, a partner and one child.
    window.seedPlan = () => {
      const day = new Date().toLocaleDateString("en-CA");
      const you = { id: "p1", role: "you", devices: ["iphone"], apps: [], ai: [], account: "apple", recovery: "self", checksWith: "p2" };
      const partner = { id: "p2", role: "adult", relation: "partner", devices: [], apps: [], ai: [], account: "unsure", recovery: "unsure", checksWith: "p1" };
      const child = { id: "p3", role: "child", ageBand: "11-12", bandOn: day, devices: ["iphone"], apps: [], ai: [], account: "apple", recovery: "p1", checksWith: "p1" };
      localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": { version: 1, madeOn: day, people: [you, partner, child], shared: [], checkIns: [] }, "household-marks": { version: 1, marks: {} } }));
    };
    // What a test puts in this browser before the screen opens: a plan, a sharing record, a "starting" note, or a
    // sharing database at a newer version, so it can't be opened.
    window.seed = async ({ plan, record, starting, unreadable }) => {
      localStorage.setItem("keepwise:member-owner:v1", "a"); // the signed-in adult already owns this browser's choices
      if (plan) window.seedPlan();
      if (starting) localStorage.setItem("keepwise:sync-here:v1", JSON.stringify({ state: "starting", at: Date.now() }));
      if (!record && !unreadable) return;
      await new Promise((resolve, reject) => {
        const open = indexedDB.open("keepwise-sync", unreadable ? 99 : 1);
        open.onupgradeneeded = () => { open.result.createObjectStore("device"); };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          if (!record) { open.result.close(); return resolve(); }
          const tx = open.result.transaction("device", "readwrite");
          tx.objectStore("device").put(record, "me");
          tx.oncomplete = () => { open.result.close(); resolve(); }; tx.onerror = () => reject(tx.error);
        };
      });
    };
    window.show = (what, props) => {
      const root = createRoot(document.querySelector("main"));
      root.render(what === "household"
        ? React.createElement(BrowserGate, { checkAction: window.testSession }, React.createElement(HouseholdApp, { baseSchema, ...props }))
        : what === "sharing-live" ? React.createElement(SharingApp, { baseSchema, canStart: true, signedIn: true, ...props })
        : React.createElement(SharingOff, { baseSchema, ...props }));
    };
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const html = `<!doctype html><html lang="en-GB"><title>States</title><body><main></main><script>${script}</script>`;

const record = (extra = {}) => ({ household: "h1", device: "d1", privateKey: null, publicKey: "pk", epoch: 1, version: 2,
  base: null, key: null, fp: "fp", viewer: null, viewerChosen: true, details: 1, ...extra });
const anyKey = { kty: "fictional" };

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
let failures = 0;
async function state(name, { what = "household", props = {}, seed, api = () => ({ status: 500, body: "{}" }), steps }) {
  const context = await browser.newContext();
  const calls = [];
  await context.exposeFunction("nodeSession", () => ({ owner: "a", backup: btoa("a".repeat(32)), expires: Date.now() + 3600000 }));
  await context.addInitScript(() => { window.testSession = async () => { const s = await window.nodeSession(); return { ...s, expires: Date.now() + 3600000 }; }; });
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: html });
    if (request.url().endsWith("/api/sync")) {
      const body = JSON.parse(request.postData() ?? "{}"); calls.push(body.action);
      const answer = api(body);
      return route.fulfill({ status: answer.status, contentType: "application/json", body: answer.body });
    }
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(`${origin}/library/household`);
    await page.evaluate((what) => window.seed(what), seed ?? {});
    await page.evaluate(([w, p]) => window.show(w, p), [what, props]);
    const text = async () => (await page.locator("main").innerText()).replace(/\s+/g, " ");
    await steps(page, text, calls);
    assert.deepEqual(errors, []);
    console.log(`ok   ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 6).join("\n     ")}\n     errors: ${errors.join(" | ").slice(0, 400)}\n     screen: ${(await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 600)}`);
  } finally { await context.close(); }
}
const keyed = (extra = {}, plan = true) => ({ plan, record: record({ key: anyKey, base: { map: null }, ...extra }) });
const wait = (page, words) => page.getByText(words, { exact: false }).first().waitFor({ timeout: 5000 });

try {
  // H3: can't tell, in every site state (the sharing database can't be opened).
  for (const [site, props] of [["live", { site: "live" }], ["paused", { site: "paused" }], ["off", { site: "off" }]]) {
    await state(`H3 can't tell, ${site}: household page`, {
      props,
      seed: { plan: true, unreadable: true },
      steps: async (page, text) => {
        await wait(page, "We couldn’t open this browser’s sharing details");
        assert.ok(!(await text()).includes("Kept in this browser only"));
      },
    });
  }
  for (const [site, props] of [["paused", { site: "paused" }], ["off", { site: "off" }]]) {
    await state(`H3 can't tell, ${site}: Sharing page`, {
      what: "sharing", props,
      seed: { unreadable: true },
      steps: async (page) => { await wait(page, "We couldn’t check whether this browser still shares"); await wait(page, "Stop sharing on this browser"); },
    });
  }

  await state("H3 can't tell, live: Sharing page", {
    what: "sharing-live", seed: { unreadable: true },
    steps: async (page, text) => {
      // Live: the stop panel stays (this browser may share), and the failed check claims nothing about what was sent.
      await wait(page, "We couldn’t reach sharing just now, so we can’t confirm whether anything changed.");
      await wait(page, "Stop sharing on this browser");
      assert.ok(!(await text()).includes("Nothing was sent"));
    },
  });

  // H4: the cleared screen while sharing is live, and while it isn't.
  await state("H4 cleared here, live", {
    props: { site: "live" }, seed: keyed({ cleared: true }, false),
    steps: async (page, text) => {
      await wait(page, "The plan was cleared in this browser");
      assert.ok((await text()).includes("This browser still shares the household plan, so nothing is sent or brought back until you choose."));
    },
  });
  for (const [site, props] of [["paused", { site: "paused" }], ["off", { site: "off" }]]) {
    await state(`H9 cleared here, ${site}`, {
      props, seed: keyed({ cleared: true }, false),
      steps: async (page, text) => {
        await wait(page, "Sharing isn’t on right now, but this browser still holds sharing keys.");
        assert.ok(!(await text()).includes("still shares the household plan"));
      },
    });
  }

  // H8: waiting for the plan while sharing isn't live.
  await state("H8 waiting, not live", {
    props: { site: "paused" }, seed: { plan: true, record: record({ key: null }) },
    steps: async (page) => { await wait(page, "Sharing isn’t on right now, so the household plan can’t arrive here."); },
  });

  // Choose who you are, live and not live.
  for (const [site, props] of [["live", { site: "live" }], ["paused", { site: "paused" }]]) {
    await state(`H12 choose who you are, ${site}`, {
      props, seed: keyed({ viewerChosen: false }),
      steps: async (page) => { await wait(page, "Which one is you on the map?"); },
    });
  }

  // Starting in another window, live and not live.
  await state("H13 starting in another window, live", {
    props: { site: "live" }, seed: { plan: true, starting: true },
    steps: async (page) => { await wait(page, "This browser is starting to share the household plan with the other adults."); },
  });
  await state("H13 starting in another window, not live", {
    props: { site: "paused" }, seed: { plan: true, starting: true },
    steps: async (page) => { await wait(page, "but sharing isn’t on right now, so it can’t finish."); },
  });

  // H11 / H9b: clearing the map while holding keys, the leave request failing: paused offers a retry without other
  // adults (they can't remove browsers then); off says the list can't change and offers no retry.
  await state("H11 leave fails while paused, then the retry fails", {
    props: { site: "paused" }, seed: keyed(),
    api: () => ({ status: 503, body: "{}" }),
    steps: async (page, text, calls) => {
      await page.getByRole("button", { name: "Clear the map from this browser" }).click();
      await page.getByRole("button", { name: "Stop sharing here and clear the map" }).click();
      await wait(page, "We couldn’t confirm that this browser is off the household list");
      await page.getByRole("button", { name: "Try again to take this browser off the list" }).click();
      await wait(page, "Still couldn’t reach the household list.");
      const now = await text();
      assert.ok(!now.includes("ask another adult to remove this browser"), "no other-adult route while paused");
      assert.ok(calls.filter((c) => c === "leave").length >= 2);
    },
  });
  await state("H9b leave while switched off", {
    props: { site: "off" }, seed: keyed(),
    api: () => ({ status: 404, body: "Not found" }),
    steps: async (page) => {
      await page.getByRole("button", { name: "Clear the map from this browser" }).click();
      await page.getByRole("button", { name: "Stop sharing here and clear the map" }).click();
      await wait(page, "Sharing is switched off, so this browser can’t be taken off the household list now.");
      assert.equal(await page.getByRole("button", { name: "Try again to take this browser off the list" }).count(), 0);
    },
  });

  // Sharing page switched off: "Leave on all my browsers" says the other browsers may still hold keys.
  await state("H9c Sharing page off, leave on all my browsers", {
    what: "sharing", props: { site: "off" }, seed: keyed(),
    api: () => ({ status: 404, body: "Not found" }),
    steps: async (page) => {
      await wait(page, "Sharing is switched off, so the household list can’t change now");
      await page.getByRole("button", { name: "Leave on all my browsers" }).click();
      await wait(page, "Your other browsers may still hold sharing keys: stop sharing on each of them.");
      assert.equal(await page.getByRole("button", { name: /Try again to take/ }).count(), 0);
    },
  });
} finally { await browser.close(); }
if (failures) { console.log(`${failures} state(s) failed`); process.exit(1); }
console.log("All sharing states passed.");
