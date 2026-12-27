// Browser walk of the household page's folded sections (22 Dec), with fictional households only. Intercepted origin;
// nothing leaves the browser. Run: node tests/household/folds-browser.mjs [screenshot-dir]
// Checks: page length in 390x844 phone screens, links to a section's #id open its fold, "Bring your plan" on an empty
// page opens the restore control, "Clear everything" shows its dialog while the copy fold is closed, and the carer
// brief prints on one A4 side with nothing else on screen. Needs playwright(-core), a Chromium and python3 with pypdf.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const origin = "https://fictional-household.test";
const SCREEN = 844;

async function bundle(groups) {
  const { outputFiles } = await build({
    absWorkingDir: root, bundle: true, write: false, outdir: "out", external: ["/images/*", "/fonts/*"], logLevel: "error",
    loader: { ".module.css": "local-css" },
    define: { "process.env.NODE_ENV": '"production"', "process.env.KEEPWISE_RELEASE": '"r1"', "process.env.KEEPWISE_DASHBOARD_COPY": JSON.stringify(groups) },
    banner: { js: "var process = { env: {} };" },
    plugins: [{ name: "stubs", setup(b) {
      b.onResolve({ filter: /recheck\/actions$/ }, () => ({ path: "actions", namespace: "stub" }));
      b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "nav", namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ loader: "js", contents: a.path === "actions"
        ? "export async function setRecheckEmail() { return 'held'; }"
        : "export const useRouter = () => ({ push: h => location.assign(h), replace: h => location.assign(h), refresh() {} }); export const usePathname = () => location.pathname; export const useSearchParams = () => new URLSearchParams(location.search);" }));
    } }],
    stdin: { resolveDir: root, loader: "tsx", contents: `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { BrowserGate } from "./components/household/BrowserBoundary";
      import { HouseholdPageBody } from "./components/household/HouseholdPageBody";
      import { apps, pairings, steps } from "./lib/first-phone/facts";
      import { keysFor } from "./components/FirstPhoneWalkthrough";
      import { setAnswers } from "./lib/first-phone/browser";
      import { startMap, tagEveryone, splitHousehold, markDone, setHomes, type HouseholdMap } from "./lib/household/state";
import { allActions, buildPlan } from "./lib/household/plan";
const today = "2026-12-22";
function make(kind: string): HouseholdMap | null {
  if (kind === "new") return null;
  const d = kind === "one" ? { adults: [], children: ["11-12"], older: [] }
    : kind === "three" ? { adults: [], children: ["5-10", "11-12", "13-14"], older: [] }
    : kind === "max" ? { adults: ["partner"], children: ["5-10", "5-10", "11-12", "11-12", "13-14", "15-16"], older: [] }
    : kind === "homes" ? { adults: [], children: ["11-12", "13-14"], older: [] }
    : { adults: ["partner"], children: ["5-10", "11-12", "13-14"], older: [] };
  let map = startMap(d as any, "2026-12-01");
  map.people.forEach((p, i) => {
    if (p.role === "child") Object.assign(p, { devices: i % 2 ? ["iphone", "switch"] : ["android-phone", "android-tablet"], apps: ["roblox"], charge: "kitchen" });
    else Object.assign(p, { devices: ["iphone"], account: "apple" });
  });
  map.times = { school: "20:30", weekend: "21:30", ...(kind === "max" ? { holiday: "22:00", morning: "07:30" } : {}) } as any;
  if (kind === "max") (map as any).free = ["bedrooms", "table", "car", "homework", "family-time"];
  if (kind === "homes") for (const p of map.people) if (p.role === "child") map = setHomes(map, p.id, "two" as any);
  const n = kind === "five" ? 5 : kind === "three" ? 3 : 1;
  const plan = buildPlan(map, today, allActions(map));
  for (const a of plan.actions.filter(a => !a.answer).slice(0, n)) map = markDone(map, a.key, a.v, "2026-12-15");
  return map;
}
const seedMap = (kind: string) => {
  const map = make(kind);
  if (!map) { localStorage.removeItem("member:slices:v2"); return 0; }
  const [stored, marks] = splitHousehold(map);
  localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": tagEveryone(stored), "household-marks": marks }));
  const plan = buildPlan(map, today, allActions(map));
  return [plan.done, plan.total];
};

      window.seedHousehold = (kind) => { const r = seedMap(kind); if (kind !== "new") setAnswers({ ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: [] }, true); return r; };
      const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: keysFor({ steps: Object.values(steps).flat() }) };
      createRoot(document.querySelector("#body")).render(<BrowserGate checkAction={window.testSession}>
        <HouseholdPageBody app={{ baseSchema, corrections: false, childCard: true }}
          recheck={{ changed: [], email: null }} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />
      </BrowserGate>);
    ` },
  });
  const css = ["tokens", "brand", "globals"].map((n) => readFileSync(`${root}/app/${n}.css`, "utf8")).join("\n")
    + outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
  // Stand-ins for the member frame, at the real page's measured heights (header 150px, title and tabs 272px, footer 387px).
  return `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your household</title>
<style>${css}</style><body><header style="height:150px">Adult navigation</header><main class="section"><div class="container narrow">
<div style="height:272px"><h1 class="page-title">Your household</h1></div><div id="body"></div></div></main>
<footer style="height:387px">Footer</footer><script>${outputFiles.find((f) => f.path.endsWith(".js")).text}</script></body></html>`;
}

