// Browser walk of an academy activity: the practice round in the course player, the mission, and marking it done.
// Fictional household map only; intercepted origin, nothing leaves the browser.
// Run: node tests/academy/browser.mjs [screenshot-dir]  (set PLAYWRIGHT_CHROMIUM_EXECUTABLE if Chromium isn't found)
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
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "academy",
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "var process = { env: {} };" },
  jsx: "automatic",
  stdin: { resolveDir: root, loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { SessionPlayer } from "./components/course/SessionPlayer";
    import { SessionData, summaries } from "./components/course/SessionData";
    import { AcademyStatus, ActivityDone } from "./components/academy/AcademyProgress";
    import { PaperActivity } from "./components/academy/PaperActivity";
    import { TRACKS, activityRoute, findActivity, trackSummary } from "./lib/academy/tracks";
    import styles from "./components/academy/academy.module.css";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    const { track, activity } = findActivity("11-12", "free-skins");
    const route = activityRoute(track, activity);
    createRoot(document.querySelector("#app")).render(<div className={styles.stack}>
      <AcademyStatus baseSchema={baseSchema} tracks={location.hash === "#closed" ? [] : TRACKS.map(trackSummary)} />
      <p className={styles.lede}>{activity.summary}</p>
      <SessionData id="activity-data" routes={[route]} />
      <SessionPlayer sessionId="academy-11-12-free-skins" routes={summaries([route])} paperHref="#on-paper" dataId="activity-data" />
      <section id="mission" className={styles.glass} aria-labelledby="mission-title">
        <h2 id="mission-title" className={styles.h2}>Mission: {activity.mission.title}</h2>
        <ol className={styles.steps}>{activity.mission.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </section>
      <ActivityDone baseSchema={baseSchema} track={track.id} activity={activity.id} />
      <PaperActivity title={activity.title} steps={activity.practice} />
    </div>);
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
const site = ["tokens", "brand", "globals"].map((f) => readFileSync(`${root}/app/${f}.css`, "utf8").replace(/@tailwind[^;]*;/g, "")).join("\n");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const html = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Academy</title>
<style>${site}\n${css}</style><body><main class="section"><div class="container narrow"><h1 class="page-title">The “free skins” offer</h1><div id="app"></div></div></main><script>${script}</script>`;
const map = { version: 1, madeOn: "2026-11-01", shared: [], checkIns: [], people: [
  { id: "p1", role: "you", devices: [], apps: [], ai: [], account: "apple", recovery: "self", checksWith: "unsure" },
  { id: "p2", role: "child", ageBand: "11-12", bandOn: "2026-11-01", devices: [], apps: [], ai: [], account: "apple", recovery: "p1", checksWith: "p1" },
] };

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  for (const [name, viewport, scheme] of [["phone", { width: 375, height: 800 }, "light"], ["desktop", { width: 1280, height: 900 }, "dark"]]) {
    const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: shots ? 2 : 1 });
    const outside = [];
    await context.route("**/*", (route) => route.request().url().startsWith(`${origin}/`)
      ? route.fulfill({ contentType: "text/html", body: html })
      : (outside.push(route.request().url()), route.abort()));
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

    await page.goto(`${origin}/`);
    await page.getByText(/Pick the track for each child’s age/).waitFor();
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0, "a fresh browser stores nothing until someone opts in");
    await page.evaluate((m) => localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": m })), map);
    await page.reload();
    await page.getByText("From your household map:").waitFor();
    await page.getByRole("link", { name: "Ages 11 to 12" }).waitFor();
    await axe("start");
    await shot("1-start");

    // Play the round: a wrong answer rewinds, the right one moves on.
    await page.getByRole("button", { name: /^Start/ }).click();
    await page.getByRole("heading", { name: "A trading site" }).waitFor();
    await page.getByRole("button", { name: "Close it, and look for swaps in the game itself" }).click();
    await page.waitForTimeout(300);
    await axe("choice");
    await shot("2-choice");

    assert.equal(await page.evaluate(() => localStorage.getItem("member:slices:v2")).then((s) => Object.keys(JSON.parse(s)).join()), "household-map",
      "playing stores nothing");
    await page.getByRole("button", { name: "Mark this activity done" }).click();
    await page.getByText(/^Done on /).waitFor();
    // The mark shows at once, but the save waits its turn for the household lock. Each stored check waits for the save.
    const stored = (has) => page.waitForFunction((has) => ("academy-progress" in JSON.parse(localStorage.getItem("member:slices:v2"))) === has, has);
    await stored(true);
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")));
    assert.deepEqual(Object.keys(saved["academy-progress"].done), ["11-12/free-skins"]);
    assert.deepEqual(saved["household-map"], map, "the household map is never changed");
    await page.reload();
    await page.getByText(/Done so far: Ages 11 to 12, 1 of 6/).waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByRole("button", { name: "Mark this activity done" }).waitFor();
    await stored(false);
    const afterUndo = JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")));
    assert.deepEqual(Object.keys(afterUndo), ["household-map"], "Undo of the only activity removes academy progress");
    // Clear academy progress removes every mark at once.
    await page.getByRole("button", { name: "Mark this activity done" }).click();
    await stored(true);
    await page.getByRole("button", { name: "Clear academy progress" }).click();
    await page.getByRole("button", { name: "Yes, clear all academy progress" }).click();
    await page.getByText("Academy progress cleared from this browser.").waitFor();
    assert.deepEqual(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem("member:slices:v2")))), ["household-map"]);
    await axe("after");
    // With its lesson and age closed again, a saved mark can still be cleared.
    await page.getByRole("button", { name: "Mark this activity done" }).click();
    await stored(true);
    await page.goto(`${origin}/#closed`);
    await page.reload();
    await page.getByRole("button", { name: "Clear academy progress" }).click();
    assert.equal(await page.getByText(/^Done so far/).count(), 0);
    await page.getByRole("button", { name: "Yes, clear all academy progress" }).click();
    await page.getByText("Academy progress cleared from this browser.").waitFor();
    await stored(false);

    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`academy walk passed at ${name} (${scheme})`);
  }
} finally {
  await browser.close();
}
