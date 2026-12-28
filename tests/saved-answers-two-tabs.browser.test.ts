import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { INCIDENT_KEYS } from "../features/something-happened/key";
import { STORAGE_KEY, serialiseKeptChoices, type FirstPhoneChoices } from "../lib/first-phone/choices";
import { SLICE, startMap } from "../lib/household/state";
import { storeHousehold } from "../lib/household/store";
import { HOUSEHOLD_LOCK } from "../lib/household/lock";
import { getMemberSchema } from "../lib/member/content";
import { MEMBER_KEY, MEMBER_SLICES_KEY } from "../lib/member/state";

// Two tabs of one browser on the same saved answers (Astra Q18). A real browser, because the storage events, and the locks
// are what is being tested.
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const root = fileURLToPath(new URL("..", import.meta.url));
const nextReact: Plugin = { name: "next-react", setup(b) {
  b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: createRequire(root + "package.json").resolve("next/dist/compiled/" + args.path) }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "stub" }));
  // The full version, for when keeping answers is switched on.
  b.onLoad({ filter: /first-phone\/keep-switch\.ts$/ }, () => ({ contents: "export const KEEP_ANSWERS = true;" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, ({ path }) => ({ loader: "js", resolveDir: root, contents: path === "link"
    ? "import React from 'react'; export default ({ prefetch, ...props }) => React.createElement('a', props);"
    : "export const usePathname = () => location.pathname; export const useRouter = () => ({ push: (to) => window.go(to) });" }));
} };
const app = `
  import React from "react";
  import { createRoot } from "react-dom/client";
  import { FirstPhonePlan } from "./components/FirstPhonePlan";
  import { FirstPhoneQuestions } from "./components/FirstPhoneQuestions";
  import { publicFacts } from "./lib/first-phone/plan";
  import { MemberHousehold } from "./components/MemberHousehold";
  import { HouseholdApp } from "./components/household/HouseholdApp";
  import { useMember } from "./lib/member/browser";
  import { getMemberSchema } from "./lib/member/content";
  import { sliceReaders } from "./features/_shell/generated-state";
  const schema = { ...getMemberSchema(), sliceReaders };
  const lesson = schema.lessonKeys[0];
  function Lesson() {
    const { state, message, update } = useMember(schema);
    return React.createElement("div", { id: "lesson" },
      React.createElement("button", { onClick: () => { void update((now) => ({ ...now, lessons: { ...now.lessons, [lesson]: "2026-12-28" } })); } }, "Mark lesson"),
      React.createElement("p", { id: "done" }, Object.keys(state.lessons).length), React.createElement("p", { id: "said" }, message));
  }
  const h = React.createElement;
  // Moves as the site does, within the page, so that this tab keeps its own answers.
  const root = createRoot(document.getElementById("root"));
  window.go = (to) => { history.pushState(null, "", to); root.render(h("div", { key: to }, draw(to))); };
  const draw = (path) => ({ "/plan": () => h(FirstPhonePlan, { facts: publicFacts, isMember: false, sales: false, clearChanged: "Changed elsewhere", removeProblem: "May still be here" }),
    "/start": () => h(FirstPhoneQuestions),
    "/lesson": () => h(Lesson),
    "/household": () => h("div", null, h(HouseholdApp, { baseSchema: getMemberSchema() }), h(MemberHousehold, { schema, facts: publicFacts, courses: [], tools: [] })) })[path]?.();
  root.render(draw(location.pathname));
`;
const site = "http://127.0.0.1:9";
const A: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] };
const B: FirstPhoneChoices = { ageBand: "15-16", childPhone: "android", parentPhone: "android", apps: [] };
const CLEAR = "Clear my answers from this device";