// The folded page as it will be once Ben approves it (group household-page, closed in this build; the closed page is
// walked by browser.mjs and dashboard-browser.mjs).
const FIRST = "dashboard,times,child,household-page";
const ALL = "dashboard,times,child,provider,directory,w3-birthday,w3-school,w3-carer,carer-safety,w3-two-homes,two-homes-safety,w3-due,w3-lesson,w3-look-closer,notice,sharing-details,household-page";
const pages = { [FIRST]: await bundle(FIRST), [ALL]: await bundle(ALL) };
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});

async function open(groups, kind, { hash = "", ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: SCREEN }, timezoneId: "Europe/London", deviceScaleFactor: shots ? 2 : 1, ...options });
  await context.exposeFunction("testSession", () => ({ owner: "a", backup: Buffer.from("a".repeat(32)).toString("base64"), expires: Date.parse("2027-01-15") }));
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + "/library")) return route.fulfill({ contentType: "text/html", body: pages[groups] });
    const file = join(root, "public", new URL(url).pathname);
    return url.startsWith(origin + "/images/") && existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install({ time: new Date("2026-12-22T10:00:00Z") });
  await page.goto(origin + "/library/household");
  await page.waitForFunction(() => typeof window.seedHousehold === "function" && localStorage.getItem("keepwise:member-owner:v1"));
  const done = await page.evaluate((k) => window.seedHousehold(k), kind);
  await page.goto(origin + "/library/household?seeded" + hash);
  await page.waitForSelector(kind === "new" ? "text=Bring your plan" : "#household-summary");
  await page.waitForTimeout(400);
  return { context, page, errors, done };
}
const isOpen = (page, id) => page.evaluate((id) => document.getElementById(id).open, id);
const pdfPages = (pdf) => Number(execFileSync("python3", ["-c", "import io,sys,pypdf;print(len(pypdf.PdfReader(io.BytesIO(sys.stdin.buffer.read())).pages))"], { input: pdf }).toString());

