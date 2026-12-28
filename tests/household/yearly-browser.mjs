// The yearly family check-in in a real browser, with made-up people and an intercepted origin. Flips no build flag.
// Runs with the tests wherever Chrome is found (yearly-walk.test.ts), at one size. By hand, at every size:
// PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium node tests/household/yearly-browser.mjs [folder for pictures]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const shots = process.argv[2];
const origin = "https://fictional-household.test", TICKS = "member:check-in:v1";
const bundle = async copy => { const { outputFiles } = await build({
  bundle: true, outdir: "out", write: false, loader: { ".module.css": "local-css" }, external: ["/images/*"],
  define: { "process.env.NODE_ENV": '"production"', "process.env.KEEPWISE_RELEASE": '"r1"',
    "process.env.KEEPWISE_DASHBOARD_COPY": JSON.stringify(copy) },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { beginSignOut } from "./lib/household/browser-privacy";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdGlance } from "./components/household/HouseholdGlance";
    import { startMap, tagEveryone, splitHousehold, updatePerson } from "./lib/household/state";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    window.beginSignOut = beginSignOut;
    window.seed = (done = ["2027-04-04","2027-07-04","2027-10-03"], made = "2027-01-03") => {
      const map = tagEveryone(splitHousehold({...updatePerson(startMap({adults:["partner"],children:["11-12"],older:[]}, made), "p3", {devices:["iphone"]}),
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
return `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${css}\n${outputFiles.find(f => f.path.endsWith(".css")).text}</style>
<body><header>Adult navigation</header><main class="container"></main>
<script>${outputFiles.find(f => f.path.endsWith(".js")).text}</script></body></html>`; };
const html = await bundle("dashboard,times,child,yearly-check-in"), closed = await bundle("dashboard,times,child");

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  for (const [width, colorScheme] of [[320,"light"],[375,"light"],[375,"dark"],[1280,"light"]].slice(...(process.env.ONE_SIZE ? [1, 2] : [0]))) {
    const context = await browser.newContext({ timezoneId: "Europe/London", viewport: { width, height: 812 }, colorScheme, deviceScaleFactor: shots ? 2 : 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let adult = "a", shown = html;
    await page.exposeFunction("testSession", () => adult === null ? null : ({ owner: adult, backup: btoa(adult.repeat(32)), expires: Date.parse("2028-06-01") }));
    await page.clock.install({ time: new Date("2028-01-02T18:00:00Z") });
    await page.route("**/*", route => {
      const file = "public" + new URL(route.request().url()).pathname;
      return route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: shown })
        : /^public\/images\/[\w/-]+\.\w+$/.test(file) && existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    });
    const picture = async (name, part = page) => { if (shots) await part.screenshot({ path: `${shots}/${name}-${width}-${colorScheme}.png`, timeout: 20000 }); };
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`);
    const card = page.locator("section", { has: page.locator("#check-in") });

    /** Waits until a message can be read without scrolling, with the keyboard at the card's heading. */
    const seen = async line => {
      await card.getByText(line).waitFor();
      await page.waitForFunction(text => { const box = [...document.querySelectorAll("section[aria-labelledby=check-in] [role=alert]")].find(e => e.textContent.includes(text))?.getBoundingClientRect();
        return box && box.top >= 0 && box.bottom <= innerHeight && document.activeElement?.id === "check-in"; }, line);
    };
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
    await card.getByRole("checkbox", { name: "Reviewed: What’s changed?" }).focus();
    await page.keyboard.press("Space");
    await card.getByRole("checkbox", { name: "Reviewed: Review phone settings with each child who has a phone" }).check();
    await picture("yearly", card);
    // Follow a link and come back: the place is kept.
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? "null")?.done.length === 2, TICKS);
    await card.getByRole("link", { name: "Open the phone steps" }).click();
    await page.waitForURL("**/library/first-phone");
    await page.goBack();
    await card.getByRole("checkbox").first().waitFor();
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input:checked").length === 2);
    const kept = JSON.parse(await page.evaluate(k => localStorage.getItem(k), TICKS));
    assert.deepEqual(Object.keys(kept).sort(), ["day", "done", "first", "kids", "open", "plan", "rev", "since", "v"]);
    assert.doesNotMatch(await page.evaluate(() => localStorage.getItem("member:slices:v2")), /"changed"|"phones"/);
    // Finishing with the age group unanswered still finishes, and says so on screen with the focus there.
    const before = await page.evaluate(() => localStorage.getItem("member:slices:v2"));
    const stored = () => page.evaluate(() => localStorage.getItem("member:slices:v2"));
    // Not everything is ticked, so it asks first, and going back changes nothing.
    const finish = async () => { await card.getByRole("button", { name: "Finish check-in" }).click(); await card.getByRole("button", { name: "Finish anyway" }).click(); };
    await card.getByRole("button", { name: "Finish check-in" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "check-in-confirm");
    await picture("confirm", card); await fits();
    await card.getByRole("button", { name: "Keep going" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "check-in-finish");
    assert.equal(await stored(), before);
    assert.equal(await card.locator("input:checked").count(), 2);
    // This browser stops saving: the box goes back to what's stored, says so, and nothing is held to save later.
    await page.evaluate(k => { const set = Storage.prototype.setItem; window.full = true;
      Storage.prototype.setItem = function (key, value) { if (window.full && key === k) throw new Error("full"); return set.call(this, key, value); }; }, TICKS);
    const practice = card.getByRole("checkbox", { name: /One practice round/ });
    await practice.click();
    const warning = card.getByText("This change hasn’t been saved. Keep this page open and try again.");
    await warning.waitFor(); await fits(); await picture("unsaved", card);
    assert.equal(await practice.isChecked(), false);
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), "INPUT");
    await page.evaluate(() => { window.full = false; });
    // Going to another app and coming back takes the card off the page for a moment. The saved ticks are still there.
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForTimeout(300);
    assert.equal(await card.locator("input:checked").count(), 2);
    await practice.check();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).done.length === 3, TICKS);
    assert.equal(await warning.count(), 0);
    await card.getByRole("button", { name: "Clear my ticks" }).click();
    await page.waitForFunction(k => localStorage.getItem(k) === null && !document.querySelector("section[aria-labelledby=check-in] input:checked"), TICKS);
    await card.getByRole("checkbox").first().check();
    // Another window has changed the plan and this page hasn't heard yet: nothing is overwritten, and the latest one shows.
    const newer = before.replace('"iphone"', '"ipad"');
    assert.notEqual(newer, before);
    await page.evaluate(v => localStorage.setItem("member:slices:v2", v), newer);
    await finish();
    await card.getByText("Your check-in wasn’t recorded. Check the latest plan before you try again.").waitFor();
    await page.getByText("because your household plan changed in another window").waitFor();
    assert.equal(await stored(), newer);
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input[type=checkbox]").length === 6);
    await page.evaluate(v => { localStorage.setItem("member:slices:v2", v); window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" })); }, before);
    // The ticks can't be cleared: the check-in still counts, and the page says which part failed.
    await page.evaluate(k => { const remove = Storage.prototype.removeItem; window.stuck = true;
      Storage.prototype.removeItem = function (key) { if (window.stuck && key === k) throw new Error("stuck"); return remove.call(this, key); }; }, TICKS);
    await finish();
    await card.getByText("Your check-in was recorded, but we couldn’t clear its ticks from this browser. Try clearing them again.").waitFor();
    await page.evaluate(() => { window.stuck = false; });
    await card.getByRole("button", { name: "Clear my ticks" }).click();
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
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
    await finish();
    await card.getByText(/The next one is on/).waitFor();
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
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
    await finish();
    await card.getByText("Check-in recorded. The next one is on 2 January 2028. It’s the longer yearly one. You can do it in stages.").waitFor();
    assert.equal(await page.locator("#check-in").textContent(), "Family check-in");
    await page.clock.setFixedTime(new Date("2028-01-03T18:00:00Z"));
    await page.evaluate(() => window.seed(["2027-04-04","2027-07-04","2027-10-03","2028-01-02"]));
    await page.reload();
    // An ordinary one, started early and set aside, keeps its ticks but doesn't reopen itself.
    await page.goto(origin + "/library/household#check-in");
    await card.getByRole("button", { name: "Start one now" }).click();
    await card.getByRole("checkbox").first().check();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input:checked").length === 1);
    assert.equal(await card.getByRole("checkbox").count(), 4);
    await picture("usual", card);
    await card.getByRole("button", { name: "Not now" }).click();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).open === false, TICKS);
    await page.reload();
    await card.getByRole("button", { name: "Start one now" }).waitFor();
    // Two real windows on one plan. Ticks made in both at once are all kept.
    const other = await context.newPage();
    await other.exposeFunction("testSession", () => ({ owner: "a", backup: btoa("a".repeat(32)), expires: Date.parse("2028-06-01") }));
    await other.route("**/*", route => route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await other.clock.install({ time: new Date("2028-01-02T18:00:00Z") });
    other.setDefaultTimeout(5000);
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(); }, TICKS);
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    await page.reload();
    await other.goto(origin + "/library/household#check-in");
    const there = other.locator("section", { has: other.locator("#check-in") });
    const ticked = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? "null")?.done ?? null, TICKS);
    await Promise.all([card.getByRole("checkbox").nth(0).check(), there.getByRole("checkbox").nth(3).check()]);
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? "null")?.done.length === 2, TICKS);
    await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=check-in] input:checked").length === 2);
    // The browser won't delete them: the page goes to the message and its button, at the top of the card.
    await page.evaluate(k => { const remove = Storage.prototype.removeItem; window.jammed = true;
      Storage.prototype.removeItem = function (key) { if (window.jammed && key === k) throw new Error("stuck"); return remove.call(this, key); }; }, TICKS);
    await card.getByRole("button", { name: "Clear my ticks" }).click();
    await seen("We couldn’t clear your ticks from this browser. Try clearing them again.");
    assert.equal((await ticked()).length, 2);
    await page.evaluate(() => { window.jammed = false; });
    // Finished here, but the ticks can't be deleted. The other window starts the next check-in and ticks a step.
    await page.evaluate(k => { const remove = Storage.prototype.removeItem; window.stuck = true;
      Storage.prototype.removeItem = function (key) { if (window.stuck && key === k) throw new Error("stuck"); return remove.call(this, key); }; }, TICKS);
    await finish();
    await card.getByText(/^Your check-in was recorded, but/).waitFor();
    await other.clock.setFixedTime(new Date("2028-01-03T18:00:00Z"));
    await other.reload();
    await there.getByRole("button", { name: "Start one now" }).click();
    assert.equal(await there.locator("input:checked").count(), 0, "finished ticks never come back");
    await there.getByRole("checkbox").nth(1).check();
    await other.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? "null")?.done.join() === "again", TICKS);
    await page.evaluate(() => { window.stuck = false; });
    await card.getByRole("button", { name: "Clear my ticks" }).first().click();
    await seen("Your ticks have changed in another window. We’ve kept the newer ticks. Check them before clearing anything.");
    assert.deepEqual(await ticked(), ["again"]);
    await fits(); await picture("newer-ticks", card);
    // An older window that hasn't heard its check-in is over saves nothing over the next one's ticks.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(); }, TICKS);
    await page.reload();
    await card.getByRole("checkbox").first().waitFor();
    await page.evaluate(k => {
      const slices = JSON.parse(localStorage.getItem("member:slices:v2"));
      slices["household-map"].checkIns.push("2028-01-02");
      localStorage.setItem("member:slices:v2", JSON.stringify(slices));
      localStorage.setItem(k, JSON.stringify({ v: 3, plan: slices["household-map"].people[0].k, rev: "1", since: "2028-01-02", first: false, day: "2028-01-02", open: true, done: ["ai"], kids: [] }));
    }, TICKS);
    await card.getByRole("checkbox").last().click();
    await seen("A newer check-in has started. We’ve kept its ticks. Check the latest check-in before trying again.");
    assert.deepEqual(await ticked(), ["ai"]);
    await fits(); await picture("newer-check-in", card);
    // The device's date goes back past the last check-in: finishing changes nothing and says why.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(["2027-10-03", "2028-01-01"]); }, TICKS);
    await page.clock.setFixedTime(new Date("2027-12-31T18:00:00Z"));
    await page.reload();
    await card.getByRole("button", { name: "Start one now" }).click();
    const dated = await stored();
    await finish();
    await card.getByText("Your last check-in is dated later than today. Check your device’s date and time before finishing. Your saved dates haven’t changed.").waitFor();
    assert.equal(await stored(), dated);
    await fits(); await picture("dated-later", card);
    // Finished on the day the plan was made, with ticks that won't delete: not offered again that day, and never carried over.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed([], "2027-12-31"); }, TICKS);
    await page.reload();
    await card.getByRole("button", { name: "Start one now" }).click();
    assert.equal(await card.getByText("Finishing today will change your next check-in date.").count(), 0);
    await card.getByRole("checkbox").first().check();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    const old = await page.evaluate(k => localStorage.getItem(k), TICKS);
    await finish();
    await card.getByText(/^Check-in recorded\./).waitFor();
    assert.equal(await card.getByRole("button", { name: "Start one now" }).count(), 0);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [TICKS, old]);
    await page.clock.setFixedTime(new Date("2028-01-01T18:00:00Z"));
    await page.reload();
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    await card.getByRole("button", { name: "Start one now" }).click();
    assert.equal(await card.locator("input:checked").count(), 0);
    // A step ticked the day after a check-in, then the device's date goes back a day: the steps don't open and can't be finished again.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(["2027-10-03", "2028-01-01"]); }, TICKS);
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    await page.reload();
    await card.getByRole("button", { name: "Start one now" }).click();
    await card.getByRole("checkbox").first().check();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    await page.clock.setFixedTime(new Date("2028-01-01T18:00:00Z"));
    await page.reload();
    await card.getByText(/^Last done 1 January 2028/).waitFor();
    assert.equal(await card.getByRole("checkbox").count(), 0);
    assert.equal(await card.getByRole("button", { name: "Finish check-in" }).count(), 0);
    // Set aside and opened again in one window: the ticks clear, and no other window is blamed.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(["2027-10-03", "2027-12-20"]); }, TICKS);
    await page.reload();
    const start = card.getByRole("button", { name: "Start one now" });
    await start.click();
    await card.getByRole("checkbox").first().check();
    await card.getByRole("button", { name: "Not now" }).click();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? "null")?.open === false, TICKS);
    await start.click();
    assert.equal(await card.locator("input:checked").count(), 1);
    await card.getByRole("button", { name: "Clear my ticks" }).click();
    await page.waitForFunction(k => localStorage.getItem(k) === null && !document.querySelector("section[aria-labelledby=check-in] input:checked"), TICKS);
    assert.equal(await card.getByRole("alert").count(), 0);
    // Old ticks that won't delete are reported. Days later on the same page the delete works, so the message goes with them.
    const jam = on => page.evaluate(([k, on]) => { const remove = window.remove ??= Storage.prototype.removeItem;
      Storage.prototype.removeItem = function (key) { if (on && key === k) throw new Error("stuck"); return remove.call(this, key); }; }, [TICKS, on]);
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ v: 3, plan: JSON.parse(localStorage.getItem("member:slices:v2"))["household-map"].people[0].k, rev: "1", since: "2027-12-20", first: false, day: "2027-11-01", open: true, done: ["ai"], kids: [] })), TICKS);
    await page.addInitScript(k => { if (!sessionStorage.getItem("jam")) return; const remove = window.remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function (key) { if (key === k) throw new Error("stuck"); return remove.call(this, key); }; }, TICKS);
    await page.evaluate(() => sessionStorage.setItem("jam", "1"));
    await page.reload();
    const stuck = card.getByText("We couldn’t clear your ticks from this browser. Try clearing them again.");
    await stuck.waitFor();
    await jam(false);
    await page.clock.setFixedTime(new Date("2028-01-04T18:00:00Z"));
    await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); });
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    await stuck.waitFor({ state: "detached" });
    await page.evaluate(() => sessionStorage.removeItem("jam"));
    // The second window would delete them itself, so it closes first.
    await other.close();
    // Ticks that wouldn't go with their plan aren't picked up by one made the same day.
    await page.evaluate(() => window.seed([], "2028-01-04"));
    await page.reload();
    await start.click();
    await card.getByRole("checkbox").first().check();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    await jam(true);
    await page.evaluate(() => { localStorage.setItem("member:slices:v2", "{}"); window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" })); });
    await page.getByText("We couldn’t clear your ticks from this browser. Try clearing them again.").waitFor();
    await jam(false);
    await page.evaluate(() => window.seed([], "2028-01-04"));
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    await start.click();
    assert.equal(await card.locator("input:checked").count(), 0);
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    // Ticks dated later than this device's day: said once, and neither shown nor touched until the dates agree.
    await page.evaluate(k => { localStorage.removeItem(k); window.seed(["2027-10-03", "2027-12-20"]); }, TICKS);
    await page.clock.setFixedTime(new Date("2028-01-06T18:00:00Z"));
    await page.reload();
    await start.click();
    await card.getByRole("checkbox").first().check();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    const ahead = await page.evaluate(k => localStorage.getItem(k), TICKS);
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    await page.reload();
    await start.click();
    await card.getByText("Your saved ticks are dated later than today, so we’ve left them alone. Check your device’s date and time. If they’re right, you can clear these ticks.").waitFor();
    assert.equal(await card.getByRole("checkbox").count(), 0);
    await fits(); await picture("ticks-ahead", card);
    assert.equal(await page.evaluate(k => localStorage.getItem(k), TICKS), ahead);
    await page.clock.setFixedTime(new Date("2028-01-06T18:00:00Z"));
    await page.reload();
    await card.locator("input:checked").waitFor();
    // While one step is still being saved it can't be changed again, and the check-in can't be finished.
    await page.evaluate(k => { navigator.locks.request(k, () => new Promise(done => { window.letGo = done; })); }, TICKS);
    const slow = card.getByRole("checkbox").nth(1);
    await slow.click();
    await slow.click({ force: true });
    assert.equal(await slow.isChecked(), true);
    assert.equal(await slow.getAttribute("aria-disabled"), "true");
    assert.equal(await card.getByRole("button", { name: "Finish check-in" }).isDisabled(), true);
    // Going to another app and back puts the card up again. It still knows the save isn't over.
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForTimeout(300);
    assert.equal(await slow.isChecked(), true);
    assert.equal(await card.getByRole("button", { name: "Finish check-in" }).isDisabled(), true);
    await page.evaluate(() => window.letGo());
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).done.length === 2, TICKS);
    await page.waitForFunction(() => !document.querySelector("#check-in-finish").disabled);
    assert.equal(await slow.isChecked(), true);
    // If the date was wrong when they were ticked, the adult can clear them.
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    await page.reload();
    await start.click();
    await card.getByRole("button", { name: "Clear my ticks" }).click();
    await card.getByRole("checkbox").first().waitFor();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), TICKS), null);
    // Another child with a phone in place of the one whose phone was reviewed: that step is asked again.
    await page.clock.setFixedTime(new Date("2028-01-02T18:00:00Z"));
    await page.evaluate(() => window.seed());
    await page.reload();
    const phoneStep = card.getByRole("checkbox", { name: /Review phone settings/ });
    await phoneStep.check();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? "null")?.kids.length === 1, TICKS);
    await page.evaluate(() => {
      const slices = JSON.parse(localStorage.getItem("member:slices:v2"));
      slices["household-map"].people.at(-1).k = "another1";
      localStorage.setItem("member:slices:v2", JSON.stringify(slices));
    });
    await page.reload();
    await card.getByText("The children with phones have changed. Review this step again.").waitFor();
    assert.equal(await phoneStep.isChecked(), false);
    await fits(); await picture("other-child", card);
    await phoneStep.check();
    await card.getByText("The children with phones have changed. Review this step again.").waitFor({ state: "detached" });
    await page.evaluate(k => localStorage.removeItem(k), TICKS);
    await page.clock.setFixedTime(new Date("2028-01-03T18:00:00Z"));
    // Clearing the map takes the ticks with it, from this page's button or anywhere else that removes the map.
    const tickAgain = async () => {
      await page.evaluate(() => window.seed());
      await card.getByRole("checkbox").first().check();
      await page.waitForFunction(k => localStorage.getItem(k) !== null, TICKS);
    };
    const ticksGone = () => page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    await tickAgain();
    await page.getByRole("button", { name: "Clear the map from this browser" }).click();
    await page.getByRole("button", { name: "Clear the map", exact: true }).click();
    await ticksGone();
    // The same while another tab is still changing the household: nothing goes, or is called finished, until it has happened.
    const HOUSEHOLD = "keepwise-household";
    const hold = () => page.evaluate(k => new Promise(held => { navigator.locks.request(k, () => new Promise(done => { window.letGo = done; held(); })); }), HOUSEHOLD);
    await tickAgain();
    await hold();
    await page.getByRole("button", { name: "Clear the map from this browser" }).click();
    await page.getByRole("button", { name: "Clear the map", exact: true }).click();
    await page.waitForTimeout(300);
    assert.notEqual(await page.evaluate(k => localStorage.getItem(k), TICKS), null);
    await page.evaluate(() => window.letGo());
    await ticksGone();
    await tickAgain();
    await hold();
    await card.getByRole("button", { name: "Finish check-in" }).click();
    await card.getByRole("button", { name: "Finish anyway" }).click();
    await page.waitForTimeout(300);
    assert.equal(await card.getByText(/^Check-in recorded\./).count(), 0);
    assert.notEqual(await page.evaluate(k => localStorage.getItem(k), TICKS), null);
    await page.evaluate(() => window.letGo());
    await card.getByText(/^Check-in recorded\./).waitFor();
    await ticksGone();
    await tickAgain();
    await page.evaluate(() => { localStorage.removeItem("member:slices:v2"); window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" })); });
    await ticksGone();
    await tickAgain();
    // Signing out takes them too, and so does another adult signing in on this browser.
    // They go when the server says that sign-out is done, not before: one still on its way clears nothing.
    const here = page.url();
    const { press, adult: leaver } = await page.evaluate(() => window.beginSignOut());
    adult = null;
    await page.reload();
    await page.waitForTimeout(300);
    assert.notEqual(await page.evaluate(k => localStorage.getItem(k), TICKS), null);
    await page.goto(`${origin}/sign-in?${new URLSearchParams({ signed_out: "1", press, adult: leaver })}`);
    await ticksGone();
    adult = "a";
    await page.goto(here);
    await page.waitForFunction(() => !!window.seed && localStorage.getItem("keepwise:member-owner:v1") !== null);
    await tickAgain();
    adult = "b";
    await page.reload();
    await page.waitForFunction(k => localStorage.getItem(k) === null, TICKS);
    // A browser whose windows can't take turns: the steps without ticks, nothing stored, and finishing works.
    const older = await browser.newContext({ timezoneId: "Europe/London", viewport: { width, height: 812 }, colorScheme });
    const plain = await older.newPage();
    plain.setDefaultTimeout(5000);
    await plain.addInitScript(() => { Object.defineProperty(Navigator.prototype, "locks", { value: undefined }); });
    await plain.exposeFunction("testSession", () => ({ owner: "a", backup: btoa("a".repeat(32)), expires: Date.parse("2028-06-01") }));
    await plain.route("**/*", route => route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await plain.clock.install({ time: new Date("2028-01-02T18:00:00Z") });
    await plain.goto(origin + "/library/household#check-in");
    await plain.waitForFunction(() => !!window.seed && localStorage.getItem("keepwise:member-owner:v1") !== null);
    await plain.evaluate(() => window.seed());
    const without = plain.locator("section", { has: plain.locator("#check-in") });
    await without.getByRole("button", { name: "Finish check-in" }).waitFor();
    assert.equal(await without.getByRole("checkbox").count(), 0);
    assert.equal(await without.getByText("You can tick each step").count(), 0);
    if (shots) await without.screenshot({ path: `${shots}/no-ticks-${width}-${colorScheme}.png` });
    await without.getByRole("button", { name: "Finish check-in" }).click();
    await without.getByText(/^Check-in recorded\./).waitFor();
    assert.equal(await plain.evaluate(k => localStorage.getItem(k), TICKS), null);
    await older.close();
    // With the wording not approved: no ticks, the earlier words, and "Not now" sets aside steps opened by an age group alone.
    shown = closed;
    await page.goto(origin + "/library/household");
    await page.evaluate(() => window.seed(["2027-10-03", "2028-01-02"]));
    await card.getByText("Four steps.").waitFor();
    assert.equal(await card.getByRole("checkbox").count(), 0);
    await card.getByRole("button", { name: "Not now" }).click();
    await card.getByRole("button", { name: "Start one now" }).waitFor();
    assert.equal(await card.getByText("Four steps.").count(), 0);
    // Another tab changes the plan while this one waits to save: the change is refused, and the page still says so.
    await card.getByRole("button", { name: "Start one now" }).click();
    await hold();
    await card.getByRole("button", { name: /done our check-in/ }).click();
    await page.evaluate(() => {
      const slices = JSON.parse(localStorage.getItem("member:slices:v2"));
      slices["household-map"].people.at(-1).k = "another2";
      localStorage.setItem("member:slices:v2", JSON.stringify(slices));
      window.letGo();
    });
    await page.getByText("Could not save this choice. Your saved choices were not replaced.").waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`yearly check-in ok at ${width} ${colorScheme}`);
  }
} finally { await browser.close(); }
