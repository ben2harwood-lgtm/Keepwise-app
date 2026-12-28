import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEY, serialiseChoices, serialiseKeptChoices, type FirstPhoneChoices } from "../lib/first-phone/choices";

// With keeping switched off (lib/first-phone/keep-switch.ts): nothing is kept on the device, so tabs can't touch each other's answers (Astra roll-20 Q03).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const root = fileURLToPath(new URL("..", import.meta.url));
const nextReact: Plugin = { name: "next-react", setup(b) {
  b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: createRequire(root + "package.json").resolve("next/dist/compiled/" + args.path) }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "stub" }));
  b.onLoad({ filter: /first-phone\/keep-switch\.ts$/ }, () => ({ contents: "export const KEEP_ANSWERS = false;" }));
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
  const h = React.createElement;
  const root = createRoot(document.getElementById("root"));
  const draw = (path) => ({ "/plan": () => h(FirstPhonePlan, { facts: publicFacts, isMember: false, sales: false }), "/start": () => h(FirstPhoneQuestions) })[path]?.();
  window.go = async (to) => { await window.slow; history.pushState(null, "", to); root.render(h("div", { key: to }, draw(to))); };
  root.render(draw(location.pathname));
`;
const site = "http://127.0.0.1:9";
const A: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] };
const B: FirstPhoneChoices = { ageBand: "15-16", childPhone: "android", parentPhone: "android", apps: [] };

describe.skipIf(!existsSync(chrome))("a free plan that lasts only for its tab", () => {
  let browser: Browser;
  let context: BrowserContext;
  let script: string;
  const open = async (path: string) => { const page = await context.newPage(); await page.goto(site + path); return page; };
  const plan = (page: Page) => page.locator("[data-plan]");
  const load = (page: Page, text: string) => page.locator("input[type=file]").setInputFiles({ name: "first-phone-answers.json", mimeType: "application/json", buffer: Buffer.from(text) });
  const fromFile = async (choices: FirstPhoneChoices) => { const page = await open("/start"); await load(page, serialiseChoices(choices)); await plan(page).waitFor(); return page; };
  beforeAll(async () => {
    // Playwright switches off the pages Chrome keeps for Back and Forward. These tests need them.
    browser = await chromium.launch({ executablePath: chrome, ignoreDefaultArgs: ["--disable-back-forward-cache"] });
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

  it("makes a plan from the questions, downloads it, and makes it again from the file in a new tab", async () => {
    const page = await open("/start");
    for (const name of ["11 to 12", "iPhone", "iPhone"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.waitForTimeout(550); // A quick second press is ignored (SETTLE_MS).
    }
    await page.getByRole("button", { name: /None yet/ }).click();
    await page.getByRole("button", { name: "See my plan" }).click();
    await plan(page).waitFor();
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my answers" }).click()]);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    const again = await open("/start");
    await again.locator("input[type=file]").setInputFiles((await file.path())!);
    await plan(again).waitFor();
    expect(await again.locator(".fp-summary").textContent()).toBe(await page.locator(".fp-summary").textContent());
  });

  it("says so when a file isn't an answers file, and stays on the questions", async () => {
    const page = await open("/start");
    await load(page, "not answers");
    await page.getByText("Nothing was loaded.").waitFor();
    expect(new URL(page.url()).pathname).toBe("/start");
  });

  it("keeps two tabs apart, whatever happens to an earlier record", async () => {
    const [one, two] = [await fromFile(A), await fromFile(B)];
    const words = async (page: Page) => page.locator(".fp-summary").textContent();
    const [first, second] = [await words(one), await words(two)];
    expect(first).not.toBe(second);
    // As an older version of the site would have saved and cleared it.
    await one.evaluate(([key, raw]) => localStorage.setItem(key, raw), [STORAGE_KEY, serialiseKeptChoices(B)]);
    await two.waitForTimeout(200);
    expect([await words(one), await words(two)]).toEqual([first, second]);
    await one.getByRole("button", { name: "Clear my answers" }).click();
    await one.waitForURL("**/start");
    expect(await one.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(serialiseKeptChoices(B));
    expect(await words(two)).toBe(second);
  });

  /** Files whose text arrives when the test says, or never can be read. */
  const slowFiles = (page: Page) => page.evaluate(() => {
    const waiting: Record<string, (go: boolean) => void> = {};
    Object.assign(window, { waiting });
    const read = Blob.prototype.text;
    File.prototype.text = function (this: File) { return new Promise((resolve, reject) => { waiting[this.name] = (go) => go ? resolve(read.call(this)) : reject(new DOMException("locked", "NotReadableError")); }); };
  });
  const choose = (page: Page, name: string, choices: FirstPhoneChoices) => page.locator("input[type=file]").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(serialiseChoices(choices)) });
  const arrive = (page: Page, name: string, go = true) => page.evaluate(([file, ok]) => (window as unknown as { waiting: Record<string, (go: boolean) => void> }).waiting[file as string](ok as boolean), [name, go] as const);

  it("never brings answers back from a file still being read when Clear is pressed, and empties the page at once (roll-24 Q04 J01-12, J01-13)", async () => {
    const page = await fromFile(A);
    await slowFiles(page);
    await choose(page, "late", B);
    // The next page never comes, as on a slow connection. Nothing can be asked of a page on its way out, so it tells us.
    let told = "";
    await context.route("**/start", () => undefined);
    await context.route("**/told/*", (route) => { told = route.request().url(); return route.fulfill({ body: "" }); });
    await page.evaluate(() => {
      const shown = () => !!document.querySelector("[data-plan]");
      document.addEventListener("click", () => setTimeout(() => {
        const cleared = !shown();
        (window as unknown as { waiting: Record<string, (go: boolean) => void> }).waiting.late(true);
        setTimeout(() => void fetch(`/told/${cleared}-${shown()}`), 200);
      }, 100));
    });
    await page.getByRole("button", { name: "Clear my answers" }).click({ noWaitAfter: true });
    await expect.poll(() => told).toContain("true-false");
  });

  it("uses only the newest file, however late an older one is read", async () => {
    const wanted = await (await fromFile(B)).locator(".fp-summary").textContent();
    const page = await fromFile(A);
    await slowFiles(page);
    await choose(page, "older", A); await choose(page, "newer", B);
    await arrive(page, "newer");
    await page.getByText("Answers loaded from your file.").waitFor();
    await arrive(page, "older"); await page.waitForTimeout(100);
    expect(await page.locator(".fp-summary").textContent()).toBe(wanted);
  });

  it("drops a file still being read once the parent starts answering by hand (roll-29 Q03 J01-1)", async () => {
    const page = await open("/start");
    await slowFiles(page);
    await choose(page, "late", B);
    await page.getByRole("button", { name: "11 to 12", exact: true }).click();
    await arrive(page, "late"); await page.waitForTimeout(600);
    expect(new URL(page.url()).pathname).toBe("/start");
    expect(await page.locator(".fp-progress").textContent()).toContain("Question 2");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    expect(await page.getByRole("button", { name: "11 to 12", exact: true }).getAttribute("aria-pressed")).toBe("true");
  });

  it("takes no more answers while a loaded file's plan is opening (roll-38 Q02 J01-5)", async () => {
    const wanted = await (await fromFile(B)).locator(".fp-summary").textContent();
    const page = await open("/start");
    await page.evaluate(() => { let arrive; Object.assign(window, { slow: new Promise((resolve) => { arrive = resolve; }) }); Object.assign(window, { arrive }); });
    await load(page, serialiseChoices(B));
    await page.locator(".is-selected").waitFor();
    expect(await page.locator("button:not([disabled])").count()).toBe(0);
    await page.getByRole("button", { name: "11 to 12", exact: true }).click({ force: true }).catch(() => undefined);
    expect(await page.locator(".fp-progress").textContent()).toContain("Question 1");
    await page.evaluate(() => (window as unknown as { arrive: () => void }).arrive());
    await plan(page).waitFor();
    expect(await page.locator(".fp-summary").textContent()).toBe(wanted);
    // Change my answers: the questions answer again. A file that won't load leaves them open too.
    await page.evaluate(() => { Object.assign(window, { slow: undefined }); (window as unknown as { go: (to: string) => void }).go("/start"); });
    await load(page, "not answers");
    await page.getByText("Nothing was loaded.").waitFor();
    await page.getByRole("button", { name: "11 to 12", exact: true }).click();
    await page.getByText("Question 2").waitFor();
  });

  /**
   * Playwright loses a page that comes back from the browser's history, so each page says what it shows as it returns,
   * then again once a file it was still reading has arrived.
   */
  const watch = (page: Page, name: string) => page.evaluate((visit) => {
    addEventListener("pageshow", (event) => {
      const shown = () => `${!!document.querySelector("[data-plan]")}-${!!document.querySelector(".is-selected")}`;
      const say = (when: string) => void fetch(`/told/${visit}/${when}/${event.persisted}/${shown()}`, { keepalive: true });
      say("back");
      (window as unknown as { waiting?: Record<string, (ok: boolean) => void> }).waiting?.late?.(true);
      setTimeout(() => say("later"), 200);
    }, { capture: true, once: true });
  }, name);
  const listen = async () => {
    const told: string[] = [];
    await context.route("**/told/**", (route) => { told.push(new URL(route.request().url()).pathname); return route.fulfill({ body: "" }); });
    return told;
  };

  it("brings a page back empty with Back, whatever was being answered (roll-29 Q03 J01-2)", async () => {
    const told = await listen();
    const page = await open("/start");
    await page.getByRole("button", { name: "11 to 12", exact: true }).click();
    await page.waitForTimeout(550);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    expect(await page.locator(".is-selected").count()).toBe(1);
    await watch(page, "questions");
    await page.goto(site + "/start?second");
    await page.evaluate(() => { setTimeout(() => history.back()); });
    await expect.poll(() => told).toEqual(["/told/questions/back/true/false-false", "/told/questions/later/true/false-false"]);
  });

  it("never brings back an earlier visit's plan, or a file it was still reading, with Back or Forward (roll-29 Q03 J01-2)", async () => {
    const told = await listen();
    const page = await fromFile(A);
    await slowFiles(page); await choose(page, "late", B);
    // First visit: /start, /plan. Second: /start?second, /plan. Third: /start?third.
    await watch(page, "first");
    await page.goto(site + "/start?second");
    await load(page, serialiseChoices(B)); await plan(page).waitFor();
    await watch(page, "second");
    await page.goto(site + "/start?third");
    await page.evaluate(() => { setTimeout(() => history.go(-3)); });
    // With no answers left, the plan page goes on to the questions, as it does after a reload.
    await page.waitForURL("**/start#no-plan");
    await page.evaluate(() => { setTimeout(() => history.go(2)); });
    await expect.poll(() => told).toEqual(["/told/first/back/true/false-false", "/told/second/back/true/false-false"]);
  });

  it("drops a file still being read when the parent answers the questions instead", async () => {
    const page = await open("/start");
    await slowFiles(page);
    await choose(page, "late", B);
    for (const name of ["11 to 12", "iPhone", "iPhone"]) { await page.getByRole("button", { name, exact: true }).click(); await page.waitForTimeout(550); }
    await page.getByRole("button", { name: /None yet/ }).click();
    await page.getByRole("button", { name: "See my plan" }).click();
    await plan(page).waitFor();
    const before = await page.locator(".fp-summary").textContent();
    await arrive(page, "late"); await page.waitForTimeout(100);
    expect(await page.locator(".fp-summary").textContent()).toBe(before);
  });

  it("shows a loaded file's answers in the questions while there is no connection (J01-14)", async () => {
    const page = await open("/start");
    await context.setOffline(true);
    await load(page, serialiseChoices(B));
    await page.locator('[aria-pressed="true"]', { hasText: "15 to 16" }).waitFor();
    expect(new URL(page.url()).pathname).toBe("/start");
  });

  it("never calls a file it couldn't read the wrong kind of file (J01-16)", async () => {
    for (const page of [await open("/start"), await fromFile(A)]) {
      await slowFiles(page);
      await choose(page, "locked", B); await arrive(page, "locked", false);
      await page.getByText("Nothing was loaded.", { exact: true }).waitFor();
    }
  });

  it("forgets the answers on a reload, and asks the questions again", async () => {
    const page = await fromFile(A);
    await page.reload();
    await page.waitForURL("**/start#no-plan");
    expect(await page.locator('[aria-pressed="true"]').count()).toBe(0);
  });
});
