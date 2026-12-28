import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEY, serialiseChoices, serialiseKeptChoices, type FirstPhoneChoices } from "../lib/first-phone/choices";

// The free plan as it opens: nothing is kept on the device, so tabs can't touch each other's answers (Astra roll-20 Q03).
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const root = fileURLToPath(new URL("..", import.meta.url));
const nextReact: Plugin = { name: "next-react", setup(b) {
  b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: createRequire(root + "package.json").resolve("next/dist/compiled/" + args.path) }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "stub" }));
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
  window.go = (to) => { history.pushState(null, "", to); root.render(h("div", { key: to }, draw(to))); };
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
    await one.getByRole("button", { name: "Clear my answers from this device" }).click();
    await one.waitForURL("**/start");
    expect(await one.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
    expect(await words(two)).toBe(second);
  });

  it("forgets the answers on a reload, and asks the questions again", async () => {
    const page = await fromFile(A);
    await page.reload();
    await page.waitForURL("**/start#no-plan");
    expect(await page.locator('[aria-pressed="true"]').count()).toBe(0);
  });
});
