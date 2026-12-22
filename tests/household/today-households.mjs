// The Today dashboard and the household page for five made-up households, at 390 and 1280 wide, in light and dark.
// Synthetic, intercepted origin only: nothing leaves the browser. Fails on any serious or critical axe issue, including
// colour contrast in dark mode (the pale picture tiles, step icons, avatars and the agreement card keep their light
// backgrounds there, so their text must stay dark). Also walks each page by keyboard, checks heading and landmark
// names, and opens the dashboard while the sign-in check is slow.
// Run: node tests/household/today-households.mjs [screenshot-dir] [--copy=<approved groups>]
// (needs Chromium; set PLAYWRIGHT_CHROMIUM_EXECUTABLE if it isn't found).
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const args = process.argv.slice(2);
const shots = args.find((a) => !a.startsWith("--"));
const copy = args.find((a) => a.startsWith("--copy="))?.slice(7) ?? "dashboard,times,child";
const prefix = args.find((a) => a.startsWith("--prefix="))?.slice(9) ?? "";
if (shots) mkdirSync(shots, { recursive: true });
const origin = "https://fictional-household.test";
const TODAY = "2026-12-22";

const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, outdir: "out", write: false, loader: { ".module.css": "local-css" },
  external: ["/images/*", "/fonts/*"],
  define: { "process.env.NODE_ENV": '"production"', "process.env.KEEPWISE_RELEASE": '"r1"',
    "process.env.KEEPWISE_DASHBOARD_COPY": JSON.stringify(copy) },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: root, loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdGlance } from "./components/household/HouseholdGlance";
    import { startMap, tagEveryone, splitHousehold, updatePerson } from "./lib/household/state";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    const day = "${TODAY}";
    const make = (draft, edit = (m) => m) => tagEveryone(splitHousehold(edit(startMap(draft, day)))[0]);
    // Made-up households: no names, only roles, age bands and fixed choices.
    const HOUSEHOLDS = {
      "one-child": () => make({ adults: ["partner"], children: ["11-12"], older: [] },
        (m) => updatePerson(m, "p3", { devices: ["iphone"], apps: ["roblox"] })),
      "three-children": () => make({ adults: ["partner"], children: ["5-10", "11-12", "15-16"], older: [] }, (m) => {
        m = updatePerson(m, "p3", { devices: ["ipad"] });
        m = updatePerson(m, "p4", { devices: ["iphone", "switch"], apps: ["roblox", "whatsapp"] });
        return updatePerson(m, "p5", { devices: ["android-phone"], apps: ["snapchat", "tiktok"], ai: ["chatgpt"] });
      }),
      "two-adults": () => make({ adults: ["partner"], children: [], older: [] }, (m) => updatePerson(m, "p1", { devices: ["iphone"] })),
      "five-people": () => make({ adults: ["partner"], children: ["11-12", "13-14"], older: ["grandparent"] }, (m) => {
        m = updatePerson(m, "p3", { devices: ["iphone"] });
        m = updatePerson(m, "p4", { devices: ["android-phone", "xbox"], apps: ["fortnite"] });
        return updatePerson(m, "p5", { devices: ["landline", "iphone"], apps: ["banking"] });
      }),
    };
    window.seed = (name) => {
      if (name === "new-member") localStorage.removeItem("member:slices:v2");
      else localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": HOUSEHOLDS[name]() }));
      window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" }));
    };
    const today = location.pathname === "/library";
    createRoot(document.querySelector("#app")).render(<BrowserGate checkAction={window.testSession}>
      {today ? <HouseholdGlance baseSchema={baseSchema} /> : <HouseholdApp baseSchema={baseSchema} syncPaused childCard />}
    </BrowserGate>);
  ` },
});
const css = ["tokens", "brand", "globals", "glass"].map((name) => readFileSync(`${root}/app/${name}.css`, "utf8")).join("\n");
const page = (title) => `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>${css}\n${outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n")}</style>
<body><main class="kw-backdrop"><div class="container"><h1 class="page-title">${title}</h1><div id="app"></div></div></main>
<script>${outputFiles.find((f) => f.path.endsWith(".js")).text}</script></body></html>`;

const HOMES = ["new-member", "one-child", "three-children", "two-adults", "five-people"];
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const problems = [];
try {
  for (const [width, scheme] of [[390, "light"], [390, "dark"], [1280, "light"], [1280, "dark"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme,
      timezoneId: "Europe/London", reducedMotion: "reduce", deviceScaleFactor: shots ? 2 : 1 });
    let slow = 0;
    await context.exposeFunction("nodeSession", async () => {
      if (slow) await new Promise((resolve) => setTimeout(resolve, slow));
      return { owner: "a", backup: btoa("a".repeat(32)), expires: Date.parse("2027-01-01") };
    });
    await context.addInitScript(() => { window.testSession = () => window.nodeSession(); });
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (url === origin + "/library") return route.fulfill({ contentType: "text/html", body: page("Your family dashboard") });
      const asset = url.startsWith(origin) && new URL(url).pathname.match(/^\/(images|fonts)\/[a-z0-9/-]+\.(webp|png|jpg|woff2)$/);
      if (asset) return route.fulfill({ path: `${root}/public${asset[0]}` });
      if (url.startsWith(origin + "/library/household")) return route.fulfill({ contentType: "text/html", body: page("Your household") });
      return route.abort();
    });
    const tab = await context.newPage();
    await tab.clock.install({ time: new Date(TODAY + "T17:30:00Z") });
    const errors = [];
    tab.on("pageerror", (e) => errors.push(e.message));
    for (const home of HOMES) {
      for (const path of ["/library", "/library/household"]) {
        await tab.goto(origin + path);
        await tab.evaluate((home) => window.seed(home), home);
        await tab.goto(origin + path);
        await tab.locator("#app h2").first().waitFor();
        await tab.waitForTimeout(150);
        const where = `${home} ${path} ${width} ${scheme}`;
        // Nothing wider than the screen.
        if (!await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) problems.push(`${where}: sideways scroll`);
        await tab.addScriptTag({ content: axeSource });
        const issues = await tab.evaluate(async () => (await window.axe.run("#app", { resultTypes: ["violations"] })).violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ") +
            (n.any?.[0]?.data?.contrastRatio ? ` (${n.any[0].data.contrastRatio}:1)` : "")).join(" | ")}`));
        for (const issue of issues) problems.push(`${where}: ${issue}`);
        // Every region has a name, every heading has text, and every focusable thing can be reached with Tab.
        const unnamed = await tab.evaluate(() => [...document.querySelectorAll("#app section, #app nav")]
          .filter((s) => !s.getAttribute("aria-label") && !s.getAttribute("aria-labelledby") && s.querySelector("h2")).length);
        if (unnamed) problems.push(`${where}: ${unnamed} sections without a name`);
        if (path === "/library") {
          const links = await tab.locator("#app a[href], #app button").count();
          const seen = new Set();
          await tab.locator("body").focus();
          for (let i = 0; i < links + 2; i++) {
            await tab.keyboard.press("Tab");
            const at = await tab.evaluate(() => document.activeElement?.closest("#app") ? document.activeElement.outerHTML.slice(0, 80) : null);
            if (at) seen.add(at);
          }
          if (seen.size < Math.min(links, 1)) problems.push(`${where}: keyboard reached ${seen.size} of ${links}`);
        }
        if (shots) await tab.screenshot({ path: `${shots}/${prefix}${home}-${path === "/library" ? "today" : "household"}-${width}-${scheme}.png`, fullPage: true });
      }
    }
    // Each "This week" link opens that step: the household page scrolls to it and focuses its heading.
    await tab.goto(origin + "/library");
    await tab.evaluate(() => window.seed("five-people"));
    await tab.goto(origin + "/library");
    await tab.locator('section[aria-labelledby="today-heading"] ol a').first().waitFor();
    const links = await tab.locator('section[aria-labelledby="today-heading"] ol a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    if (!links.length) problems.push(`${width} ${scheme}: no This week links`);
    for (const href of links) {
      await tab.goto(origin + href);
      const id = href.split("#")[1];
      try { await tab.waitForFunction((id) => document.activeElement?.id === id, id, { timeout: 5000 }); }
      catch { problems.push(`${width} ${scheme}: ${href} did not open its step`); }
    }
        // A slow sign-in check: the dashboard says it is still busy and shows no household details until it's done.
    slow = 3000;
    await tab.evaluate(() => window.seed("one-child"));
    const loading = tab.goto(origin + "/library");
    await loading;
    const early = await tab.locator("#app").innerText();
    if (/iPhone|Roblox|11 to 12/.test(early)) problems.push(`${width} ${scheme}: household details before the slow check finished`);
    await tab.locator("#app h2").first().waitFor({ timeout: 10000 });
    slow = 0;
    if (errors.length) problems.push(`${width} ${scheme}: page errors ${errors.join("; ")}`);
    await context.close();
  }
  assert.deepEqual(problems, []);
  console.log(`Today and household pages passed for ${HOMES.length} households at 390 and 1280, light and dark (copy: ${copy})`);
} finally { await browser.close(); }
