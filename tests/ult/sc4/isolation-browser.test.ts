import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page, type Request } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildRequestCheck, requestPath } from "../../../features/request-check/isolated/build.mjs";
import { serveRequestCheck } from "../../../features/request-check/isolated/serve.mjs";

const chrome = process.env.KEEPWISE_SC4_CHROME;
const canary = "LOCAL-SC4-CEDAR";
const text = `Send your one-time code. ${canary} <img src="https://unused.invalid/check">.`;
type Served = Awaited<ReturnType<typeof serveRequestCheck>>;
type RequestTrace = { url: string; method: string; body: string | null; headers: Record<string, string> };

async function capture(request: Request): Promise<RequestTrace> {
  const url = request.url();
  // A worker can be terminated before Chromium sends the blob request's final DevTools headers.
  const headers = url.startsWith("blob:") ? request.headers() : await request.allHeaders();
  return { url, method: request.method(), body: request.postData(), headers };
}

function isLocalWorker(request: RequestTrace, origin: string) {
  const url = new URL(request.url);
  return url.protocol === "blob:" && url.origin === origin && request.method === "GET" && request.body === null
    && !request.headers.cookie && !request.headers.authorization;
}

async function confirmOnlyLocalWorkers(events: Array<Promise<RequestTrace>>, origin: string) {
  const requests = await Promise.all(events);
  expect(requests.filter((request) => !isLocalWorker(request, origin))).toEqual([]);
}

async function confirmNoStorage(page: Page, context: BrowserContext) {
  expect(await page.evaluate(async () => ({
    local: localStorage.length, session: sessionStorage.length, databases: await indexedDB.databases(),
    caches: await caches.keys(), workers: (await navigator.serviceWorker.getRegistrations()).length,
    cookie: document.cookie, state: history.state, formCount: document.forms.length,
  }))).toEqual({ local: 0, session: 0, databases: [], caches: [], workers: 0, cookie: "", state: null, formCount: 0 });
  expect(await context.cookies()).toEqual([]);
  expect(context.serviceWorkers()).toEqual([]);
}

