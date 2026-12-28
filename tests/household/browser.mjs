// Browser walk of the household map's first run and plan, with fictional choices only. Intercepted origin; nothing
// leaves the browser. Run: node tests/household/browser.mjs [screenshot-dir]
// (needs playwright-core or playwright and a Chromium; set PLAYWRIGHT_CHROMIUM_EXECUTABLE if it isn't found).
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const shots = process.argv[2];
// Today's open groups, as an ordinary build has them. WALK_OPEN=household-page,times-step adds groups still waiting for
// Ben, to walk the folded page and the phone-time first step as they will be once he approves them.
const groups = [dashboardApprovals(), process.env.WALK_OPEN ?? ""].filter(Boolean).join(",");
const open = (group) => groups.split(",").includes(group);
console.log(`Groups: ${groups}`);
if (shots) mkdirSync(shots, { recursive: true });
const origin = "https://fictional-household.test";
await generateCapabilityIndex(); // Not committed, so a fresh checkout has none.
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "household",
  loader: { ".module.css": "local-css" },
  // The design pictures are served files, not modules (public/images).
  external: ["/images/*", "/fonts/*"],
  define: { "process.env.NODE_ENV": '"production"' },
  // The sections Ben has approved, exactly as an ordinary build shows them (next.config.mjs).
  banner: { js: `var process = { env: { KEEPWISE_DASHBOARD_COPY: ${JSON.stringify(groups)} } };` },
  plugins: [{ name: "household-navigation", setup(builder) {
    builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "router", namespace: "household" }));
    builder.onLoad({ filter: /.*/, namespace: "household" }, () => ({
      contents: `
        function push(href) {
          // Like Next, keep the temporary answers in memory until the plan offers the choice to save.
          if (href !== "/plan") return location.assign(href);
          history.pushState(null, "", href);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        export const useRouter = () => ({ push, replace: href => location.assign(href) });
        export const usePathname = () => location.pathname;
      `,
    }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdWithSlices } from "./features/household-data/ui/household-with-slices";
    import { apps, pairings, steps } from "./lib/first-phone/facts";
    import { publicFacts } from "./lib/first-phone/plan";
    import { FirstPhoneQuestions } from "./components/FirstPhoneQuestions";
    import { FirstPhonePlan } from "./components/FirstPhonePlan";
    import { FirstPhoneWalkthrough, keysFor } from "./components/FirstPhoneWalkthrough";
    import { FirstPhonePack } from "./components/FirstPhonePack";
    const facts = { apps, pairings, steps };
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: keysFor({ steps: Object.values(steps).flat() }) };
    const root = createRoot(document.querySelector("main"));
    const pages = {
      "/start": React.createElement(FirstPhoneQuestions),
      "/plan": React.createElement(FirstPhonePlan, { facts: publicFacts, isMember: false, sales: false }),
      "/library/first-phone": React.createElement(FirstPhoneWalkthrough, { facts }),
      "/library/first-phone/pack": React.createElement(FirstPhonePack, { facts, signpost: "Help" }),
    };
    // As on /library/household: the map, then the download, restore and clear controls for the whole member record.
    const render = () => root.render(pages[location.pathname] ?? React.createElement(BrowserGate, { checkAction: window.testSession },
      React.createElement(HouseholdApp, { baseSchema, syncOn: true }),
      React.createElement(HouseholdWithSlices, { schema: baseSchema, facts, courses: [], tools: [] })));
    window.addEventListener("popstate", render);
    render();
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
    const context = await browser.newContext({ viewport, colorScheme: scheme, timezoneId: "Europe/London", deviceScaleFactor: shots ? 2 : 1 });
    const outside = [];
    let adult = "a";
    const session = () => adult && ({ owner: adult, backup: btoa(adult.repeat(32)), expires: Date.now() + 3600000 });
    await context.exposeFunction("nodeSession", session);
    await context.addInitScript(() => {
      // Expiry follows the page clock, so steps that move the clock keep the session.
      window.testSession = async () => { const s = await window.nodeSession(); return s && { ...s, expires: Date.now() + 3600000 }; };
    });
    // Pressing "Sign out" is what clears this browser. The address the server then sends it to does not, on its own.
    const signOut = async () => {
      await page.evaluate(() => {
        const form = document.body.appendChild(document.createElement("form"));
        form.setAttribute("action", "/auth/sign-out");
        form.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
      });
      await page.goto(`${origin}/sign-in?signed_out=1`);
    };
    const pages = ["/", "/start", "/plan", "/library/first-phone", "/library/first-phone/pack", "/sign-in?signed_out=1"].map(path => origin + path);
    await context.route("**/*", (route) => {
      const url = route.request().url();
      // The site's own pictures and fonts (public/), served from disk like the real site.
      const asset = url.startsWith(origin) && new URL(url).pathname.match(/^\/(images|fonts)\/[a-z0-9/-]+\.(webp|png|jpg|woff2)$/);
      if (asset) return route.fulfill({ path: `${root}/public${asset[0]}` });
      return route.request().isNavigationRequest() && pages.includes(url)
        ? route.fulfill({ contentType: "text/html", body: html })
        : (outside.push(url), route.abort());
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => { window.print = () => { window.printRequested = true; }; });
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
    const firstRun = (tab) => tab.getByRole("heading", { name: "Who would you like to start with?" });
    const who = firstRun(page);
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
    // Just after a person is added, the add buttons ignore presses for a moment (a double press adds one person).
    const addSettle = () => page.waitForTimeout(700);
    await addSettle();
    // A second child starts a separate plan from a short form (devices and apps); AI tools come from the editor.
    await button("Add a child").click();
    const form = page.getByRole("group", { name: "Start a separate plan for this child" });
    await form.getByLabel("Age band").selectOption("11-12");
    await form.getByRole("button", { name: "iPhone", exact: true }).click();
    await form.getByRole("button", { name: "Roblox", exact: true }).click();
    await form.getByText("Add this child").click();
    await addSettle();
    await button("Edit Child 2").click();
    await chip("AI tools", "ChatGPT").click();
    await button("Done editing").click();
    await button("Add a child").click();
    await page.getByRole("group", { name: "Start a separate plan for this child" }).getByRole("button", { name: "Cancel" }).click();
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
    // Day one with children at home: tonight's phone time comes first, the family code word second (This week).
    const week = page.getByRole("region", { name: "This week" });
    const secondStep = () => week.getByRole("listitem").first().getByRole("heading").textContent();
    // The page's sections are closed folds only with group household-page; otherwise they are open sections, as before.
    const openFold = async (id) => {
      if (!open("household-page")) return;
      const fold = page.locator(`#${id}`);
      if (!await fold.evaluate((node) => node.open)) await fold.locator(":scope > summary").click();
    };
    const done = page.getByText("Done. That’s the first thing in your household plan");
    const codewordTitle = "Agree a family code word and the callback rule";
    if (!open("times-step")) {
      // Until Ben approves the phone-time step (CLM-3897): the code word is the one thing to do now, and This week
      // lists the plan's next step.
      assert.equal(await now.getByRole("link", { name: "Agree tonight’s phone time" }).count(), 0);
      await now.getByRole("heading", { name: codewordTitle }).waitFor();
      assert.equal(await secondStep(), "Choose who you would check with");
      const first = now.getByRole("article");
      await first.getByLabel("Who’s doing this").selectOption({ label: "Partner" });
      assert.equal(await done.count(), 0);
      await page.getByRole("region", { name: "Who does what" }).getByText(`Partner: ${codewordTitle}`).waitFor();
      await page.getByRole("region", { name: "Who does what" }).getByRole("link", { name: "Share the plan with another adult" }).waitFor();
      await first.getByRole("button", { name: "Mark done" }).click();
      await done.waitFor();
      assert.equal(await now.count(), 0);
    } else {
    assert.equal(await secondStep(), codewordTitle);
    // The step's link must land on the times, ready to choose: the Routines fold opens.
    await now.getByRole("link", { name: "Agree tonight’s phone time" }).click();
    const tonight = await page.evaluate(() => [5, 6].includes(new Date().getDay()) ? "Weekend nights" : "School nights");
    const tonightTime = page.getByRole("combobox", { name: `Family phone times · ${tonight}` });
    assert.ok(await page.locator("#routines-fold").evaluate((node) => node.open), "Agree tonight’s phone time opens Routines");
    // Leaving it undecided doesn't finish it: the first step stays until a time is agreed.
    await tonightTime.selectOption("not-decided");
    await now.getByRole("link", { name: "Agree tonight’s phone time" }).waitFor();
    assert.equal(await done.count(), 0);
    await tonightTime.selectOption("20:30");
    await done.waitFor();
    assert.equal(await now.count(), 0);

    // This week: with the time agreed, the code word leads; mark it done and it moves to Done with a date to look again.
    assert.equal(await secondStep(), "Agree a family code word and the callback rule");
    await week.getByRole("heading", { name: "Agree a family code word and the callback rule" }).waitFor();
    // Who does what: the partner takes the code word on, and the share shows under their label.
    const codeword = week.getByRole("article").filter({ has: page.getByRole("heading", { name: "Agree a family code word and the callback rule" }) });
    await codeword.getByLabel("Who’s doing this").selectOption({ label: "Partner" });
    await page.getByRole("region", { name: "Who does what" }).getByText("Partner: Agree a family code word and the callback rule").waitFor();
    await page.getByRole("region", { name: "Who does what" }).getByRole("link", { name: "Share the plan with another adult" }).waitFor();
    await codeword.getByRole("button", { name: "Mark done" }).click();
    }
    await page.getByRole("region", { name: "Your whole plan" }).getByText("Done", { exact: true }).waitFor();
    // The household record lists what was marked and decided, and says it isn't something KeepWise checked.
    // Folded (household-page): a closed fold, opened by its heading. Otherwise its entries sit under "Recent entries".
    const recordRegion = open("household-page") ? page.locator("#household-record") : page.getByRole("region", { name: "Your household record" });
    if (open("household-page")) await recordRegion.getByRole("heading", { name: "Your household record" }).click();
    else await recordRegion.getByText("Recent entries").click();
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

    // Both entry points ask only about the new child, without changing the first two children's marks.
    const readSlices = () => page.evaluate(() => JSON.parse(localStorage.getItem("member:slices:v2")));
    const whole = page.getByRole("region", { name: "Your whole plan" });
    await whole.getByRole("listitem").filter({ hasText: "Run the phone settings check with Child 2" }).getByText("Mark done").click();
    const beforeAdding = await readSlices();
    const mapRegion = page.getByRole("region", { name: "The map", exact: true });
    const childCard = mapRegion.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Child 2" }) });
    for (const different of [true, false]) {
      if (different) {
        await childCard.getByRole("button", { name: "Got a new phone?" }).click();
        assert.ok(await childCard.getByLabel("Same person, new phone").isChecked());
        await childCard.getByLabel("Someone different").check();
      } else await mapRegion.getByRole("button", { name: "Add a child" }).click();
      const childForm = page.getByRole("group", { name: "Start a separate plan for this child" });
      // AI tools come from the editor while the design switch addChildAiTools is off (lib/household/design-changes.ts).
      assert.equal(await childForm.getByRole("group", { name: "AI tools" }).count(), 0);
      assert.ok(await childForm.getByText("Add this child").isDisabled());
      await childForm.getByLabel("Age band").selectOption("13-14");
      await childForm.getByRole("button", { name: "Android phone" }).click();
      await childForm.getByRole("button", { name: "Minecraft" }).click();
      await childForm.getByText("Add this child").click();
    }
    const added = await readSlices();
    assert.deepEqual(added["household-map"].people.slice(0, 5), beforeAdding["household-map"].people);
    assert.equal(JSON.stringify(added["household-marks"]), JSON.stringify(beforeAdding["household-marks"]));
    for (const child of added["household-map"].people.slice(5)) {
      assert.deepEqual(child.devices, ["android-phone"]);
      assert.deepEqual(child.apps, ["minecraft"]);
      assert.equal(child.ageBand, "13-14");
    }
    await whole.getByText("Go through Minecraft with Child 4").waitFor();
    await whole.getByText("Still to do").click();
    await page.emulateMedia({ media: "print" });
    await whole.getByText("Marked complete by Partner", { exact: true }).waitFor();
    await whole.getByText("Marked complete by you", { exact: true }).waitFor();
    await whole.getByText("Still to check", { exact: true }).first().waitFor();
    await mapRegion.getByText("Main account: Not answered yet").first().waitFor();
    await page.emulateMedia({ media: "screen" });

    // The relative view: a large-type page for the grandparent, with no numbers or code word on it.
    await page.getByRole("button", { name: "Open the view for your grandparent" }).click();
    const relativeView = page.getByRole("region", { name: "If a call, text or message feels wrong" });
    await relativeView.getByText("I check with").waitFor();
    await relativeView.getByRole("definition").filter({ hasText: "Not answered yet" }).waitFor();
    await relativeView.getByText("Call back on a number you already know.", { exact: true }).waitFor();
    // Grandad is the fictional grandparent. Only the adult uses the plan.
    await relativeView.getByText(/fictional caller/).waitFor();
    assert.equal(await relativeView.locator("input, textarea, select").count(), 0);
    // For the fridge: one A4 sheet, with a blank line to write on where the screen says "Not answered yet".
    const sheets = async () => {
      await page.emulateMedia({ media: "print" });
      const pdf = Buffer.from(await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1");
      await page.emulateMedia({ media: "screen" });
      return (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    };
    assert.equal(await sheets(), 1, `relative view prints on one A4 sheet before practice at ${name}`);
    await page.emulateMedia({ media: "print" });
    assert.equal(await relativeView.getByText("Not answered yet").isVisible(), false, `no "Not answered yet" on paper at ${name}`);
    await page.emulateMedia({ media: "screen" });
    await relativeView.getByRole("definition").filter({ hasText: "Not answered yet" }).waitFor();
    await relativeView.getByRole("button", { name: "We practised together" }).click();
    const practised = await readSlices();
    assert.deepEqual(practised["household-map"], added["household-map"]);
    assert.equal(practised["household-marks"].marks["practised:p5"], added["household-map"].madeOn + "/1");
    await relativeView.getByText("Practised together on").waitFor();
    await button("Print it").click();
    assert.equal(await page.evaluate(() => window.printRequested), true);
    await shot("4b-relative");
    await page.addScriptTag({ content: axeSource });
    const foundRelative = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] }))
      .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`));
    assert.deepEqual(foundRelative, [], `axe on the relative view at ${name}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, `relative view scrolls sideways at ${name}`);
    // Printed, only the relative view shows: its text is visible and the rest of the page is hidden.
    await page.emulateMedia({ media: "print" });
    await relativeView.getByText("Practised together on").waitFor();
    await relativeView.getByText("Call back on a number you already know.", { exact: true }).waitFor();
    const printed = await page.evaluate(() => ({
      title: getComputedStyle(document.getElementById("relative-title")).visibility,
      line: getComputedStyle(document.querySelector("[data-relative-view] dd")).visibility,
      // Outside the view: the household data panel below the map app.
      other: getComputedStyle(document.querySelector("[data-household]").nextElementSibling ?? document.querySelector("[data-household] [role=status]")).visibility,
    }));
    assert.deepEqual(printed, { title: "visible", line: "visible", other: "hidden" }, `print at ${name}`);
    assert.equal(await sheets(), 1, `relative view prints on one A4 sheet after practice at ${name}`);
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
      const marks = { version: 1, marks: { codeword: `${day(200)}/1`, "phone:p3": `${day(1)}/1`, "pact:p3": `${day(1)}/1` } };
      localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": map, "household-marks": marks }));
    });
    await page.reload();
    const checkIn = page.getByRole("region", { name: "Time for your family check-in" });
    await checkIn.waitFor();
    await checkIn.getByRole("link", { name: "Agree a family code word and the callback rule" }).waitFor();
    await checkIn.getByText(/It has been 6 months/).waitFor();
    await checkIn.getByRole("button", { name: "Yes, still right" }).click();
    const beforeSwap = await readSlices();
    const onlyChild = mapRegion.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Your child" }) });
    await onlyChild.getByText("Got a new phone?").click();
    await onlyChild.getByRole("button", { name: "Android phone" }).click();
    const swapped = await readSlices();
    assert.deepEqual(swapped["household-map"].people[2].devices, ["android-phone"]);
    assert.equal(swapped["household-map"].people[2].swapped, swapped["household-map"].people[2].bandOn);
    assert.deepEqual(swapped["household-marks"], beforeSwap["household-marks"]);
    const why = /You changed this phone on .+\. Check it again on the new one\./;
    await week.getByText(why).waitFor();
    await page.emulateMedia({ media: "print" });
    await whole.getByText(why).waitFor();
    await whole.getByText("Why we're asking again", { exact: true }).first().waitFor();
    await whole.getByText("Marked complete by you").waitFor();
    await page.emulateMedia({ media: "screen" });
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

    // "Keep a copy of your saved plan" and "Clear everything" are closed folds (22 Dec): open them as a parent would.
    const openFolds = async () => {
      for (const id of ["keep-a-copy", "clear-everything"]) await openFold(id);
    };
    const download = async () => {
      await openFolds();
      const event = page.waitForEvent("download");
      await page.getByRole("button", { name: open("household-page") ? "Download your saved plan" : "Download household JSON" }).click();
      const file = await event;
      return readFileSync(await file.path());
    };
    const restore = async (buffer) => (await openFolds(), page.locator('input[type="file"]')).setInputFiles({
      name: "household-choices.json", mimeType: "application/json", buffer,
    });
    const retained = await download();
    assert.ok(!retained.includes("household-map"));

    // Agreeing and printing a rule leave the phone check open.
    const bedtime = week.getByRole("article").filter({ hasText: "Where will the phone charge overnight?" });
    // School nights are one time for the whole family, chosen under Routines.
    const schoolNights = page.getByRole("combobox", { name: "Family phone times · School nights" });
    const bedtimeKey = "bedtime:p3";
    await bedtime.getByLabel("Overnight charging place").selectOption("kitchen");
    await openFold("routines-fold");
    assert.equal(await bedtime.getByLabel("Phone away on school nights").count(), 0);
    await schoolNights.selectOption("20:30");
    const timed = (await readSlices())["household-map"];
    assert.equal(timed.times.school, "20:30");
    assert.equal(timed.people[2].away, undefined);
    await bedtime.getByText("Still to check", { exact: true }).waitFor();
    assert.equal(await bedtime.getByRole("button", { name: "Mark done" }).count(), 0);
    await page.emulateMedia({ media: "print" });
    await whole.getByText("Phone away at 20:30 on school nights, charging in the kitchen").waitFor();
    await whole.getByText("Bedtime schedule still to check").waitFor();
    await page.emulateMedia({ media: "screen" });
    assert.deepEqual((await readSlices())["household-marks"], beforeSwap["household-marks"]);
    await bedtime.getByRole("button", { name: "I can't check it now" }).click();
    const back = new Date(after.checkIns[0]);
    back.setUTCDate(back.getUTCDate() + 7);
    assert.equal((await readSlices())["household-marks"].marks[bedtimeKey], ">" + back.toISOString().slice(0, 10));
    await whole.getByText("Set aside for now").click();
    const deferred = whole.getByRole("listitem").filter({ hasText: "Where will the phone charge overnight?" });
    await deferred.getByText("Bedtime schedule still to check").waitFor();
    assert.equal(await deferred.getByRole("link").getAttribute("href"), "/library/platforms/google-family-link");
    await deferred.getByText("Bring back").click();
    await bedtime.getByRole("button", { name: "I checked the bedtime schedule on the phone" }).click();
    assert.equal((await readSlices())["household-marks"].marks[bedtimeKey], after.checkIns[0] + "/1");
    await page.emulateMedia({ media: "print" });
    await whole.getByText("Bedtime schedule checked on").waitFor();
    await page.emulateMedia({ media: "screen" });

    // Clearing saved choices with the controls below the map clears the map on the same page, and it stays cleared.
    const clearAll = page.getByRole("button", { name: "Clear everything saved in this browser" });
    const dialog = page.getByRole("dialog", { name: "Clear everything saved in this browser?" });
    const beforeClear = await page.evaluate(() => ({ ...localStorage }));
    await openFolds();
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
    await who.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);
    await page.reload();
    await who.waitFor();
    await openFolds();
    await page.getByLabel(open("household-page") ? "Your saved plan file, to preview" : "Household JSON file to preview").setInputFiles(backup);
    await page.getByRole("button", { name: "Replace saved choices" }).click();
    await page.getByRole("heading", { name: "This week" }).waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2"))), JSON.parse(beforeClear["member:slices:v2"]));
    await page.getByRole("button", { name: "Clear only the household map" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirm clear map" }).click();
    await who.waitFor();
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
    await signOut();
    await page.waitForFunction(() => !localStorage.getItem("keepwise:member-owner:v1"));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((key) =>
      key.startsWith("member:") || /first-phone|course/.test(key))), []);
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    adult = "b";
    await page.goBack();
    await who.waitFor();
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
    await who.waitFor();
    await page.reload();
    await who.waitFor();
    await restore(retained);
    await page.getByText(/Choose a household download made with this account/).waitFor();
    assert.equal(await page.getByRole("button", { name: "Replace saved choices" }).count(), 0);
    await restore(await download());
    await page.getByText("No choices from additional tools.").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);

    const restarted = await browser.newContext({ storageState: await context.storageState({ indexedDB: true }) });
    await restarted.exposeFunction("nodeSession", session);
    await restarted.addInitScript(() => {
      // Expiry follows the page clock, so steps that move the clock keep the session.
      window.testSession = async () => { const s = await window.nodeSession(); return s && { ...s, expires: Date.now() + 3600000 }; };
    });
    await restarted.route("**/*", (route) => route.request().url() === `${origin}/`
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    const fresh = await restarted.newPage();
    await fresh.goto(`${origin}/`);
    await firstRun(fresh).waitFor();
    await restarted.close();

    // A direct account switch, then a first sign-in with anonymous choices.
    await page.evaluate(() => localStorage.setItem("member:slices:v2", "previous"));
    adult = "c";
    await page.reload();
    await who.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")), null);
    adult = null;
    await signOut();
    await page.waitForFunction(() => !localStorage.getItem("keepwise:member-owner:v1"));
    await page.evaluate(() => localStorage.setItem("keepwise:course:v1", "anonymous"));
    adult = "d";
    await page.reload();
    await page.getByRole("button", { name: "Use my saved choices" }).waitFor();
    assert.equal(await who.count(), 0);
    await page.getByRole("button", { name: "Use my saved choices" }).click();
    await who.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("keepwise:course:v1")), "anonymous");

    // Enter the free tool, then open the member screens with the same browser record.
    await page.clock.setFixedTime(new Date("2026-12-01T12:00:00Z"));
    await page.goto(origin + "/start");
    // Each answer waits out the moment a new question ignores presses (components/FirstPhoneQuestions.tsx SETTLE_MS).
    for (const answer of ["11 to 12", "iPhone", "Android", "Roblox", "See my plan"]) { await button(answer).click(); await page.waitForTimeout(600); }
    assert.equal(page.url(), origin + "/plan");
    await page.locator("[data-plan]").getByText(/You use an Android phone/).waitFor();
    const keep = page.getByRole("checkbox", { name: /^Keep my answers on this device/ });
    assert.equal(await keep.isChecked(), false);
    await keep.check();
    await page.goto(origin + "/");
    const preview = page.getByRole("region", { name: "Start with your free first-phone plan" });
    await preview.getByText(/Child aged 11 to 12 · iPhone · Your phone: Android phone/).waitFor();
    assert.equal(await preview.getByText("Fictional member example").count(), 0, "no sample household in the bridge");
    await button("Add these choices to my plan").waitFor();
    assert.equal(await readSlices(), null, "preview alone does not create a map");
    await shot("6-preview");

    await button("Add these choices to my plan").click();
    await week.waitFor();
    assert.deepEqual((await mapSlice()).people.map(p => p.devices), [["android-phone"], ["iphone"]]);
    assert.equal((await readSlices())["household-marks"], undefined);
    await whole.getByText("Still to do").click();
    await whole.getByText("Run the phone settings check with your child").waitFor();
    await openFolds();
    await button("Clear only the household map").click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirm clear map" }).click();
    await preview.getByRole("link", { name: "Finish the walkthrough" }).click();
    for (const next of ["Continue to agree together", "Continue to after three days", null]) {
      const boxes = page.locator(".first-phone-stage").getByRole("checkbox");
      await boxes.first().waitFor();
      for (const box of await boxes.all()) await box.check();
      if (next) await button(next).click();
    }
    await page.locator("[data-record]").getByText(/Re-check on 31 December 2026/).waitFor();
    async function printPack() {
      await page.goto(origin + "/library/first-phone/pack");
      await button("Print or save as PDF").click();
      assert.equal(await page.evaluate(() => window.printRequested), true);
      await page.emulateMedia({ media: "print" });
      await page.locator('[data-pack-section="agreement"]').getByText(/again together on 31 December 2026/).waitFor();
      await page.emulateMedia({ media: "screen" });
    }
    await printPack();
    await page.clock.setFixedTime(new Date("2026-12-11T12:00:00Z"));
    await printPack();
    await page.goto(origin + "/");
    await preview.getByText("See the agreement you’ll add").click();
    await preview.getByText(/We check new apps together before they go on/).waitFor();
    assert.equal(await readSlices(), null);
    await button("Add these choices and our agreement to my plan").click();
    await week.waitFor();
    const imported = await readSlices();
    assert.deepEqual(imported["household-map"].people.map(p => p.devices), [["android-phone"], ["iphone"]]);
    assert.deepEqual(imported["household-map"].people[1].apps, []);
    assert.deepEqual(imported["household-marks"].marks, { "agreement:p2": "2026-12-01/1" });
    await page.reload();
    await week.waitFor();
    assert.equal(await preview.count(), 0);
    assert.deepEqual(await readSlices(), imported);

    await button("Add an adult").click();
    await button("Done editing").click();
    await whole.getByText("Still to do").click();
    const charging = whole.getByRole("listitem").filter({ hasText: "Where will the phone charge overnight?" });
    await charging.getByLabel("Who’s doing this").selectOption({ label: "Partner" });
    await charging.getByLabel("Overnight charging place").selectOption("kitchen");
    await openFold("routines-fold");
    await schoolNights.selectOption("20:30");
    assert.equal((await mapSlice()).times.school, "20:30");
    await charging.getByText("I checked the bedtime schedule on the phone").click();
    await whole.getByRole("listitem").filter({ hasText: "Run the phone settings check" }).getByText("Mark done").click();
    assert.equal((await readSlices())["household-marks"].marks["bedtime:p2"], "2026-12-11/1@p3");
    await page.emulateMedia({ media: "print" });
    await whole.getByText("Bedtime schedule checked on 11 December 2026").waitFor();
    await whole.getByText(/We check new apps together before they go on/).waitFor();
    await whole.getByText(/look again 31 December 2026/).waitFor();
    await page.emulateMedia({ media: "screen" });

    await page.clock.setFixedTime(new Date("2026-12-12T12:00:00Z"));
    await page.reload();
    await onlyChild.getByText("Got a new phone?").click();
    await onlyChild.getByRole("button", { name: "Android phone" }).click();
    await page.emulateMedia({ media: "print" });
    await whole.getByText(why).first().waitFor();
    assert.equal(await whole.getByText(why).count(), 2);
    await whole.getByText(/look again 31 December 2026/).waitFor();
    await whole.getByText("Phone away at 20:30 on school nights, charging in the kitchen").waitFor();
    await page.emulateMedia({ media: "screen" });
    await page.clock.setFixedTime(new Date("2026-12-31T12:00:00Z"));
    await page.reload();
    const review = week.getByRole("article").filter({ hasText: "first-phone agreement" });
    await review.getByText(/Review due 31 December 2026/).waitFor();
    await shot("7-review");
    await review.getByText("Mark done").click();
    assert.equal((await readSlices())["household-marks"].marks["agreement:p2"], "2026-12-31/1");
    await printPack();
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`household walk passed at ${name} (${scheme})`);
  }
} finally {
  await browser.close();
}