describe.skipIf(!existsSync(chrome))("one browser's saved choices in two tabs", () => {
  let browser: Browser;
  let context: BrowserContext;
  let script: string;
  const open = async (path: string) => { const page = await context.newPage(); await page.goto(site + path); return page; };
  const stored = (page: Page, key = STORAGE_KEY) => page.evaluate((k) => localStorage.getItem(k), key);
  const put = (page: Page, value: string | null, key = STORAGE_KEY) =>
    page.evaluate(([k, v]) => { if (v === null) localStorage.removeItem(k!); else localStorage.setItem(k!, v!); }, [key, value]);
  const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
  const plan = (page: Page) => page.locator("[data-plan]");
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: chrome });
    script = (await build({ absWorkingDir: root, bundle: true, write: false, platform: "browser", format: "iife", plugins: [nextReact],
      define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, loader: { ".module.css": "local-css" }, outdir: "out", external: ["/images/*"],
      stdin: { resolveDir: root, loader: "tsx", contents: app } })).outputFiles.find((file) => file.path.endsWith(".js"))!.text;
  }, 60_000);
  afterAll(async () => { await browser?.close(); });
  beforeEach(async () => {
    await context?.close();
    context = await browser.newContext({ acceptDownloads: true });
    await context.route("**/*", (route) => new URL(route.request().url()).pathname === "/app.js"
      ? route.fulfill({ contentType: "text/javascript", body: script })
      : route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="en-GB"><body><div id="root"></div><script src="/app.js"></script></body></html>' }));
  });
  /** Two tabs showing plan A, kept on the device. */
  const twoPlans = async () => {
    const setup = await open("/blank");
    await put(setup, serialiseKeptChoices(A));
    const [one, two] = [await open("/plan"), await open("/plan")];
    for (const page of [one, two]) await plan(page).waitFor();
    return { one, two, setup };
  };

  it("takes cleared answers off every open plan and out of the questions (J01-11)", async () => {
    const { one, two } = await twoPlans();
    const questions = await open("/start");
    await questions.locator('[aria-pressed="true"]').waitFor();
    await press(one, CLEAR);
    await one.waitForURL("**/start");
    await two.waitForURL("**/start#no-plan");
    await questions.waitForFunction(() => !document.querySelector('[aria-pressed="true"]'));
    expect(await stored(two)).toBeNull();
  });

  it("looks again when the browser brings a plan back from its history (J01-11)", async () => {
    // A page in the browser's history hears of nothing. Its scripts only learn that it is back.
    await context.addInitScript(() => window.addEventListener("storage", (event) => event.stopImmediatePropagation(), { capture: true }));
    const { two, setup } = await twoPlans();
    await put(setup, null);
    await two.waitForTimeout(200);
    expect(await plan(two).count()).toBe(1);
    await two.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await two.waitForURL("**/start#no-plan");
  });

  it("never downloads answers cleared since they were shown (J01-11)", async () => {
    const { two } = await twoPlans();
    let downloads = 0;
    two.on("download", () => { downloads += 1; });
    await press(two, "Download my answers");
    await expect.poll(() => downloads).toBe(1);
    // Before this tab has heard: no event reaches the tab that made the change.
    await put(two, null);
    await press(two, "Download my answers");
    await two.waitForURL("**/start#no-plan");
    expect(downloads).toBe(1);
  });

  it("clears only the answers on show, and shows newer ones first (J01-10)", async () => {
    const { one } = await twoPlans();
    // Saved by another tab in the moment before this one hears of it.
    await put(one, serialiseKeptChoices(B));
    await press(one, CLEAR);
    await one.getByText("Changed elsewhere").waitFor();
    expect(await stored(one)).toBe(serialiseKeptChoices(B));
    expect(await plan(one).innerText()).toContain("Android");
    await press(one, CLEAR);
    await one.waitForURL("**/start");
    expect(await stored(one)).toBeNull();
  });

  it("never clears another tab's newer answers while this tab shows its own (J01-10, fresh review)", async () => {
    // From a file, and heard of or not when Clear is pressed; then the same with the Keep box unticked.
    for (const heard of [true, false]) {
      const { one, two } = await twoPlans();
      const file = { ...B, ageBand: "13-14" };
      await one.locator('input[type="file"]').setInputFiles({ name: "answers.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
      await one.getByText("Answers loaded from your file.").waitFor();
      await put(heard ? two : one, serialiseKeptChoices(B));
      await one.waitForTimeout(200);
      await one.getByRole("checkbox").click();
      await one.waitForTimeout(100);
      await one.getByRole("checkbox").click();
      await one.waitForTimeout(100);
      expect(await stored(one)).toBe(serialiseKeptChoices(B));
      expect(await plan(one).innerText()).toContain("13");
      await press(one, CLEAR);
      await one.getByText("Changed elsewhere").waitFor();
      expect(await stored(one)).toBe(serialiseKeptChoices(B));
      expect(await plan(one).innerText()).toContain("15");
      await press(one, CLEAR);
      await one.waitForURL("**/start");
      expect(await stored(one)).toBeNull();
    }
    // Unticked here, so only in this tab, before another tab keeps others.
    const { one, setup } = await twoPlans();
    await one.getByRole("checkbox").click();
    await expect.poll(() => stored(one)).toBeNull();
    await put(setup, serialiseKeptChoices(B));
    await expect.poll(() => one.getByRole("checkbox").isChecked()).toBe(true);
    await one.getByRole("checkbox").click();
    await one.waitForTimeout(200);
    expect(await stored(one)).toBe(serialiseKeptChoices(B));
  }, 20_000);

  it.each([[null, "Clear"], [null, "Keep"], [A, "Clear"], [A, "Keep"]] as const)(
    "never clears answers another tab saved while this parent was answering (began from %o, %s)", async (began, by) => {
      const other = await open("/blank");
      if (began) await put(other, serialiseKeptChoices(began));
      const one = await open("/start");
      await one.locator(".fp-questions").waitFor();
      await put(other, serialiseKeptChoices(B));
      for (const index of [2, 0, 0]) {
        await one.locator(".fp-option").nth(index).click();
        await one.waitForTimeout(600);
      }
      if (!began) await one.locator(".fp-option").last().click();
      await press(one, "See my plan");
      await plan(one).waitFor();
      expect(await stored(one)).toBe(serialiseKeptChoices(B));
      if (by === "Clear") {
        await press(one, CLEAR);
        await one.getByText("Changed elsewhere").waitFor();
        expect(await plan(one).innerText()).toContain("15");
      } else {
        for (const _ of [1, 2]) { await one.getByRole("checkbox").click(); await one.waitForTimeout(150); }
      }
      expect(await stored(one)).toBe(serialiseKeptChoices(B));
    }, 15_000);

  it("still counts a refused record as unseen once the event arrives (fresh review)", async () => {
    const { one } = await twoPlans();
    await put(one, serialiseKeptChoices(B)); // No event reaches the tab that writes.
    await one.getByRole("checkbox").click();
    await one.waitForTimeout(150);
    await one.evaluate((key) => window.dispatchEvent(new StorageEvent("storage", { key })), STORAGE_KEY);
    await one.waitForTimeout(150);
    await one.getByRole("checkbox").click();
    await one.waitForTimeout(150);
    expect(await stored(one)).toBe(serialiseKeptChoices(B));
  });

  it("takes the plan off the page when a clear fails, and offers it again (J01-11)", async () => {
    const { one } = await twoPlans();
    await one.evaluate(() => { const real = Storage.prototype.removeItem; Storage.prototype.removeItem = () => {}; Object.assign(window, { mend: () => { Storage.prototype.removeItem = real; } }); });
    await press(one, CLEAR);
    await one.getByText("May still be here").waitFor();
    expect(await plan(one).count()).toBe(0);
    await one.evaluate(() => (window as unknown as { mend: () => void }).mend());
    await press(one, CLEAR);
    await one.waitForURL("**/start");
    expect(await stored(one)).toBeNull();
  });

  const map = startMap({ adults: [], children: ["11-12"], older: [] }, "2026-12-01");
  /** Holds the household lock in this tab until the returned function is called. */
  const hold = async (page: Page) => {
    await page.evaluate((name) => new Promise<void>((held) => {
      void navigator.locks.request(name, () => new Promise<void>((release) => { Object.assign(window, { release }); held(); }));
    }), HOUSEHOLD_LOCK);
    return () => page.evaluate(() => (window as unknown as { release: () => void }).release());
  };

  it("saves a household choice only in its turn, and says so only then (J01-13)", async () => {
    const [one, two] = [await open("/blank"), await open("/lesson")];
    const release = await hold(one);
    await press(two, "Mark lesson");
    await two.waitForTimeout(200);
    expect([await stored(one, MEMBER_KEY), await two.locator("#said").innerText()]).toEqual([null, ""]);
    await release();
    await two.getByText("Saved in this browser only.").waitFor();
    expect(JSON.parse((await stored(one, MEMBER_KEY))!).lessons).toEqual({ [getMemberSchema().lessonKeys[0]!]: "2026-12-28" });
  });

  it("never puts a cleared household map back with a save that was waiting (J01-13)", async () => {
    const one = await open("/blank");
    await put(one, JSON.stringify(storeHousehold({}, map)), MEMBER_SLICES_KEY);
    const two = await open("/household");
    const add = two.getByRole("button", { name: "Add an adult", exact: true }).first();
    await add.waitFor();
    const release = await hold(one);
    await add.click();
    await put(one, null, MEMBER_SLICES_KEY);
    await release();
    await two.getByText("Could not save this choice. Your saved choices were not replaced.").waitFor();
    expect(await stored(one, MEMBER_SLICES_KEY)).toBeNull();
    expect(await two.getByRole("button", { name: "Add an adult", exact: true }).count()).toBe(0);
  });

  it("adds to a household map in the browser's own lock, and opens the new person once saved (J01-13)", async () => {
    const one = await open("/blank");
    await put(one, JSON.stringify(storeHousehold({}, map)), MEMBER_SLICES_KEY);
    const two = await open("/household");
    await two.getByRole("button", { name: "Add an adult", exact: true }).first().click();
    await two.getByText("Saved in this browser only.").waitFor();
    expect(JSON.parse((await stored(one, MEMBER_SLICES_KEY))!)[SLICE].people).toHaveLength(map.people.length + 1);
    await two.getByLabel("Relationship").or(two.locator("#the-map ~ ul select")).first().waitFor();
    // Clear everything takes the same lock and doesn't wait for itself.
    await press(two, "Clear everything saved in this browser");
    await press(two, "Confirm clear everything");
    await two.getByText("were cleared from this browser").first().waitFor();
    expect(await stored(one, MEMBER_SLICES_KEY)).toBeNull();
  });

  it("never says that nothing was replaced when putting it back failed too (J01-15)", async () => {
    const page = await open("/lesson");
    await put(page, JSON.stringify(storeHousehold({}, map)), MEMBER_SLICES_KEY);
    await page.reload();
    await page.evaluate((key) => {
      const real = Storage.prototype.setItem;
      let writes = 0;
      Storage.prototype.setItem = function (name, value) { if (name === key && ++writes === 1) return real.call(this, name, value); throw new Error("full"); };
    }, MEMBER_KEY);
    await page.evaluate(() => { Storage.prototype.removeItem = () => { throw new Error("blocked"); }; });
    await press(page, "Mark lesson");
    await page.getByText("Could not save this choice. We couldn’t verify your previous data. Reload to check your saved choices.").waitFor();
  });

  it("says when incident records may remain, and names them in the next confirmation (J01-14)", async () => {
    const page = await open("/household");
    const key = INCIDENT_KEYS[0]!;
    await put(page, "record", key);
    await page.evaluate((hidden) => {
      const real = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) { if (name === hidden) throw new Error("blocked"); return real.call(this, name); };
      Object.assign(window, { mend: () => { Storage.prototype.getItem = real; } });
    }, key);
    const listed = page.locator("dialog li", { hasText: "Something’s happened records" });
    await press(page, "Clear everything saved in this browser");
    expect(await listed.count()).toBe(0);
    await press(page, "Confirm clear everything");
    await page.getByText("we couldn’t clear your Something’s happened records. Try again.").first().waitFor();
    // The browser still won't say, but the next confirmation includes them.
    await press(page, "Clear everything saved in this browser");
    await listed.waitFor();
    await page.evaluate(() => (window as unknown as { mend: () => void }).mend());
    // Now that they can be read, this isn't what the dialog opened on: it asks once more (Q17 J01-3).
    await press(page, "Confirm clear everything");
    await page.getByText("Nothing was changed.").first().waitFor();
    await press(page, "Confirm clear everything");
    await page.getByText("All the listed choices and progress were cleared from this browser.").first().waitFor();
    expect(await stored(page, key)).toBeNull();
  });
});