describe.skipIf(!chrome)("SC4 request checker over real loopback HTTP", () => {
  let browser: Browser;
  let context: BrowserContext;
  let preview: Served;
  let proof: Served;
  let trace: Array<Promise<RequestTrace>>;
  let logs: string[];
  const serverTrace: Array<{ status: number; path: string | null }> = [];

  beforeAll(async () => {
    const publicationFixture = fileURLToPath(new URL("./publication-fixture.ts", import.meta.url));
    // Both modes run the same build and HTTP server code. Only the proof receives fictional content.
    preview = await serveRequestCheck(await buildRequestCheck());
    proof = await serveRequestCheck(await buildRequestCheck(publicationFixture), (entry) => serverTrace.push(entry));
    browser = await chromium.launch({ executablePath: chrome, headless: true });
  }, 35_000);

  beforeEach(async () => {
    trace = [];
    logs = [];
    serverTrace.length = 0;
    context = await browser.newContext({ viewport: { width: 375, height: 800 } });
    context.on("request", (request) => trace.push(capture(request)));
    context.on("console", (message) => logs.push(message.text()));
    context.on("page", (page) => {
      page.setDefaultTimeout(5_000);
      page.setDefaultNavigationTimeout(5_000);
      page.on("pageerror", (error) => logs.push(error.message));
    });
  });

  afterEach(async () => { await context?.close(); });
  afterAll(async () => {
    await browser?.close();
    await proof?.close();
    await preview?.close();
  });

  it("serves the actual CSP and leaves the normal build without an editor", async () => {
    const page = await context.newPage();
    const response = await page.goto(preview.url);
    await page.getByText(/current checking rules and guidance are unavailable/).waitFor();
    expect(await page.getByRole("textbox").count()).toBe(0);
    expect(response?.headers()["content-security-policy"]).toMatch(/script-src 'sha256-[^']+'/);
    expect(response?.headers()["content-security-policy"]).toContain("connect-src 'none'");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    expect(response?.headers()["set-cookie"]).toBeUndefined();
    expect((await context.request.post(preview.url, { data: "synthetic rejected body" })).status()).toBe(405);
    expect((await context.request.get(preview.url + "?not-a-route")).status()).toBe(404);
    expect((await context.request.get(preview.url, { headers: { Cookie: "test-only=discard" } })).status()).toBe(400);
    expect(logs).toEqual([]);
  });

  it("checks online and offline without requests or storage and clears on navigation and reload", async () => {
    const page = await context.newPage();
    await page.goto(proof.url);
    const editor = page.getByRole("textbox", { name: "Message text" });
    const language = page.getByLabel("Language of the selected text");
    const run = page.getByRole("button", { name: "Run check" });
    const result = page.getByRole("heading", { name: "Requests to check" });
    await editor.waitFor();
    await page.waitForLoadState("networkidle", { timeout: 4_000 });
    const browserOpened = trace.length;
    const serverOpened = serverTrace.length;

    await editor.fill(text);
    await language.selectOption("en");
    await run.click();
    await result.waitFor();
    expect(await page.locator("mark").allTextContents()).toEqual(["Send your one-time code"]);
    expect(await page.locator("img, a, form, iframe").count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await confirmNoStorage(page, context);

    await page.getByRole("button", { name: "Clear", exact: true }).click();
    expect(await editor.inputValue()).toBe("");
    expect(await page.locator("mark").count()).toBe(0);
    await context.setOffline(true);
    await editor.fill(text);
    await language.selectOption("en");
    await run.click();
    await result.waitFor();
    expect(await page.locator("mark").allTextContents()).toEqual(["Send your one-time code"]);
    await confirmNoStorage(page, context);
    await confirmOnlyLocalWorkers(trace.slice(browserOpened), proof.origin);
    expect(serverTrace.slice(serverOpened)).toEqual([]);
    await context.setOffline(false);

    // Use real top-level history navigation. This covers the browser's actual restoration choice.
    await page.goto("about:blank");
    await page.goBack();
    await editor.waitFor();
    expect(await editor.inputValue()).toBe("");
    expect(await page.locator("mark").count()).toBe(0);
    await page.goForward();
    expect(page.url()).toBe("about:blank");
    await page.goBack();
    await editor.waitFor();
    expect(await editor.inputValue()).toBe("");
    await editor.fill(text);
    await page.reload();
    expect(await editor.inputValue()).toBe("");
    await confirmNoStorage(page, context);

    const requests = await Promise.all(trace);
    expect(requests.every((request) => {
      if (isLocalWorker(request, proof.origin)) return true;
      const { url, body, headers, method } = request;
      const destination = new URL(url);
      return destination.origin === proof.origin
        && (destination.pathname === requestPath || destination.pathname.startsWith(requestPath + "assets/"))
        && !destination.search && method === "GET" && body === null && !headers.cookie && !headers.authorization;
    })).toBe(true);
    const captured = JSON.stringify({ requests, logs, serverTrace });
    expect(captured).not.toContain(canary);
    expect(captured).not.toContain("unused.invalid");
    expect(logs).toEqual([]);
  }, 20_000);

  it("blocks connection attempts in both the document and its blob workers", async () => {
    const page = await context.newPage();
    await page.goto(proof.url);
    await page.getByRole("textbox").waitFor();
    await page.waitForLoadState("networkidle", { timeout: 4_000 });
    const browserOpened = trace.length;
    const serverOpened = serverTrace.length;

    const statuses = await page.evaluate(async () => {
      const result = await fetch("/fixed-unused-probe").then(() => "allowed", () => "blocked");
      const source = 'fetch("/fixed-unused-probe").then(() => postMessage("allowed"), () => postMessage("blocked"));';
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const worker = new Worker(url);
      try {
        const workerResult = await new Promise((resolve, reject) => {
          worker.onmessage = (event) => resolve(event.data);
          worker.onerror = reject;
        });
        return [result, workerResult];
      } finally {
        worker.terminate();
        URL.revokeObjectURL(url);
      }
    });
    expect(statuses).toEqual(["blocked", "blocked"]);
    await confirmOnlyLocalWorkers(trace.slice(browserOpened), proof.origin);
    expect(serverTrace.slice(serverOpened)).toEqual([]);
    expect(logs.filter((line) => /connect-src/.test(line)).length).toBeGreaterThan(0);
    expect(logs.every((line) => line.includes("fixed-unused-probe") && /Content Security Policy/.test(line))).toBe(true);
  });

  it("keeps cancellation, transport failure, expiry and withdrawal local", async () => {
    const page = await context.newPage();
    await page.addInitScript(() => {
      const NativeWorker = window.Worker;
      window.Worker = class ProofWorker extends NativeWorker {
        postMessage(message: unknown, options?: StructuredSerializeOptions | Transferable[]) {
          if (location.hash === "#cancel") return;
          if (location.hash === "#failure") throw new Error("Synthetic worker transport failure");
          if (Array.isArray(options)) super.postMessage(message, options);
          else super.postMessage(message, options);
        }
      };
    });
    for (const [state, failureText] of [
      ["cancel", "You stopped the check."],
      ["failure", "The check could not finish or the current guidance was unavailable."],
      ["expired", "Couldn’t analyse"],
      ["withdrawn", "Couldn’t analyse"],
    ]) {
      await page.goto("about:blank");
      await page.goto(proof.url + "#" + state);
      const editor = page.getByRole("textbox", { name: "Message text" });
      await editor.waitFor();
      await page.waitForLoadState("networkidle", { timeout: 4_000 });
      const browserOpened = trace.length;
      const serverOpened = serverTrace.length;
      await editor.fill(text);
      await page.getByLabel("Language of the selected text").selectOption("en");
      await page.getByRole("button", { name: "Run check" }).click();
      if (state === "cancel") await page.getByRole("button", { name: "Cancel check" }).click();
      await page.getByText(failureText, { exact: true }).first().waitFor();
      expect(await page.locator("mark").count()).toBe(0);
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      expect(await editor.inputValue()).toBe("");
      await confirmNoStorage(page, context);
      await confirmOnlyLocalWorkers(trace.slice(browserOpened), proof.origin);
      expect(serverTrace.slice(serverOpened)).toEqual([]);
      expect(logs).toEqual([]);
    }
  }, 20_000);
});
