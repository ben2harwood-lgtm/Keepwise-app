// The yearly family check-in in a real browser, with made-up people and an intercepted origin. Flips no build flag.
// Run with: PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium node tests/household/yearly-browser.mjs [folder for pictures]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const shots = process.argv[2];
const origin = "https://fictional-household.test", TICKS = "member:check-in:v1";
const { outputFiles } = await build({
  bundle: true, outdir: "out", write: false, loader: { ".module.css": "local-css" }, external: ["/images/*"],
  define: { "process.env.NODE_ENV": '"production"', "process.env.KEEPWISE_RELEASE": '"r1"',
    "process.env.KEEPWISE_DASHBOARD_COPY": '"dashboard,times,child,yearly-check-in"' },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdGlance } from "./components/household/HouseholdGlance";
    import { startMap, tagEveryone, splitHousehold, updatePerson } from "./lib/household/state";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    window.seed = (done = ["2027-04-04","2027-07-04","2027-10-03"]) => {
      const map = tagEveryone(splitHousehold({...updatePerson(startMap({adults:["partner"],children:["11-12"],older:[]}, "2027-01-03"), "p3", {devices:["iphone"]}),
        checkIns: done})[0]);
      localStorage.setItem("member:slices:v2", JSON.stringify({"household-map":map}));
      window.dispatchEvent(new StorageEvent("storage", {key:"member:slices:v2"}));
    };
    createRoot(document.querySelector("main")).render(<BrowserGate checkAction={window.testSession}>
      {location.pathname === "/library" ? <HouseholdGlance baseSchema={baseSchema} /> : <HouseholdApp baseSchema={baseSchema} syncPaused childCard />}
    </BrowserGate>);
  ` },
});
const css = ["tokens","brand","globals"].map(name => readFileSync("app/" + name + ".css", "utf8")).join("\n");
const html = `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${css}\n${outputFiles.find(f => f.path.endsWith(".css")).text}</style>
<body><header>Adult navigation</header><main class="container"></main>
<script>${outputFiles.find(f => f.path.endsWith(".js")).text}</script></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  for (const [width, colorScheme] of [[320,"light"],[375,"light"],[375,"dark"],[1280,"light"]]) {
    const page = await browser.newPage({ timezoneId: "Europe/London", viewport: { width, height: 812 }, colorScheme, deviceScaleFactor: shots ? 2 : 1 });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let adult = "a";
    await page.exposeFunction("testSession", () => ({ owner: adult, backup: btoa(adult.repeat(32)), expires: Date.parse("2028-06-01") }));
    await page.clock.install({ time: new Date("2028-01-02T18:00:00Z") });
    await page.route("**/*", route => {
      const file = "public" + new URL(route.request().url()).pathname;
      return route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: html })
        : /^public\/images\/[\w/-]+\.\w+$/.test(file) && existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    });
    const picture = async (name, part = page) => { if (shots) await part.screenshot({ path: `${shots}/${name}-${width}-${colorScheme}.png`, timeout: 20000 }); };
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`);
    const card = page.locator("section", { has: page.locator("#check-in") });

    await page.goto(origin + "/library");
    await page.getByText("Your household").first().waitFor();
    await page.evaluate(() => window.seed());
    // The dashboard: the only step this week, and it leads to the check-in.
    const step = page.getByRole("link", { name: /Yearly family check-in/ });
    await step.waitFor();
    assert.equal(await page.locator("section[aria-labelledby=today-heading] li").count(), 1);
    await fits(); await picture("today");
    await step.click();
    await card.getByText("Time for your yearly family check-in").waitFor();
    assert.equal(await card.getByRole("checkbox").count(), 7);
    await fits();
    // Keyboard and touch: every tick is at least 44px tall and works with the space bar.
    for (const label of await card.locator("label").all()) assert.ok((await label.boundingBox()).height >= 44);
    await card.getByRole("checkbox", { name: "Done: What’s changed?" }).focus();
    await page.keyboard.press("Space");
    await card.getByRole("checkbox", { name: "Done: Check each child’s phone again" }).check();
    await picture("yearly", card);
    // Follow a link and come back: the place is kept.
    await card.getByRole("link", { name: "Open the phone steps" }).click();
    await page.waitForURL("**/library/first-phone");
    await page.goto(origin + "/library/household#check-in");
    await card.getByRole("checkbox").first().waitFor();
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input:checked").length === 2);
    const kept = JSON.parse(await page.evaluate(k => localStorage.getItem(k), TICKS));
    assert.deepEqual(Object.keys(kept).sort(), ["day", "done", "open", "since", "v"]);
    assert.doesNotMatch(await page.evaluate(() => localStorage.getItem("member:slices:v2")), /"changed"|"phones"/);
    // Finishing with the age group unanswered still finishes, and says so on screen with the focus there.
    const before = await page.evaluate(() => localStorage.getItem("member:slices:v2"));
    await card.getByRole("button", { name: "We’ve done our check-in" }).click();
    const recorded = card.getByText(/^Check-in recorded\./);
    await recorded.waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "check-in");
    const box = await recorded.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height, "the message is on screen");
    assert.equal(await card.getByRole("checkbox").count(), 0);
    await picture("finished", card);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), ["member:slices:v2", before]);
    await page.reload();
    await card.getByRole("checkbox").first().waitFor();
    // The child's age group is asked in the same visit.
    await card.getByRole("button", { name: "Yes, still right" }).click();
    await card.getByRole("button", { name: "Yes, still right" }).waitFor({ state: "detached" });
    await card.getByRole("button", { name: "We’ve done our check-in" }).click();
    await card.getByText(/The next one is on/).waitFor();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), TICKS), null);
    assert.equal(await card.getByRole("checkbox").count(), 0);
    // The day after: nothing about a check-in is due, on either page.
    await page.clock.setFixedTime(new Date("2028-01-03T18:00:00Z"));
    await page.goto(origin + "/library");
    await page.getByText("Next family check-in").waitFor();
    assert.equal(await page.getByRole("link", { name: /check-in/i }).count(), 1);
    await page.getByText("2 April 2028").waitFor();
    // Finishing the one before a yearly one: it was an ordinary check-in, and the next is the longer one.
    await page.evaluate(() => window.seed(["2027-04-04","2027-07-04"]));
    await page.clock.setFixedTime(new Date("2027-10-03T18:00:00Z"));
    await page.goto(origin + "/library/household#check-in");
    await card.getByRole("button", { name: "We’ve done our check-in" }).click();
    await card.getByText("Check-in recorded. The next one is on 2 January 2028. It’s the yearly one, so allow about half an hour.").waitFor();
    assert.equal(await page.locator("#check-in").textContent(), "Family check-in");
    await page.clock.setFixedTime(new Date("2028-01-03T18:00:00Z"));
    await page.evaluate(() => window.seed(["2027-04-04","2027-07-04","2027-10-03","2028-01-02"]));
    await page.reload();
    // An ordinary one, started early and set aside, keeps its ticks but doesn't reopen itself.
    await page.goto(origin + "/library/household#check-in");
    await card.getByRole("button", { name: "Start one now" }).click();
    await card.getByRole("checkbox").first().check();
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input:checked").length === 1);
    assert.equal(await card.getByRole("checkbox").count(), 4);
    await picture("usual", card);
    await card.getByRole("button", { name: "Not now" }).click();
    await page.reload();
    await card.getByRole("button", { name: "Start one now" }).waitFor();
    // Clearing the map takes the ticks with it, from this page's button or anywhere else that removes the map.
    const tickAgain = async () => {
      await page.evaluate(() => window.seed());
      await card.getByRole("checkbox").first().check();
      assert.ok(await page.evaluate(k => localStorage.getItem(k), TICKS));
    };
    const ticksGone = () => page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    await tickAgain();
    await page.getByRole("button", { name: "Clear the map from this browser" }).click();
    await page.getByRole("button", { name: "Clear the map", exact: true }).click();
    await ticksGone();
    await tickAgain();
    await page.evaluate(() => { localStorage.removeItem("member:slices:v2"); window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" })); });
    await ticksGone();
    await tickAgain();
    // Another adult signing in on this browser finds no ticks.
    adult = "b";
    await page.reload();
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`yearly check-in ok at ${width} ${colorScheme}`);
  }
} finally { await browser.close(); }
