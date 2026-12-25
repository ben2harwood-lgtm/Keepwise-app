import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// What the gate (components/household/BrowserBoundary.tsx) does to a saved plan when a sign-in is over: only a sign-out
// or a deletion confirmed in this browser clears it, never an old address (25 Dec). Run in a real browser, because the
// marks sit in storage shared between tabs and the form is sent for real.
const chrome = process.env.KEEPWISE_CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const root = fileURLToPath(new URL("../..", import.meta.url));
const nextReact: Plugin = { name: "next-react", setup(b) {
  b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: createRequire(root + "package.json").resolve("next/dist/compiled/" + args.path) }));
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const usePathname = () => '/library';" }));
} };
const app = `
  import React from "react";
  import { createRoot } from "react-dom/client";
  import { BrowserGate } from "./components/household/BrowserBoundary";
  const form = (action, fields) => React.createElement("form", { action, method: "post", id: action.split("/").pop() }, fields,
    React.createElement("button", null, action));
  const field = (value) => React.createElement("input", { type: "hidden", name: "confirm", value });
  createRoot(document.getElementById("root")).render(React.createElement(BrowserGate,
    { checkAction: async () => (await fetch("/check")).json() },
    React.createElement("main", { id: "held" }, form("/auth/sign-out"), form("/auth/delete-account", field("delete")))));
`;
const site = "http://127.0.0.1:9";
const PLAN = "member:plan";
type Session = { owner: string; backup: string; expires: number; member: boolean; offline: number } | null;

describe.skipIf(!existsSync(chrome))("a saved plan when the sign-in is over", () => {
  let browser: Browser;
  let context: BrowserContext;
  let script: string;
  let session: Session;
  let silent = false;
  let refused = false;
  const signedIn = (seconds = 3600): Session => ({ owner: "a", backup: "key", expires: Date.now() + seconds * 1000, member: true, offline: 0 });
  const ready = (page: Page) => page.waitForFunction(() => document.getElementById("held") && !document.querySelector("[inert]"));
  const open = async (path: string) => { const page = await context.newPage(); await page.goto(site + path); return page; };
  const plan = (page: Page) => page.evaluate((key) => localStorage.getItem(key), PLAN);
  /** Signed in, with a plan saved in this browser. */
  const saved = async (seconds?: number) => {
    session = signedIn(seconds);
    const page = await open("/library");
    await ready(page);
    await page.evaluate((key) => localStorage.setItem(key, "mine"), PLAN);
    return page;
  };
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: chrome });
    script = (await build({ absWorkingDir: root, bundle: true, write: false, platform: "browser", format: "iife", plugins: [nextReact],
      define: { "process.env.NODE_ENV": '"production"' }, stdin: { resolveDir: root, loader: "tsx", contents: app } })).outputFiles[0].text;
  }, 60_000);
  afterAll(async () => { await browser?.close(); });
  beforeEach(async () => {
    silent = refused = false;
    await context?.close();
    context = await browser.newContext();
    // A real origin with a pretend server. Nothing leaves the browser.
    await context.route("**/*", (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/check") return silent ? undefined : route.fulfill({ json: session });
      if (route.request().method() === "POST") {
        if (!refused) session = null;
        const to = pathname === "/auth/sign-out" ? "/sign-in?signed_out=1" : `/account/delete?state=${refused ? "payment" : "done"}`;
        return route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(to)})</script>` });
      }
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en-GB"><body><div id="root"></div><script>${script}</script></body></html>` });
    });
  });

  it.each(["/sign-in?signed_out=1", "/sign-in?signed_out=everywhere", "/account/delete?state=done"])("keeps it when %s is opened again after the hour ends", async (path) => {
    await saved();
    session = null;
    const page = await open(path);
    await ready(page);
    expect(await plan(page)).toBe("mine");
  });

  it("keeps it when an old signed-out tab closes another tab's sign-in", async () => {
    session = null;
    const old = await open("/sign-in?signed_out=1");
    await ready(old);
    await saved(3);
    await ready(old);
    session = null;
    await old.waitForTimeout(4000);
    await ready(old);
    expect(await plan(old)).toBe("mine");
  });

  it.each([["#sign-out", "/sign-in?signed_out=1"], ["#delete-account", "/account/delete?state=done"]])("clears it after %s is pressed here", async (form, path) => {
    const page = await saved();
    await page.click(`${form} button`);
    await page.waitForURL(site + path);
    await ready(page);
    await page.waitForFunction((key) => localStorage.getItem(key) === null, PLAN);
  });

  it("keeps it when the deletion was refused, and after that sign-in's hour ends", async () => {
    const page = await saved();
    refused = true;
    await page.click("#delete-account button");
    await page.waitForURL(site + "/account/delete?state=payment");
    await ready(page);
    session = null;
    const again = await open("/account/delete?state=done");
    await ready(again);
    expect(await plan(again)).toBe("mine");
  });

  it("offers to try again when the check gets no answer, and says what signing out there does", async () => {
    silent = true;
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(site + "/library");
    await page.waitForFunction(() => document.querySelector("[inert]"));
    await page.clock.fastForward(15_000);
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    await page.getByRole("button", { name: "Try again" }).waitFor();
    await page.getByRole("button", { name: "Sign out and clear saved choices" }).waitFor();
  });
}, 60_000);
