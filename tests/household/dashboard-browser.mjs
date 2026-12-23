// Synthetic, intercepted origin only. Exercise the post-review layout without flipping any build flag.
// Run with node tests/household/dashboard-browser.mjs (Chromium and python3 with pypdf).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";
import { chromium } from "playwright-core";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

const origin = "https://fictional-household.test";
// Today's open groups, as an ordinary build has them; WALK_OPEN adds groups still waiting for Ben (household-page).
const groups = [dashboardApprovals(), process.env.WALK_OPEN ?? ""].filter(Boolean).join(",");
const folded = groups.split(",").includes("household-page");
console.log(`Groups: ${groups}`);
await generateCapabilityIndex(); // Not committed, so a fresh checkout has none.
const { outputFiles } = await build({
  bundle: true, outdir: "out", write: false, loader: { ".module.css": "local-css" },
  // The design pictures are served files, not modules (public/images).
  external: ["/images/*", "/fonts/*"],
  define: { "process.env.NODE_ENV": '"production"', "process.env.KEEPWISE_RELEASE": '"r1"',
    "process.env.KEEPWISE_DASHBOARD_COPY": JSON.stringify(groups) },
  banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { HouseholdApp } from "./components/household/HouseholdApp";
    import { HouseholdGlance } from "./components/household/HouseholdGlance";
    import { startMap, tagEveryone, splitHousehold } from "./lib/household/state";
    import { readBackup } from "./lib/member/browser";
    import { sliceReaders } from "./features/_shell/generated-state";
    import { HouseholdWithSlices } from "./features/household-data/ui/household-with-slices";
    import { apps, pairings, steps } from "./lib/first-phone/facts";
    import { setAnswers } from "./lib/first-phone/browser";
    const baseSchema = { lessonKeys: ["example:0"], tools: [{id:"example", fields:[]}], practice: [], phoneStepKeys: [] };
    window.backup = () => readBackup({...baseSchema, sliceReaders});
    window.seed = (n = 3) => {
      const map = tagEveryone(splitHousehold(startMap({adults: n > 1 ? ["partner"] : [], children: Array(Math.max(n-2,0)).fill("11-12"), older: []}, "2026-12-09"))[0]);
      map.times = {school:"19:00",weekend:"21:00"};
      if(n > 2) Object.assign(map.people[2], { devices: ["iphone","switch","xbox"], trusted: ["p2"], routine: {weekend:"22:30"} });
      setAnswers({ageBand:"11-12", childPhone:"iphone", parentPhone:"android", apps:[]},true);
      localStorage.setItem("member:choices:v1", JSON.stringify({version:1,lessons:{"example:0":"2026-12-09"},tools:{example:{}},practice:{}}));
      localStorage.setItem("member:slices:v2", JSON.stringify({"household-map":map}));
      window.dispatchEvent(new StorageEvent("storage", {key:"member:slices:v2"}));
    };
    const page = (checkAction, schema) => <BrowserGate checkAction={checkAction}>
      {location.pathname === "/library" ? <HouseholdGlance baseSchema={schema} /> :
        <><HouseholdApp baseSchema={schema} syncPaused childCard />
        <HouseholdWithSlices schema={schema} facts={{apps,pairings,steps}}
          courses={[{id:"example",title:"Adult lessons",lessons:[{title:"Adult example"}]}]}
          tools={[{id:"example", title:"Adult worksheet"}]} /></>}
    </BrowserGate>;
    const root = createRoot(document.querySelector("main"));
    root.render(page(window.testSession, baseSchema));
    // What a route refresh does (router.refresh, or a server action that sets a cookie): the same page again, with a new
    // copy of the server's check and of the schema. Counts the checks, so the walk can see the page wasn't locked again.
    window.checks = 0;
    window.refresh = () => root.render(page(() => { window.checks++; return window.testSession(); }, { ...baseSchema }));
  ` },
});
const css = ["tokens","brand","globals"].map(name => readFileSync("app/" + name + ".css", "utf8")).join("\n");
const html = `<!doctype html><html lang="en-GB"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${css}\n${outputFiles.find(f => f.path.endsWith(".css")).text}</style>
<body><header>Adult navigation</header><main class="container"></main>
<script>${outputFiles.find(f => f.path.endsWith(".js")).text}</script></body></html>`;
if (process.argv.includes("--bundle-only")) {
  assert.ok(html.includes("Adult worksheet"));
  console.log("Synthetic dashboard bundle built in memory");
  process.exit(0);
}
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try {
  const page = await browser.newPage({timezoneId:"Europe/London"});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const account = () => ({owner:adult, backup:btoa(adult.repeat(32)), expires:Date.parse("2026-12-15")});
  let adult = "a";
  await page.exposeFunction("testSession", account);
  await page.clock.install({time:new Date("2026-12-10T23:59:00Z")});
  await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/library")
    ? route.fulfill({contentType:"text/html",body:html}) : route.abort());
  const home = origin + "/library";
  const household = home + "/household";
  const focus = id => page.waitForFunction(id => document.activeElement.id === id, id);
  const seed = n => page.evaluate(n => window.seed(n), n);
  await page.goto(home);
  await page.getByText("Create a map to set phone times").waitFor();
  await seed(3);
  await page.getByRole("heading", {name:/7 pm\. ?Phones away\./}).waitFor();
  // A route refresh on Today (a lesson or practice answer saved, then Today) kept the plan, with no read error.
  await page.evaluate(() => window.refresh());
  await page.waitForTimeout(300);
  assert.doesNotMatch(await page.locator("main").innerText(), /couldn’t read the saved plan/);
  await page.getByRole("heading", {name:/7 pm\. ?Phones away\./}).waitFor();
  assert.equal(await page.evaluate(() => window.checks), 0);
  await page.clock.fastForward(61000);
  await page.getByRole("heading", {name:/9 pm\. ?Phones away\./}).waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /22:30|10\.30 pm/);
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.backup())), /trusted|routine/);
  assert.match(await page.evaluate(() => localStorage.getItem("member:slices:v2")), /trusted/);
  for (const n of [1,8]) {
    await seed(n);
    await page.waitForFunction(n => document.querySelectorAll("main h3").length === n, n);
    for (const width of [375,1280]) {
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(() => document.querySelector("main").scrollWidth <= innerWidth));
    }
  }
  await seed(3);
  for (const id of ["this-week","routines","the-map","child-cards"]) {
    await page.goto(household + "#" + id);
    await focus(id);
    await page.reload();
    await focus(id);
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => document.activeElement.matches("button,a,select")));
    if (id === "routines") {
      for (const width of [188,320,375,1280]) for (const scheme of ["light","dark"]) {
        await page.setViewportSize({width,height:850});
        await page.emulateMedia({colorScheme:scheme, forcedColors:width===320 ? "active":"none"});
        const controls = page.getByRole("group",{name:"Family phone times"}).locator("select");
        assert.equal(await controls.count(),4);
        assert.ok(await controls.evaluateAll(nodes => nodes.every(n => n.clientWidth >= 76 && n.getBoundingClientRect().right <= innerWidth)), width + scheme);
      }
      await page.getByRole("combobox",{name:"Family phone times · School nights"}).focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(() => document.activeElement.value),"19:00");
    }
    await page.goto(home);
  }
  await page.goto(household + "#child-cards");
  const opener = page.locator("#open-p3");
  await page.getByText(/Adult lessons: Adult example/).waitFor();
  await page.getByText("Adult worksheet").waitFor();
  await page.getByText(/Your set-up and conversation steps/).waitFor();
  await opener.click();
  await focus("child-title");
  const sheet = async () => execFileSync("python3", ["-c", [
    "import io,sys,pypdf",
    "pages=pypdf.PdfReader(io.BytesIO(sys.stdin.buffer.read())).pages",
    "assert len(pages)==1, len(pages)",
    "print(' '.join(p.extract_text() for p in pages))",
  ].join("\n")], {input: await page.pdf({format:"A4"}),encoding:"utf8"});
  const before = await sheet();
  assert.match(before, /grown-up you trust/);
  assert.match(before, /copy or share pictures/);
  assert.doesNotMatch(before, /Adult|Download|lesson|Mark done|Print this card|22:30|Partner|iPhone/i);
  await page.getByText("Someone is being mean to me").click();
  await page.getByText("A new app or game").click();
  assert.equal(await sheet(), before);
  await page.getByText("Back to the household").click();
  await focus("open-p3");
  await page.getByRole("button",{name:"Edit Your child"}).click();
  assert.ok(await page.evaluate(() => document.activeElement.matches("select")));
  // Folded (household-page), the adult's download sits in a closed fold. Open it, so the card below has a showing,
  // readable control to shut out.
  const downloadName = folded ? "Download your saved plan" : "Download household JSON";
  const download = page.getByRole("button",{name:downloadName});
  const cdp = await page.context().newCDPSession(page);
  const readable = async () => (await cdp.send("Accessibility.getFullAXTree")).nodes.filter(n => !n.ignored).map(n => n.name?.value);
  if (folded) await page.locator("#keep-a-copy > summary").click();
  await download.waitFor();
  assert.ok((await readable()).includes(downloadName));
  await opener.click();
  await page.getByText("Someone is being mean to me").click();
  await seed(3);
  await page.getByText("Open your household", {exact:true}).waitFor();
  assert.equal(await page.locator("dialog [aria-pressed]").count(),0);
  // The adult's controls stay on the page behind the closed card. Nothing there can be tapped, focused or
  // read by a screen reader (getByRole doesn't leave out content behind a modal, so ask the browser itself).
  if (folded) assert.equal(await page.locator("#keep-a-copy").evaluate(fold => fold.open),true);
  assert.equal(await download.count(),1);
  assert.equal(await page.locator("dialog:modal").count(),1);
  assert.equal(await download.evaluate(button => {
    button.focus();
    button.scrollIntoView();
    const { left, top, width, height } = button.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return document.activeElement === button || button.contains(hit);
  }),false);
  const read = await readable();
  assert.ok(read.includes("Open your household"));
  assert.ok(!read.includes(downloadName));
  await page.goto(home);
  await page.evaluate(() => {
    localStorage.setItem("member:slices:v2","bad");
    window.dispatchEvent(new StorageEvent("storage",{key:"member:slices:v2"}));
  });
  await page.getByText(/couldn’t read the saved plan/).waitFor();
  assert.equal(await page.locator("main h3").count(),0);
  await seed(3);
  await page.getByText(/Phone times now/).waitFor();
  await page.evaluate(() => {
    Storage.prototype.getItem = () => {throw new Error("blocked")};
    window.dispatchEvent(new StorageEvent("storage",{key:"member:slices:v2"}));
  });
  await page.getByText(/couldn’t read the saved plan/).waitFor();
  assert.equal(await page.locator("main h3").count(),0);
  adult = "b";
  await page.reload();
  await page.getByText("Create a map to set phone times").waitFor();
  assert.equal(await page.locator("main h3").count(),0);
  // A paused, enrolled profile must choose a viewer before a deep link can resolve.
  await seed(3);
  await page.getByText(/Phone times now/).waitFor();
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("keepwise-sync", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("device");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("device", "readwrite");
      const map = JSON.parse(localStorage.getItem("member:slices:v2"))["household-map"];
      tx.objectStore("device").put({device:"synthetic",key:true,household:"synthetic",epoch:1,version:1,
        base:{map,marks:{version:1,marks:{}}},viewer:null,viewerChosen:false}, "me");
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        db.close();
        window.dispatchEvent(new Event("keepwise:sync-viewer"));
        resolve();
      };
    };
  }));
  // Sharing is held off in this build (lib/sync/held.ts), so the dashboard never mentions it, even for a profile left mid-way.
  await page.getByRole("link", {name:"Open your household", exact:true}).waitFor();
  assert.equal(await page.getByText("Open Household to finish setting up sharing").count(),0);
  assert.equal(await page.locator("main h3").count(),0);
  await page.goto(household + "#routines");
  await page.getByLabel("I am", {exact:true}).selectOption("p2");
  await focus("routines");
  await page.getByText(/Household sharing is paused/).waitFor();
  await page.getByRole("button", {name:/Edit Your child/i}).click();
  await page.getByRole("button", {name:"Remove from the map"}).click();
  await focus("the-map");
  assert.deepEqual(errors, []);
  console.log("Dashboard, account, storage, focus, reflow, midnight and both child PDFs passed");
} finally { await browser.close(); }