try {
  // Length, in phone screens, for each fictional household.
  for (const [label, groups] of [["first release", FIRST], ["everything open", ALL]]) {
    const lengths = {};
    for (const kind of ["new", "one", "three", "homes", "five"]) {
      const { context, page, errors, done } = await open(groups, kind);
      lengths[kind] = `${(await page.evaluate(() => document.documentElement.scrollHeight) / SCREEN).toFixed(1)}${Array.isArray(done) ? ` (${done[0]} of ${done[1]} done)` : ""}`;
      if (shots) await page.screenshot({ path: `${shots}/${label.replace(" ", "-")}-${kind}-390.png`, fullPage: true });
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log(`Phone screens, ${label}:`, JSON.stringify(lengths));
  }

  // A link to a section's id, or to an id inside it, opens its fold and scrolls to it.
  for (const [hash, fold] of [["#routines", "routines-fold"], ["#unlocks", "accounts"], ["#household-record", "household-record"],
    ["#yearly-recheck", "yearly-recheck-fold"], ["#first-phone-steps", "first-phone-steps"], ["#keep-a-copy", "keep-a-copy"], ["#clear-everything", "clear-everything"]]) {
    const { context, page } = await open(ALL, "five", { hash });
    await page.waitForFunction((id) => document.getElementById(id)?.open, fold);
    assert.ok(await page.evaluate((id) => { const top = document.getElementById(id).getBoundingClientRect().top; return top > -5 && top < innerHeight; }, fold), hash);
    await context.close();
  }
  {
    const { context, page } = await open(ALL, "five");
    for (const id of ["routines-fold", "accounts", "household-record", "keep-a-copy", "clear-everything"]) assert.equal(await isOpen(page, id), false, id);
    await page.evaluate(() => { location.hash = "#keep-a-copy"; });
    await page.waitForFunction(() => document.getElementById("keep-a-copy").open);
    // Clear everything from its own fold, with the copy fold closed: the confirmation still shows, and Cancel changes nothing.
    await page.evaluate(() => { document.getElementById("keep-a-copy").open = false; });
    await page.locator("#clear-everything > summary").click();
    await page.getByRole("button", { name: "Clear everything saved in this browser" }).click();
    assert.ok(await page.getByRole("dialog").isVisible());
    const before = await page.evaluate(() => JSON.stringify(localStorage));
    await page.getByRole("button", { name: "Cancel" }).click();
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), before);
    // Keyboard: Enter on a fold's summary opens it.
    await page.locator("#routines-fold > summary").focus();
    await page.keyboard.press("Enter");
    assert.ok(await isOpen(page, "routines-fold"));
    await context.close();
  }

  // An empty page offers the restore control near the top.
  for (const [width, colorScheme] of [[390, "light"], [1280, "dark"]]) {
    const { context, page } = await open(FIRST, "new", { viewport: { width, height: width > 400 ? 900 : SCREEN }, colorScheme });
    const link = page.getByRole("link", { name: "Bring your plan" });
    assert.ok(await link.evaluate((n) => n.getBoundingClientRect().top) < (width > 400 ? 900 : SCREEN));
    await link.click();
    await page.waitForFunction(() => document.getElementById("keep-a-copy").open);
    assert.ok(await page.getByRole("button", { name: "Restore your saved plan" }).isVisible());
    if (shots) await page.screenshot({ path: `${shots}/empty-bring-your-plan-${width}-${colorScheme}.png` });
    await context.close();
  }

  // The carer brief and the shared rules stand alone on screen, and print on one A4 side.
  for (const kind of ["one", "three", "homes", "five"]) {
    const { context, page } = await open(ALL, kind);
    await page.getByRole("button", { name: "Open the carer brief" }).click();
    await page.waitForSelector("[data-carer-brief]");
    assert.equal(await page.getByText("Everything else saved in this browser").isVisible(), false);
    assert.equal(await page.locator("#yearly-recheck-fold").isVisible(), false);
    assert.equal(pdfPages(await page.pdf({ format: "A4" })), 1, kind);
    // Astra B46, B47: the adult chooses who goes on the sheet. With every adult and child ticked it still fits one side.
    for (const box of await page.locator("[data-carer-picks] input[type=checkbox]").all()) if (!(await box.isChecked())) await box.check();
    assert.equal(pdfPages(await page.pdf({ format: "A4" })), 1, `${kind}, everyone ticked`);
    if (kind === "homes") {
      await page.getByRole("button", { name: "Back to the map" }).click();
      await page.getByRole("button", { name: "Open the rules to discuss" }).click();
      assert.equal(pdfPages(await page.pdf({ format: "A4" })), 1, "shared rules");
      await page.getByRole("button", { name: "Back to the map" }).click();
      assert.ok(await page.getByText("Everything else saved in this browser").isVisible());
    }
    await context.close();
  }
  console.log("Household folds, deep links, restore link, clear dialog and one-page carer brief passed");
} finally { await browser.close(); }
