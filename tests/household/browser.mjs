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
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdWithSlices } from "./features/household-data/ui/household-with-slices";
    import { apps, pairings, steps } from "./lib/first-phone/facts";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    // As on /library/household: the map, then the download, restore and clear controls for the whole member record.
    createRoot(document.querySelector("main")).render(React.createElement(React.Fragment, null,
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
    await context.route("**/*", (route) => route.request().url() === `${origin}/`
      ? route.fulfill({ contentType: "text/html", body: html })
      : (outside.push(route.request().url()), route.abort()));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${origin}/`);
    const shot = async (label) => shots && page.screenshot({ path: `${shots}/${name}-${label}.png`, fullPage: true });

    const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    await page.addScriptTag({ content: axeSource });
    const question = page.locator('section[aria-labelledby="household-question"]');
    const button = (label) => page.getByRole("button", { name: label, exact: true });
    const chip = (group, label) => page.getByRole("group", { name: group, exact: true }).getByRole("button", { name: label, exact: true });
    const checkQuestion = async (label) => {
      const count = await question.locator("button, input, select").count();
      assert.ok(count > 0 && count <= 8, `${count} controls on ${label}`);
      const issues = await page.evaluate(async () => (await window.axe.run('section[aria-labelledby="household-question"]',
        { resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`));
      assert.deepEqual(issues, [], `axe on ${label} at ${name}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    };
    const mapSlice = () => page.evaluate(() => JSON.parse(localStorage.getItem("member:slices:v2"))["household-map"]);
    const who = page.getByRole("heading", { name: "Who would you like to start with?" });
    await who.waitFor();
    await checkQuestion("person");
    await shot("1-who");
    await button("Child aged 11 to 12").click();
    await checkQuestion("concern");
    const concerns = await question.locator("button:not([aria-pressed])").filter({ hasNotText: "Back" }).count();
    await button("Apps and games").click();
    await chip("Devices", "iPhone").click();
    await button("Roblox").click();
    assert.equal(await question.getByRole("link").count(), 0);
    // Going back keeps the same person's answers. Switching people must discard even confirmed answers.
    await button("Back").click();
    await button("Apps and games").click();
    assert.equal(await button("Roblox").getAttribute("aria-pressed"), "true");
    await button("Back").click();
    await button("Back").click();
    await button("Child aged 5 to 10").click();
    await button("Apps and games").click();
    assert.equal(await question.locator('[aria-pressed="true"]').count(), 0);
    await question.getByText(/For ages 5 to 10, explore together/).waitFor();
    const track = question.getByRole("link", { name: /Academy track for ages 8 to 10/ });
    assert.equal(await track.count(), 0, "no link to a held track");
    // Preview serves the existing track. Exercise the same journey there with the link open.
    await page.evaluate(() => { window.process.env.KEEPWISE_PREVIEW = "1"; });
    await chip("Devices", "iPad").click();
    assert.equal(await track.getAttribute("href"), "/library/academy/8-10");
    assert.equal(await button("YouTube").getAttribute("aria-pressed"), "false");
    assert.ok(concerns + await question.locator("[aria-pressed]").count() <= 8);
    await checkQuestion("devices");
    await shot("2-use");
    await button("YouTube").click();
    await chip("Devices", "Nintendo Switch").click();
    assert.equal(await button("Minecraft").getAttribute("aria-pressed"), "false");
    await chip("Devices", "Nintendo Switch").click();
    assert.equal(await button("YouTube").getAttribute("aria-pressed"), "false");
    await button("Draw my household map").click();
    await page.getByRole("heading", { name: "Your household, whole" }).waitFor();
    const initial = await mapSlice();
    assert.deepEqual(initial.people.map((p) => p.role), ["you", "child"]);
    assert.deepEqual(initial.people[0].devices, []);
    assert.deepEqual(initial.people[1].devices, ["ipad"]);
    assert.deepEqual(initial.people[1].apps, []);
    assert.equal(initial.people[1].ageBand, "5-10");

    // Add everyone else afterwards. The full catalogues remain available in the editor.
    await button("Add an adult").click();
    await button("Done editing").click();
    await button("Add a child").click();
    await page.getByLabel("Age band").selectOption("11-12");
    await chip("Devices", "iPhone").click();
    await chip("Apps and games", "Roblox").click();
    await chip("AI tools", "ChatGPT").click();
    await button("Done editing").click();
    await button("Add a child").click();
    await chip("Apps and games", "Fortnite").click();
    await button("Remove from the map").click();
    const children = (await mapSlice()).people.filter((p) => p.role === "child");
    assert.deepEqual(children.map((p) => [p.devices, p.apps, p.ai]), [[["ipad"], [], []], [["iphone"], ["roblox"], ["chatgpt"]]]);
    await button("Add an older relative").click();
    await page.getByLabel("Shown as").selectOption("grandparent");
    await chip("Devices", "Landline").click();
    await chip("Apps and games", "Banking app").click();
    assert.equal(await chip("Devices", "Landline").getAttribute("aria-pressed"), "true");
    await button("Done editing").click();
    await button("Edit your details").click();
    await chip("Devices", "iPhone").click();
    await chip("AI tools", "Gemini").click();
    await button("Done editing").click();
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
    assert.match(saved["household-marks"].marks.codeword, /^\d{4}-\d{2}-\d{2}\/1@p3$/);
    assert.equal(JSON.stringify(saved).includes("name"), false);
    await page.reload();
    await page.getByRole("heading", { name: "Your household" }).first().waitFor();
    await page.getByRole("heading", { name: "This week" }).waitFor();
    await shot("4-plan");

    // Edit a person: add an AI tool to Child 1 and see a new action.
    await page.getByRole("button", { name: "Edit Child 1" }).click();
    await page.getByRole("group", { name: "AI tools" }).getByRole("button", { name: "Gemini" }).click();
    await page.getByRole("button", { name: "Done editing" }).click();
    await page.getByText("Still to do").click();
    await page.getByRole("link", { name: "Look at Child 1’s AI tools together" }).waitFor();

    // axe on the first-run map state and the edited map: no serious or critical issues (the gate's bar).
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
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
    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download first" }).click();
    const backup = await (await download).path();
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), beforeClear);
    await dialog.getByRole("button", { name: "Confirm clear everything" }).click();
    await who.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);
    await page.reload();
    await who.waitFor();
    await page.getByLabel("Household JSON file to preview").setInputFiles(backup);
    await page.getByRole("button", { name: "Replace saved choices" }).click();
    await page.getByRole("heading", { name: "This week" }).waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2"))), JSON.parse(beforeClear["member:slices:v2"]));
    await page.getByRole("button", { name: "Clear only the household map" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirm clear map" }).click();
    await who.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);

    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`household walk passed at ${name} (${scheme})`);
  }
} finally {
  await browser.close();
}
