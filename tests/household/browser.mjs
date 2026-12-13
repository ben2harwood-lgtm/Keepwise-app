// Browser walk of the household map's first run and plan, with fictional choices only. Intercepted origin; nothing
// leaves the browser. Run: node tests/household/browser.mjs [screenshot-dir]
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
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "household",
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdWithSlices } from "./features/household-data/ui/household-with-slices";
    import { apps, pairings, steps } from "./lib/first-phone/facts";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    // As on /library/household: the map, then the download, restore and clear controls for the whole member record.
    createRoot(document.querySelector("main")).render(React.createElement(BrowserGate, { checkAction: window.testSession },
      React.createElement(HouseholdApp, { baseSchema, syncOn: true }),
      React.createElement(HouseholdWithSlices, { schema: baseSchema, facts: { apps, pairings, steps }, courses: [], tools: [] })));
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
const site = readFileSync(`${root}/app/tokens.css`, "utf8") + readFileSync(`${root}/app/brand.css`, "utf8") + readFileSync(`${root}/app/globals.css`, "utf8");
const html = `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Household</title>
<style>${site}\n${css}</style><body><main class="section"><div class="container narrow"><h1 class="page-title">Your household</h1></div></main><script>${script}</script>`;

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  for (const [name, viewport, scheme] of [["phone", { width: 375, height: 800 }, "light"], ["desktop", { width: 1280, height: 900 }, "dark"]]) {
    const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: shots ? 2 : 1 });
    const outside = [];
    let adult = "a";
    const session = () => adult && ({ owner: adult, backup: btoa(adult.repeat(32)), expires: Date.now() + 3600000 });
    await context.exposeFunction("testSession", session);
    await context.route("**/*", (route) => [`${origin}/`, `${origin}/sign-in?signed_out=1`].includes(route.request().url())
      ? route.fulfill({ contentType: "text/html", body: html })
      : (outside.push(route.request().url()), route.abort()));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${origin}/`);
    const shot = async (label) => shots && page.screenshot({ path: `${shots}/${name}-${label}.png`, fullPage: true });

    // Question 1: who is at home.
    await page.getByRole("heading", { name: "Who’s in your household?" }).waitFor();
    await page.getByRole("button", { name: "Add an adult" }).click();
    await page.getByRole("button", { name: "Add a child" }).click();
    await page.getByRole("button", { name: "Add a child" }).click();
    await page.getByLabel("Child 1").selectOption("11-12");
    await page.getByRole("button", { name: "Add an older relative" }).click();
    await page.getByLabel("Older relative 1").selectOption("grandparent");
    await shot("1-who");
    await page.getByRole("button", { name: "Next: what they use" }).click();

    // Question 2: devices and apps for each person.
    const person = (label) => page.getByRole("group", { name: label });
    await person("Child 1, age 11 to 12").getByRole("group", { name: "Devices" }).getByRole("button", { name: "iPhone" }).click();
    await person("Child 1, age 11 to 12").getByRole("group", { name: "Apps and games" }).getByRole("button", { name: "Roblox" }).click();
    await person("Child 2, age 10 or under").getByRole("group", { name: "Devices" }).getByRole("button", { name: "iPad" }).click();
    await person("Grandparent").getByRole("group", { name: "Devices" }).getByRole("button", { name: "Landline" }).click();
    await person("Grandparent").getByRole("group", { name: "Apps and games" }).getByRole("button", { name: "Banking app" }).click();
    await person("You").getByRole("group", { name: "Devices" }).getByRole("button", { name: "iPhone" }).click();
    assert.equal(await person("Grandparent").getByRole("button", { name: "Landline" }).getAttribute("aria-pressed"), "true");
    await shot("2-use");
    // Answers follow the person: add a third child with Fortnite, go back, remove them, and nobody inherits Fortnite.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Add a child" }).click();
    await page.getByRole("button", { name: "Next: what they use" }).click();
    await person("Child 3, age 10 or under").getByRole("button", { name: "Fortnite" }).click();
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Remove" }).nth(1).click(); // Child 1 (the adult is the first Remove)
    await page.getByRole("button", { name: "Next: what they use" }).click();
    assert.equal(await person("Child 1, age 10 or under").getByRole("button", { name: "iPad" }).getAttribute("aria-pressed"), "true");
    assert.equal(await person("Child 2, age 10 or under").getByRole("button", { name: "Fortnite" }).getAttribute("aria-pressed"), "true");
    assert.equal(await person("Child 1, age 10 or under").getByRole("button", { name: "Roblox" }).getAttribute("aria-pressed"), "false");
    // Put Child 1 (11 to 12, iPhone, Roblox) back for the rest of the walk.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Remove" }).nth(2).click();
    await page.getByRole("button", { name: "Add a child" }).click();
    await page.getByLabel("Child 2").selectOption("11-12");
    await page.getByRole("button", { name: "Next: what they use" }).click();
    await person("Child 2, age 11 to 12").getByRole("group", { name: "Devices" }).getByRole("button", { name: "iPhone" }).click();
    await person("Child 2, age 11 to 12").getByRole("group", { name: "Apps and games" }).getByRole("button", { name: "Roblox" }).click();
    await page.getByRole("button", { name: "Next: AI tools" }).click();

    // Question 3: AI tools.
    await person("Child 2, age 11 to 12").getByRole("button", { name: "ChatGPT" }).click();
    await person("You").getByRole("button", { name: "Gemini" }).click();
    await page.getByRole("button", { name: "Draw my household map" }).click();

    // The map draws itself, with one thing to do now.
    await page.getByRole("heading", { name: "Your household, whole" }).waitFor();
    assert.equal(await page.locator("[data-household] h3", { hasText: "Grandparent" }).count() >= 1, true);
    await page.getByRole("heading", { name: "Do one thing now" }).waitFor();
    await shot("3-map");
    const now = page.getByRole("region", { name: "Do one thing now" });
    // Choosing who does it doesn't finish it: the first action stays until it's answered.
    await now.getByLabel("Who’s doing this").selectOption({ label: "Partner" });
    await now.getByLabel("Who’s doing this").selectOption({ label: "Not decided yet" });
    assert.equal(await page.getByText("Done. That’s the first thing in your household plan").count(), 0);
    await now.getByLabel("Checks with").selectOption({ label: "Partner" });
    await page.getByText("Done. That’s the first thing in your household plan").waitFor();

    // This week: the code word leads; mark it done and it moves to Done with a date to look again.
    const week = page.getByRole("region", { name: "This week" });
    await week.getByRole("heading", { name: "Agree a family code word and the callback rule" }).waitFor();
    // Who does what: the partner takes the code word on, and the share shows under their label.
    const codeword = week.getByRole("article").filter({ has: page.getByRole("heading", { name: "Agree a family code word and the callback rule" }) });
    await codeword.getByLabel("Who’s doing this").selectOption({ label: "Partner" });
    await page.getByRole("region", { name: "Who does what" }).getByText("Partner: Agree a family code word and the callback rule").waitFor();
    await page.getByRole("region", { name: "Who does what" }).getByRole("link", { name: "Share the plan with another adult" }).waitFor();
    await codeword.getByRole("button", { name: "Mark done" }).click();
    await page.getByRole("region", { name: "Your whole plan" }).getByText("Done", { exact: true }).waitFor();
    // The household record lists what was marked and decided, and says it isn't something KeepWise checked.
    const recordRegion = page.getByRole("region", { name: "Your household record" });
    await recordRegion.getByText("Recent entries").click();
    await recordRegion.getByText("Partner took on: Agree a family code word and the callback rule").waitFor();
    await recordRegion.getByText("Marked done: Agree a family code word and the callback rule").waitFor();

    // It is all in the member record in this browser, and survives a reload.
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")));
    assert.equal(saved["household-map"].people.length, 5);
    assert.match(saved["household-marks"].marks.codeword, /^\d{4}-\d{2}-\d{2}\/1@p2$/);
    assert.equal(JSON.stringify(saved).includes("name"), false);
    await page.reload();
    await page.getByRole("heading", { name: "Your household" }).first().waitFor();
    await page.getByRole("heading", { name: "This week" }).waitFor();
    await shot("4-plan");

    // Edit a person: add an AI tool to Child 2 and see a new action.
    await page.getByRole("button", { name: "Edit Child 1" }).click();
    await page.getByRole("group", { name: "AI tools" }).getByRole("button", { name: "Gemini" }).click();
    await page.getByRole("button", { name: "Done editing" }).click();
    await page.getByText("Still to do").click();
    await page.getByRole("link", { name: "Look at Child 1’s AI tools together" }).waitFor();

    // axe on the first-run map state and the edited map: no serious or critical issues (the gate's bar).
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] }))
      .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`));
    assert.deepEqual(found, [], `axe at ${name}`);

    // No sideways scroll.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `sideways scroll of ${overflow}px at ${name}`);

    // The relative view: a large-type page for the grandparent, with no numbers or code word on it.
    await page.getByRole("button", { name: "Open the view for your grandparent" }).click();
    const relativeView = page.getByRole("region", { name: "If a call, text or message feels wrong" });
    await relativeView.getByText("I check with").waitFor();
    await relativeView.getByText("On your map, who they check with isn’t decided yet").waitFor();
    await shot("4b-relative");
    await page.addScriptTag({ content: axeSource });
    const foundRelative = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] }))
      .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`));
    assert.deepEqual(foundRelative, [], `axe on the relative view at ${name}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, `relative view scrolls sideways at ${name}`);
    // Printed, only the relative view shows: its text is visible and the rest of the page is hidden.
    await page.emulateMedia({ media: "print" });
    const printed = await page.evaluate(() => ({
      title: getComputedStyle(document.getElementById("relative-title")).visibility,
      line: getComputedStyle(document.querySelector("[data-relative-view] dd")).visibility,
      // Outside the view: the household data panel below the map app.
      other: getComputedStyle(document.querySelector("[data-household]").nextElementSibling ?? document.querySelector("[data-household] [role=status]")).visibility,
    }));
    assert.deepEqual(printed, { title: "visible", line: "visible", other: "hidden" }, `print at ${name}`);
    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Back to the map" }).click();
    await page.getByRole("heading", { name: "Large-type view" }).waitFor();
    // Keep it current: a map made four months ago with a child's age band last confirmed over a year ago.
    await page.evaluate(() => {
      const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };
      const you = { id: "p1", role: "you", devices: ["iphone"], apps: [], ai: [], account: "apple", recovery: "self", checksWith: "p2" };
      const partner = { id: "p2", role: "adult", relation: "partner", devices: [], apps: [], ai: [], account: "unsure", recovery: "unsure", checksWith: "p1" };
      const child = { id: "p3", role: "child", ageBand: "11-12", bandOn: day(400), devices: ["iphone"], apps: [], ai: [], account: "apple", recovery: "p1", checksWith: "p1" };
      const map = { version: 1, madeOn: day(120), people: [you, partner, child], shared: [], checkIns: [] };
      const marks = { version: 1, marks: { codeword: `${day(200)}/1` } };
      localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": map, "household-marks": marks }));
    });
    await page.reload();
    const checkIn = page.getByRole("region", { name: "Time for your family check-in" });
    await checkIn.waitFor();
    await checkIn.getByRole("link", { name: "Agree a family code word and the callback rule" }).waitFor();
    await checkIn.getByRole("button", { name: "Yes, still right" }).click();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await page.addScriptTag({ content: axeSource });
    const found2 = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] }))
      .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`));
    await shot("5-check-in");
    await checkIn.getByRole("button", { name: "We’ve done our check-in" }).click();
    await page.getByText("Check-in recorded.").waitFor();
    await page.getByRole("region", { name: "Family check-in" }).getByRole("button", { name: "Add it to your calendar" }).waitFor();
    const after = JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")))["household-map"];
    assert.equal(after.checkIns.length, 1);
    assert.equal(after.people[2].bandOn, after.checkIns[0]);
    assert.deepEqual(found2, [], `axe on the check-in at ${name}`);

    const download = async () => {
      const event = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download household JSON" }).click();
      const file = await event;
      return readFileSync(await file.path());
    };
    const restore = (buffer) => page.locator('input[type="file"]').setInputFiles({
      name: "household-choices.json", mimeType: "application/json", buffer,
    });
    const retained = await download();
    assert.ok(!retained.includes("household-map"));
    // Clearing saved choices with the controls below the map clears the map on the same page, and it stays cleared.
    const clearAll = page.getByRole("button", { name: "Clear everything saved in this browser" });
    const dialog = page.getByRole("dialog", { name: "Clear everything saved in this browser?" });
    const beforeClear = await page.evaluate(() => ({ ...localStorage }));
    await clearAll.click();
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    for (const fraction of [0.5, 0.1]) {
      assert.ok(await cancel.evaluate((button, x) => {
        const { left, top, width, height } = button.getBoundingClientRect();
        return document.elementFromPoint(left + width * x, top + height / 2) === button;
      }, fraction), `Cancel hit test at ${fraction * 100}% from the left on ${name} (${scheme})`);
    }
    await cancel.click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), beforeClear);
    assert.ok(await clearAll.evaluate((button) => button === document.activeElement));
    await clearAll.click();
    const dialogDownload = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download first" }).click();
    const backup = await (await dialogDownload).path();
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), beforeClear);
    await dialog.getByRole("button", { name: "Confirm clear everything" }).click();
    await page.getByRole("heading", { name: "Who’s in your household?" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);
    await page.reload();
    await page.getByRole("heading", { name: "Who’s in your household?" }).waitFor();
    await page.getByLabel("Household JSON file to preview").setInputFiles(backup);
    await page.getByRole("button", { name: "Replace saved choices" }).click();
    await page.getByRole("heading", { name: "This week" }).waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2"))), JSON.parse(beforeClear["member:slices:v2"]));
    await page.getByRole("button", { name: "Clear only the household map" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirm clear map" }).click();
    await page.getByRole("heading", { name: "Who’s in your household?" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);

    await restore(retained);
    await page.getByRole("button", { name: "Replace saved choices" }).click();
    await page.getByText("Household choices restored in this browser.").waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")))["household-map"], after);

    // Leave a preview open, then follow the sign-out redirect, go back as B, reload and restart.
    await restore(retained);
    await page.getByRole("heading", { name: "Preview household download" }).waitFor();
    await page.evaluate(() => localStorage.setItem("keepwise:course:v1", "a"));
    adult = null;
    await page.goto(`${origin}/sign-in?signed_out=1`);
    await page.waitForFunction(() => !localStorage.getItem("keepwise:member-owner:v1"));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((key) =>
      key.startsWith("member:") || /first-phone|course/.test(key))), []);
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    adult = "b";
    await page.goBack();
    const firstRun = page.getByRole("heading", { name: "Who’s in your household?" });
    await firstRun.waitFor();
    assert.equal(await page.getByRole("heading", { name: "Preview household download" }).count(), 0);
    // Chromium automation can disable the back-forward cache. Exercise its persisted events too.
    assert.equal(await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      return document.documentElement.hidden;
    }), true);
    await Promise.all([
      page.waitForEvent("load"),
      page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))),
    ]);
    await firstRun.waitFor();
    await page.reload();
    await firstRun.waitFor();
    await restore(retained);
    await page.getByText(/Choose a household download made with this account/).waitFor();
    assert.equal(await page.getByRole("button", { name: "Replace saved choices" }).count(), 0);
    await restore(await download());
    await page.getByText("No choices from additional tools.").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);

    const restarted = await browser.newContext({ storageState: await context.storageState({ indexedDB: true }) });
    await restarted.exposeFunction("testSession", session);
    await restarted.route("**/*", (route) => route.request().url() === `${origin}/`
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    const fresh = await restarted.newPage();
    await fresh.goto(`${origin}/`);
    await fresh.getByRole("heading", { name: "Who’s in your household?" }).waitFor();
    await restarted.close();

    // A direct account switch, then a first sign-in with anonymous choices.
    await page.evaluate(() => localStorage.setItem("member:slices:v2", "previous"));
    adult = "c";
    await page.reload();
    await firstRun.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);
    adult = null;
    await page.goto(`${origin}/sign-in?signed_out=1`);
    await page.waitForFunction(() => !localStorage.getItem("keepwise:member-owner:v1"));
    await page.evaluate(() => localStorage.setItem("keepwise:course:v1", "anonymous"));
    adult = "d";
    await page.reload();
    await page.getByRole("button", { name: "Use my saved choices" }).waitFor();
    assert.equal(await firstRun.count(), 0);
    await page.getByRole("button", { name: "Use my saved choices" }).click();
    await firstRun.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("keepwise:course:v1")), "anonymous");
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`household walk passed at ${name} (${scheme})`);
  }
} finally {
  await browser.close();
}
