// Backs the lines "Your practice answers aren't saved" and "Your choices aren't saved or sent". In a real browser it plays
// every lesson, longer session, practice story and "Look closer" age, and fails if anything is written to storage or
// cookies, or leaves the page. It presses every answer, but one right answer per lesson question, as that closes the rest.
// Run: node tests/academy/answers-not-saved.mjs  (set PLAYWRIGHT_CHROMIUM_EXECUTABLE if Chromium isn't found)
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const origin = "https://fictional-household.test";
const stories = readdirSync(`${root}/content/academy/sims`).filter((name) => name.endsWith(".json"));

const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' }, banner: { js: "var process = { env: {} };" }, jsx: "automatic",
  stdin: { resolveDir: root, loader: "tsx", contents: `
    import React from "react";
    import { flushSync } from "react-dom";
    import { createRoot } from "react-dom/client";
    import { SessionPlayer } from "./components/course/SessionPlayer";
    import { SessionData, summaries } from "./components/course/SessionData";
    import { LookCloser } from "./components/academy/LookCloser";
    import { SimulationPlayer } from "./features/academy/sim/ui/player";
    import { prepareSimulation } from "./features/academy/sim/ui/records";
    import { ADVANCED_TRACKS, sessionRoute } from "./lib/academy/advanced";
    import { cardTracks } from "./lib/academy/look-closer";
    import { TRACKS, activityRoute } from "./lib/academy/tracks";
    ${stories.map((name, i) => `import story${i} from "./content/academy/sims/${name}";`).join("\n")}
    const lesson = (name, route) => ({ name, kind: "lesson", steps: route.steps, view: <>
      <SessionData id="data" routes={[route]} />
      <SessionPlayer sessionId={name} routes={summaries([route])} paperHref="#on-paper" dataId="data" /></> });
    window.items = [
      ...TRACKS.flatMap((t) => t.activities.map((a) => lesson(\`academy-\${t.id}-\${a.id}\`, activityRoute(t, a)))),
      ...ADVANCED_TRACKS.flatMap((t) => t.sessions.map((s) => lesson(\`advanced-\${t.id}-\${s.id}\`, sessionRoute(t, s)))),
      ...[${stories.map((_, i) => `story${i}`).join(", ")}].filter((story) => prepareSimulation(story)).map((story) => ({
        name: story.content.id, kind: "story", start: story.startNodeId, nodes: story.nodes,
        view: <SimulationPlayer options={[{ label: "", simulation: story, together: true }]} /> })),
      ...cardTracks(TRACKS).map((t) => ({ name: "look-closer-" + t.id, kind: "cards", age: t.name, view: <LookCloser tracks={cardTracks(TRACKS)} /> })),
    ];
    let mounted;
    window.show = (i) => {
      mounted?.unmount();
      const host = document.querySelector("#app");
      host.replaceChildren();
      mounted = createRoot(host);
      flushSync(() => mounted.render(window.items[i].view));
    };
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;

/** Runs in the page before any other script: every way a page can keep or send something is written down. */
function watch() {
  window.kept = [];
  const note = (owner, name) => {
    const original = owner[name];
    owner[name] = function (...args) { window.kept.push(`${name} ${String(args[0]).slice(0, 80)}`); return original.apply(this, args); };
  };
  for (const name of ["setItem", "removeItem", "clear"]) note(Storage.prototype, name);
  note(IDBFactory.prototype, "open");
  note(window, "fetch");
  note(XMLHttpRequest.prototype, "send");
  note(Navigator.prototype, "sendBeacon");
  note(WebSocket.prototype, "send");
  note(History.prototype, "pushState");
  note(History.prototype, "replaceState");
  if (window.caches) note(CacheStorage.prototype, "open");
  const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
  Object.defineProperty(document, "cookie", { get() { return cookie.get.call(this); }, set(v) { window.kept.push(`cookie ${v}`); cookie.set.call(this, v); } });
}

/** Runs in the page: plays one item by its own buttons and returns how many answers were pressed. */
async function play(i) {
  const item = window.items[i];
  const app = document.querySelector("#app");
  const wait = () => new Promise((done) => setTimeout(done, 0));
  const find = (test) => [...app.querySelectorAll("button")].find((b) => !b.disabled && test(b.textContent.trim()));
  const press = async (test, what) => {
    const button = find(test);
    if (!button) throw new Error(`${item.name}: no button for ${what}`);
    button.click();
    await wait();
  };
  const is = (text) => (label) => label === text;
  let answers = 0;
  window.show(i);
  await wait();

  if (item.kind === "lesson") {
    await press((t) => t.startsWith("Start"), "Start");
    for (const step of item.steps) {
      if (step.kind === "end") break;
      if (step.kind === "say") await press(is("Show an example"), "the example");
      const options = step.options ?? step.contacts;
      if (options) {
        // The answers that move on come last, because they close the others.
        for (const option of [...options].sort((a, b) => Number(a.outcome === "next") - Number(b.outcome === "next"))) {
          if (option.outcome === "next" && find(is("Continue"))) continue;
          const label = option.playerLabel ?? option.label;
          await press((t) => t === label || (step.kind === "contacts" && t.endsWith(label)), label);
          answers++;
        }
      } else if (!["read", "say"].includes(step.kind)) throw new Error(`${item.name}: no way to play a ${step.kind} step`);
      await press(is("Continue"), "Continue");
    }
    if (!find(is("Play again"))) throw new Error(`${item.name}: didn't reach the end`);
  } else if (item.kind === "story") {
    // One path at a time from the start, until every choice in every scene has been pressed.
    const nodes = new Map(item.nodes.map((node) => [node.id, node]));
    const start = () => app.querySelector("button");
    const paths = [];
    const seen = new Set();
    const first = item.start;
    const queue = [[first, []]];
    while (queue.length) {
      const [id, path] = queue.shift();
      for (const choice of nodes.get(id).choices) {
        paths.push([...path, choice.text]);
        if (!seen.has(choice.nextNodeId)) { seen.add(choice.nextNodeId); queue.push([choice.nextNodeId, [...path, choice.text]]); }
      }
    }
    for (const path of paths) {
      window.show(i); // Afresh each time, because some stories limit a second go.
      await wait();
      start().click();
      await wait();
      for (const text of path) {
        await press(is(text.trim()), text);
        answers++;
        await press(is("Continue"), "Continue");
      }
      const stop = find(is("Stop"));
      if (stop) {
        stop.click();
        await wait();
        if (!app.textContent.includes("Your choices have been cleared.")) throw new Error(`${item.name}: stopping didn't clear`);
      }
    }
  } else {
    await press(is(item.age), item.age);
    while (!find(is("Play another round"))) {
      const before = app.querySelector("#look-closer-card").textContent;
      for (const button of [...app.querySelectorAll("ul:last-of-type button[aria-pressed]")].slice(-6)) {
        if (button.closest("fieldset")) continue;
        button.click();
        await wait();
        answers++;
        const next = find((t) => t === "Next card" || t === "Finish the round");
        if (next) { next.click(); await wait(); break; }
      }
      if (!find(is("Play another round")) && app.querySelector("#look-closer-card").textContent === before) throw new Error(`${item.name}: stuck on “${before}”`);
    }
  }
  return answers;
}

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  const context = await browser.newContext();
  const outside = [];
  await context.route("**/*", (route) => route.request().url() === `${origin}/`
    ? route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Academy</title><body><div id="app"></div><script>${script.replaceAll("</script", "<\\/script")}</script>` })
    : (outside.push(route.request().url()), route.abort()));
  await context.addInitScript(watch);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${origin}/`);

  // The watcher itself has to work, or an empty list would prove nothing.
  await page.evaluate(() => { localStorage.setItem("probe", "1"); localStorage.removeItem("probe"); document.cookie = "probe=1; max-age=0"; });
  assert.deepEqual(await page.evaluate(() => window.kept.splice(0)), ["setItem probe", "removeItem probe", "cookie probe=1; max-age=0"]);

  const totals = {};
  const count = await page.evaluate(() => window.items.length);
  for (let i = 0; i < count; i++) {
    const { name, kind } = await page.evaluate((n) => ({ name: window.items[n].name, kind: window.items[n].kind }), i);
    const answers = await page.evaluate(play, i);
    assert.ok(answers > 0, `${name}: no answers pressed`);
    assert.deepEqual(await page.evaluate(() => window.kept), [], `${name} kept or sent something`);
    totals[kind] ??= { items: 0, answers: 0 };
    totals[kind].items++;
    totals[kind].answers += answers;
  }
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0, "nothing is stored after every answer");
  assert.deepEqual(await context.cookies(), []);
  assert.deepEqual(outside.filter((url) => !url.endsWith("/favicon.ico")), []);
  assert.deepEqual(errors, []);
  console.log("nothing saved or sent:", JSON.stringify(totals));
} finally {
  await browser.close();
}
