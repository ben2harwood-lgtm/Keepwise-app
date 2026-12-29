import { existsSync, readFileSync } from "node:fs";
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
  import { AdultPage } from "./components/household/AdultPage";
  import { SignedOutNotice } from "./components/household/ClearSavedChoices";
  const form = (action, fields) => React.createElement("form", { action, method: "post", id: action.split("/").pop() }, fields,
    React.createElement("button", null, action));
  const field = (value) => React.createElement("input", { type: "hidden", name: "confirm", value });
  // window.owner: the adult the pretend server made this page for.
  const made = (page) => window.owner || window.nobody ? React.createElement(AdultPage, { owner: window.owner }, page) : page;
  const root = createRoot(document.getElementById("root"));
  // A refresh hands the gate a new copy of the same server action.
  window.refresh = () => root.render(React.createElement(BrowserGate,
    { checkAction: async () => (await fetch("/check")).json() },
    made(React.createElement("main", { id: "held", "data-for": window.owner }, React.createElement(SignedOutNotice, { everywhereLine: null }), React.createElement("input", { id: "typed" }), window.news && React.createElement("p", { id: "news" }, window.news), form("/auth/sign-out"), form("/auth/sign-out-everywhere"), form("/auth/delete-account", field("delete"))))));
  window.refresh();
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
  let made = "";
  let failing = false;
  let slow = Promise.resolve();
  let concealed = false;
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
    silent = refused = concealed = failing = false; made = "";
    await context?.close();
    context = await browser.newContext();
    // A real origin with a pretend server. Nothing leaves the browser.
    slow = Promise.resolve();
    await context.route("**/*", async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/concealed") { concealed = true; return route.fulfill({ body: "" }); }
      if (pathname === "/check") return failing ? route.abort() : silent ? undefined : route.fulfill({ json: session });
      if (route.request().method() === "POST") {
        await slow;
        if (!refused) session = null;
        const sent = new URLSearchParams(route.request().postData() ?? "");
        const pressed = `&press=${sent.get("press")}&adult=${encodeURIComponent(sent.get("owner") ?? (pathname === "/auth/delete-account" ? "a" : ""))}`; // A deletion's receipt names the adult too.
        const to = pathname === "/auth/sign-out" ? `/sign-in?signed_out=1${pressed}` : pathname === "/auth/sign-out-everywhere" ? `/sign-in?signed_out=everywhere${pressed}` : `/account/delete?state=${refused ? "payment" : "done"}${pressed}`;
        return route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(to)})</script>` });
      }
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en-GB"><body><div id="root"></div><script>window.owner=${JSON.stringify(made)}</script><script>${script}</script></body></html>` });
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

  it.each([["#sign-out", "/sign-in?signed_out=1"], ["#sign-out-everywhere", "/sign-in?signed_out=everywhere"], ["#delete-account", "/account/delete?state=done"]])("clears it after %s is pressed here", async (form, path) => {
    const page = await saved();
    await page.click(`${form} button`);
    await page.waitForURL((url) => url.href.startsWith(site + path));
    await ready(page);
    await page.waitForFunction((key) => localStorage.getItem(key) === null, PLAN);
  });

  it.each([["#sign-out-everywhere", "/sign-in?signed_out=everywhere"], ["#delete-account", "/account/delete?state=done"]])("clears it after %s even when another tab, still signed in, opens a page meanwhile", async (form, path) => {
    const page = await saved();
    let answer = () => {};
    slow = new Promise<void>((resolve) => { answer = resolve; });
    await page.click(`${form} button`, { noWaitAfter: true });
    // It waits for the answer, showing nothing it can use (R73 J01-3).
    const other = await open("/library");
    await other.waitForTimeout(2500);
    expect(await other.evaluate(() => !!document.getElementById("held"))).toBe(false);
    // As after a sign-out that took longer than the shared mark lasts.
    await other.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.startsWith("keepwise:sign-out-pending:v1:")) localStorage.removeItem(key); });
    answer();
    await page.waitForURL((url) => url.href.startsWith(site + path));
    await page.waitForFunction((key) => localStorage.getItem(key) === null, PLAN);
  });

  const hiddenNow = (page: Page) => page.waitForFunction(() => document.documentElement.hidden, null, { polling: 100 });
  it.each(["#sign-out", "#sign-out-everywhere", "#delete-account"])("shows nothing private, here or in another tab, while %s is on its way", async (form) => {
    const page = await saved();
    const other = await open("/library");
    await ready(other);
    await page.evaluate(() => new MutationObserver(() => { if (!document.getElementById("held")) void fetch("/concealed"); })
      .observe(document.body, { childList: true, subtree: true }));
    let answer = () => {};
    slow = new Promise<void>((resolve) => { answer = resolve; });
    await page.click(`${form} button`, { noWaitAfter: true });
    // The page can't be asked anything while its form is on the way, so it tells the pretend server itself.
    await expect.poll(() => concealed, { timeout: 5000 }).toBe(true);
    await hiddenNow(other);
    // The other tab asking meanwhile never cancels the form: the page still gets its answer.
    await page.waitForTimeout(2500);
    answer();
    await page.waitForURL(/signed_out|state=done/);
    await page.waitForFunction((key) => localStorage.getItem(key) === null, PLAN, { polling: 100 });
    // The other tab then draws again, signed out.
    const shown = () => other.evaluate(() => !document.documentElement.hidden && !document.querySelector("[inert]") && !!document.getElementById("held")).catch(() => false);
    await expect.poll(shown, { timeout: 20_000 }).toBe(true);
  });

  it("gives the other tab its page back, with what was typed, when the deletion is refused", async () => {
    const page = await saved();
    const other = await open("/library");
    await ready(other);
    await other.evaluate(() => { document.getElementById("held")!.dataset.typed = "yes"; });
    refused = true;
    await page.click("#delete-account button");
    await page.waitForURL((url) => url.searchParams.get("state") === "payment");
    await other.waitForFunction(() => !document.documentElement.hidden && document.getElementById("held")?.dataset.typed === "yes");
    expect(await plan(other)).toBe("mine");
  });

  // Whose page is drawn is read from the check it was opened with.
  it.each([["another adult", "b"], ["the same adult", "a"]])("never brings a locked tab's old page back once %s has taken over this browser", async (_, owner) => {
    const page = await saved();
    await page.evaluate(() => { document.getElementById("held")!.dataset.old = "yes"; });
    const other = await open("/start");
    // A plain sign-out that never reached the server, or another adult's sign-in, clears the plan here first.
    await other.evaluate(() => localStorage.setItem("keepwise:member-owner:v1", "clearing:a"));
    session = { ...signedIn()!, owner };
    const next = await open("/library");
    await ready(next);
    const state = () => page.evaluate(() => [document.documentElement.hidden, document.getElementById("held")?.dataset.old]).catch(() => null);
    const seen: unknown[] = [];
    await expect.poll(async () => { const now = await state(); seen.push(now); return now && !now[0] && !now[1]; }, { timeout: 15_000, interval: 50 }).toBe(true);
    // From the moment it was locked, the old page was never on screen again.
    expect(seen).not.toContainEqual([false, "yes"]);
    expect(await page.evaluate(() => localStorage.getItem("keepwise:member-owner:v1"))).toBe(owner);
  });

  it("still opens sign-in and the account when the browser blocks storage (A06 J01-13)", async () => {
    session = signedIn();
    await context.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
    for (const path of ["/sign-in", "/account", "/account/delete"]) await ready(await open(path));
    await (await open("/library")).getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
  });

  it("closes a refreshed page once the server says someone else is signed in (A06 J01-2)", async () => {
    const page = await saved();
    await page.evaluate(() => { (window as unknown as { kept: boolean }).kept = true; });
    await page.evaluate(() => (window as unknown as { refresh: () => void }).refresh());
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);
    session = { ...signedIn()!, owner: "b" };
    await page.evaluate(() => (window as unknown as { refresh: () => void }).refresh());
    await page.waitForFunction(() => !(window as unknown as { kept?: boolean }).kept);
    await page.waitForFunction((key) => localStorage.getItem(key) === null, PLAN);
  });

  it("never shows a page made for another adult, fetches it once more, then stops (R73 J01-1)", async () => {
    session = signedIn(); made = "b";
    let pages = 0;
    context.on("request", (request) => { if (request.isNavigationRequest()) pages++; });
    const page = await context.newPage();
    await page.addInitScript(() => new MutationObserver(() => { if (document.getElementById("held")) void fetch("/concealed"); }).observe(document, { childList: true, subtree: true }));
    await page.goto(site + "/account");
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    expect([pages, concealed]).toEqual([2, false]);
    made = "a";
    await page.getByRole("button", { name: "Try again" }).click();
    await ready(page);
  });

  it("never shows another adult's details after a refresh of the open page (R73 J01-1)", async () => {
    made = "a";
    const page = await saved();
    made = "b"; session = { ...signedIn()!, owner: "b" };
    await page.evaluate(() => {
      new MutationObserver(() => { if (document.querySelector('[data-for="b"]')) void fetch("/concealed"); })
        .observe(document.body, { childList: true, subtree: true, attributes: true });
      Object.assign(window, { owner: "b" });
      (window as unknown as { refresh: () => void }).refresh();
    });
    await page.waitForFunction(() => document.querySelector('[data-for="b"]') && !document.querySelector("[inert]"));
    expect(concealed).toBe(false); // Only the fresh page, checked for them, ever drew it.
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-kw-adult]")?.dataset.kwAdult)).toBe("b");
  });

  it("says when whose sign-out it is was only guessed from the choices saved here", async () => {
    const page = await saved();
    failing = true;
    await page.reload();
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    const [sent] = await Promise.all([page.waitForRequest((request) => request.method() === "POST"),
      page.getByRole("button", { name: "Sign out and clear saved choices" }).click()]);
    expect(Object.fromEntries(new URLSearchParams(sent.postData()!))).toMatchObject({ owner: "a", guess: "1" });
  });

  it("holds back a refreshed page, and keeps what is typed, until the server names the same adult again (Q12 J01-1)", async () => {
    made = "a";
    const page = await saved();
    await page.fill("#typed", "half a sentence");
    // A page made for A arrives after B has signed in, and the server is slow to say so.
    session = { ...signedIn()!, owner: "b" };
    let answer = () => {};
    await context.route("**/check", async (route) => { await new Promise<void>((resolve) => { answer = resolve; }); await route.fulfill({ json: session }); });
    const news = () => page.evaluate(() => document.getElementById("news")?.textContent ?? null);
    await page.evaluate(() => { Object.assign(window, { news: "Private and new" }); (window as unknown as { refresh: () => void }).refresh(); });
    await page.waitForTimeout(300);
    expect([await news(), await page.inputValue("#typed")]).toEqual([null, "half a sentence"]);
    // The same adult after all: it shows, around what was typed.
    session = signedIn(); answer();
    await expect.poll(news).toBe("Private and new");
    expect(await page.inputValue("#typed")).toBe("half a sentence");
  });

  it("never shows a page that says nobody is signed in to someone who is (Q12 J01-10)", async () => {
    session = signedIn(); made = "";
    const page = await context.newPage();
    await page.addInitScript(() => { Object.assign(window, { nobody: true });
      new MutationObserver(() => { if (document.getElementById("held")) void fetch("/concealed"); }).observe(document, { childList: true, subtree: true }); });
    await page.goto(site + "/account/delete?state=done");
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    expect(concealed).toBe(false);
    session = null;
    await page.getByRole("button", { name: "Try again" }).click();
    await ready(page);
  });

  it("hides the page when a check fails on return, and gives back what was typed (R73 J01-4)", async () => {
    const page = await saved();
    await page.fill("#typed", "half a sentence");
    failing = true;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const again = page.getByRole("button", { name: "Try again" });
    await again.waitFor();
    expect(await page.isVisible("#typed")).toBe(false);
    failing = false;
    await again.click();
    await page.waitForFunction(() => (document.getElementById("typed") as HTMLInputElement | null)?.offsetParent);
    expect(await page.inputValue("#typed")).toBe("half a sentence");
  });

  it("covers the page while its tab is out of sight, still prints it, and gives back the place and the box (roll-106 Q05 J01-1)", async () => {
    const page = await saved();
    const rule = readFileSync(root + "app/globals.css", "utf8").match(/@media screen \{ html\[data-kw-away\].*\}/)![0];
    await page.addStyleTag({ content: rule });
    await page.evaluate(() => { document.body.style.minHeight = "5000px"; });
    await page.fill("#typed", "half a sentence");
    await page.evaluate(() => scrollTo(0, 900));
    const at = await page.evaluate(() => scrollY); expect(at).toBeGreaterThan(0);
    const turn = (state: string) => page.evaluate((now) => {
      Object.defineProperty(document, "visibilityState", { value: now, configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
    }, state);
    await turn("hidden");
    expect(await page.isVisible("#held")).toBe(false);
    await page.emulateMedia({ media: "print" }); expect(await page.isVisible("#held")).toBe(true);
    await page.emulateMedia({ media: null });
    await turn("visible");
    await page.waitForFunction(() => !document.documentElement.hidden && document.getElementById("held")?.offsetParent);
    expect(await page.evaluate(() => [scrollY, document.activeElement?.id])).toEqual([at, "typed"]);
    expect(await page.inputValue("#typed")).toBe("half a sentence");
  });

  it("offers a way on when storage stops working while another tab signs out (R73 J01-9)", async () => {
    const page = await saved();
    await page.evaluate(() => {
      const send = () => dispatchEvent(new StorageEvent("storage", { key: "keepwise:sign-out-pending:v1:" + "a".repeat(32), newValue: "{}" }));
      send();
      Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
    });
    await hiddenNow(page);
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    expect(await page.isVisible("#held")).toBe(false);
  });

  it("tells the server a name is a guess only for a plain sign-out (roll-44 Q03 J01-6)", async () => {
    await saved();
    failing = true;
    const sentBy = async (press: (page: Page) => Promise<unknown>) => {
      const page = await open("/library");
      const [sent] = await Promise.all([page.waitForRequest((request) => request.method() === "POST"), press(page)]);
      return Object.fromEntries(new URLSearchParams(sent.postData()!));
    };
    refused = true;
    const everywhere = await sentBy((page) => page.getByRole("button", { name: "Sign out everywhere" }).click());
    expect(everywhere).toMatchObject({ owner: "a" }); expect(everywhere).not.toHaveProperty("guess");
    // The page that says a deletion must be tried again was made for nobody, so its form names no one, whichever adult's choices are
    // saved here: someone else may have signed in since, and their account must stay (roll-80 Q07 J01-1).
    failing = false; await saved(); session = null;
    const page = await open("/account/delete?state=retry");
    await ready(page);
    const [sent] = await Promise.all([page.waitForRequest((request) => request.method() === "POST"), page.click("#delete-account button")]);
    const deletion = Object.fromEntries(new URLSearchParams(sent.postData()!));
    expect(deletion).toMatchObject({ confirm: "delete", press: expect.any(String) });
    expect(deletion).not.toHaveProperty("owner"); expect(deletion).not.toHaveProperty("guess");
  });

  it.each([["Sign out and clear saved choices", true], ["#sign-out", false]])("when nobody was signed in, %s clears: %s (roll-44 Q03 J01-2)", async (button, clears) => {
    await saved(); session = null;
    // As the real route answers a name that was only guessed.
    await context.route("**/auth/sign-out", (route) => {
      const sent = new URLSearchParams(route.request().postData()!);
      return route.fulfill({ contentType: "text/html", body: `<script>location.replace("/sign-in?signed_out=1&press=${sent.get("press")}${sent.has("guess") ? "&nobody=1" : ""}")</script>` });
    });
    failing = clears;
    const page = await open(clears ? "/library" : "/sign-in");
    if (clears) {
      const press = page.getByRole("button", { name: button });
      await press.waitFor(); failing = false; await press.click();
    } else { await ready(page); await page.click(`${button} button`); }
    await page.waitForURL(/signed_out=1/);
    await ready(page);
    await page.waitForTimeout(300);
    expect(await plan(page)).toBe(clears ? null : "mine");
  });

  it("stays hidden in a third tab while one of two presses is still on its way (roll-44 Q03 J01-7)", async () => {
    const [first, second] = [await saved(), await open("/library")];
    await ready(second);
    const third = await open("/library");
    await ready(third);
    // The deletion is refused at once. The sign-out is slow.
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => { answer = resolve; });
    await context.route("**/auth/sign-out-everywhere", async (route) => { await waiting; session = null; await route.fulfill({ contentType: "text/html", body: "<script>location.replace('/sign-in?signed_out=everywhere')</script>" }); });
    refused = true;
    await first.click("#sign-out-everywhere button", { noWaitAfter: true });
    await hiddenNow(third);
    await second.evaluate(() => document.querySelector<HTMLButtonElement>("#delete-account button")!.click());
    await second.waitForURL((url) => url.searchParams.get("state") === "payment");
    await third.waitForTimeout(5000);
    expect(await third.evaluate(() => document.documentElement.hidden)).toBe(true);
    answer();
    await expect.poll(() => third.evaluate(() => !document.documentElement.hidden && !document.querySelector("[inert]")).catch(() => false), { timeout: 20_000 }).toBe(true);
  });

  it("asks the server itself before a signed-out page shows something new (roll-44 Q03 J01-5)", async () => {
    session = null;
    const page = await context.newPage();
    await page.addInitScript(() => { Object.assign(window, { nobody: true }); });
    await page.goto(site + "/account/delete");
    await ready(page);
    const news = () => page.evaluate(() => document.getElementById("news")?.textContent ?? null);
    const refresh = (text: string) => page.evaluate((news) => { Object.assign(window, { news }); (window as unknown as { refresh: () => void }).refresh(); }, text);
    await refresh("Still nobody");
    await expect.poll(news).toBe("Still nobody");
    // Someone signs in here meanwhile, and the server is slow to say so.
    let answer = () => {};
    await context.route("**/check", async (route) => { await new Promise<void>((resolve) => { answer = resolve; }); await route.fulfill({ json: signedIn() }); });
    await page.evaluate(() => { (window as unknown as { kept: boolean }).kept = true; });
    await refresh("Too late");
    await page.waitForTimeout(500);
    expect(await news()).toBe("Still nobody");
    answer();
    await page.waitForFunction(() => !(window as unknown as { kept?: boolean }).kept);
  });

  it("shows what waited once the page's own next question is answered (roll-44 Q03 J01-11)", async () => {
    made = "a";
    const page = await saved();
    failing = true;
    await page.evaluate(() => { Object.assign(window, { news: "New" }); (window as unknown as { refresh: () => void }).refresh(); });
    await page.getByRole("button", { name: "Try again" }).waitFor();
    failing = false; // It asks again by itself after two seconds.
    await expect.poll(() => page.evaluate(() => document.getElementById("news")?.textContent ?? null), { timeout: 15_000 }).toBe("New");
    expect(await page.isVisible("#held")).toBe(true);
  });

  it("says signed out only once the check has found nobody signed in (R73 J01-10)", async () => {
    session = signedIn();
    const other = await open("/sign-in?signed_out=1");
    await ready(other);
    expect(await other.textContent("#held")).not.toContain("You are signed out");
    session = null;
    const page = await open("/sign-in?signed_out=1");
    await ready(page);
    await expect.poll(() => page.textContent("#held")).toContain("You are signed out on this browser.");
  });

  it("keeps the sign-in form open, and the plan hidden but kept, while the server can't say who is signed in", async () => {
    await saved(); failing = true;
    const page = await open("/sign-in");
    await ready(page);
    expect(await page.evaluate(() => document.body.innerText)).not.toContain("Saved choices are unavailable");
    expect(await plan(page)).toBe("mine");
    // Signing in again as the same adult opens it.
    failing = false;
    const again = await open("/library");
    await ready(again);
    expect(await plan(again)).toBe("mine");
    // A page made for an adult, any other page, and a sign-out that isn't confirmed all stay shut.
    failing = true; made = "a";
    await (await open("/sign-in")).getByText("Saved choices are unavailable").waitFor();
    made = "";
    for (const path of ["/library", "/sign-in?signed_out=1", "/sign-in?reason=still-signed-in"]) await (await open(path)).getByText("Saved choices are unavailable").waitFor();
  });

  it("takes the press and the coded adult out of the address once they have been read (roll-80 Q14 J01-5)", async () => {
    const page = await saved();
    await page.click("#delete-account button");
    await page.waitForURL((url) => url.searchParams.get("state") === "done");
    await ready(page);
    await expect.poll(() => new URL(page.url()).search).toBe("?state=done");
    expect(await plan(page)).toBeNull();
  });

  it("puts an open dialog away while the retry screen shows, and brings it back with the page (roll-80 Q14 J01-4)", async () => {
    const page = await saved();
    // Outside the page's own part of the document, as the portals are.
    await page.evaluate(() => { const box = document.createElement("dialog"); box.id = "box"; box.textContent = "Private"; document.body.append(box); box.showModal(); });
    failing = true;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const again = page.getByRole("button", { name: "Try again" });
    await again.waitFor();
    expect(await page.isVisible("#box")).toBe(false);
    failing = false;
    await again.click({ timeout: 3000 });
    await page.waitForSelector("#box", { state: "visible" });
    expect(await page.evaluate(() => document.querySelector("#box")!.matches(":modal"))).toBe(true);
  });

  it("keeps it when the deletion was refused, and after that sign-in's hour ends", async () => {
    const page = await saved();
    refused = true;
    await page.click("#delete-account button");
    await page.waitForURL((url) => url.searchParams.get("state") === "payment");
    await ready(page);
    session = null;
    const again = await open("/account/delete?state=done");
    await ready(again);
    expect(await plan(again)).toBe("mine");
  });

  it.each([[true, "Sign out and clear saved choices"], [false, "Sign out"]])("offers to try again when the check gets no answer, and says what signing out there does (plan here: %s)", async (here, label) => {
    if (here) await (await saved()).close();
    silent = true;
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(site + "/library");
    await page.waitForFunction(() => document.querySelector("[inert]"));
    await page.clock.fastForward(15_000);
    await page.getByRole("heading", { name: "Saved choices are unavailable" }).waitFor();
    await page.getByRole("button", { name: "Try again" }).waitFor();
    await page.getByRole("button", { name: label, exact: true }).waitFor();
  });
}, 60_000);
