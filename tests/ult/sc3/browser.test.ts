import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContext, type Locator } from "playwright-core";
import { build } from "vite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const chrome = process.env.KEEPWISE_SC3_CHROME;
const origin = "https://request-check.test";
const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "worker-src blob:",
  "connect-src 'none'", "object-src 'none'", "frame-src 'none'", "base-uri 'none'",
  "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

async function paste(editor: Locator, text: string, format: "plain" | "image" = "plain") {
  await editor.evaluate((element, { text, format }) => {
    const data = new DataTransfer();
    if (format === "image") data.items.add(new File([], "fictional.png", { type: "image/png" }));
    else {
      data.setData("text/plain", text);
      data.setData("text/html", "<b>different clipboard representation</b>");
    }
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, { text, format });
}

describe.skipIf(!chrome)("SC3 isolated browser fixture", () => {
  let browser: Browser;
  let context: BrowserContext;
  let requests: string[];
  let logs: string[];
  const files = new Map<string, string | Buffer>();

  beforeAll(async () => {
    const built = await build({
      configFile: false,
      root: fileURLToPath(new URL("./browser", import.meta.url)),
      logLevel: "error",
      build: { write: false, minify: false },
    });
    if (Array.isArray(built) || !("output" in built)) throw new Error("Expected a single fixture build");
    for (const file of built.output) {
      const content = file.type === "chunk" ? file.code : file.source;
      files.set(`/${file.fileName}`, typeof content === "string" ? content : Buffer.from(content));
    }
    browser = await chromium.launch({ executablePath: chrome, headless: true });
  }, 30_000);

  beforeEach(async () => {
    requests = [];
    logs = [];
    context = await browser.newContext({ viewport: { width: 375, height: 800 } });
    context.on("request", (request) => requests.push(request.url()));
    context.on("console", (message) => {
      if (!message.text().startsWith("%cDownload the React DevTools for a better development experience:")) {
        logs.push(message.text());
      }
    });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = files.get(path);
      if (body === undefined) return route.fulfill({ status: 204 });
      const contentType = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
      await route.fulfill({ body, contentType, headers: { "Content-Security-Policy": policy } });
    });
  });

  afterEach(async () => { await context?.close(); });
  afterAll(async () => { await browser?.close(); });

  it("checks reviewed text on demand offline, exposes exact words and keeps input out of requests, storage and logs", async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(4_000);
    page.on("pageerror", (error) => logs.push(error.message));
    await page.goto(origin);
    const editor = page.getByRole("textbox", { name: "Message text" });
    const language = page.getByLabel("Language of the selected text");
    await editor.waitFor();
    const opened = requests.length;
    const text = "🏡 Send your\r\none-time code. Act now. Send your\r\none-time code.\nALDER-FICTIONAL\n<b>https://quiet.invalid/path</b>";
    await paste(editor, text);
    expect(await editor.inputValue()).toBe(text.replace(/\r\n/g, "\n"));
    expect(await page.getByRole("heading", { name: "Requests to check" }).count()).toBe(0);
    await editor.evaluate((element) => {
      const textbox = element as HTMLTextAreaElement;
      textbox.focus();
      const start = textbox.value.indexOf("ALDER-FICTIONAL");
      textbox.setSelectionRange(start, start + "ALDER-FICTIONAL".length);
    });
    await page.getByRole("button", { name: "Redact selected text" }).click();
    expect(await editor.inputValue()).toContain("[redacted]");
    expect(await editor.inputValue()).not.toContain("ALDER-FICTIONAL");

    await context.setOffline(true);
    await language.selectOption("en");
    await page.getByRole("button", { name: "Run check" }).press("Enter");
    const result = page.getByRole("heading", { name: "Requests to check" });
    await result.waitFor();
    expect(await result.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(await page.locator("mark").allTextContents()).toEqual(["Send your\none-time code", "Send your\none-time code"]);
    expect(await page.getByText("There is also a time or pressure cue.").count()).toBe(2);
    expect(await page.getByText(/route you already use and check/).count()).toBe(1);
    await page.getByText("Review our urgent-request checking routine").press("Enter");
    await page.getByText(/Practise together with a made-up request/).waitFor();
    expect(await page.locator("a, form, b, iframe, img").count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    expect(requests.slice(opened)).toEqual([]);

    await page.getByRole("button", { name: "Select request 2 in text" }).press("Enter");
    expect(await editor.evaluate((element) => {
      const textbox = element as HTMLTextAreaElement;
      return textbox === document.activeElement && textbox.selectionStart === textbox.value.lastIndexOf("Send")
        && textbox.value.slice(textbox.selectionStart, textbox.selectionEnd) === "Send your\none-time code";
    })).toBe(true);
    await page.getByRole("button", { name: "Clear", exact: true }).press("Enter");
    expect(await editor.inputValue()).toBe("");
    expect(await language.inputValue()).toBe("");
    expect(await page.locator("mark").count()).toBe(0);
    expect(await editor.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(await page.evaluate(async () => ({
      local: localStorage.length, session: sessionStorage.length, databases: await indexedDB.databases(),
      caches: await caches.keys(), forms: document.forms.length,
    }))).toEqual({ local: 0, session: 0, databases: [], caches: [], forms: 0 });
    expect(await context.cookies()).toEqual([]);
    expect(context.serviceWorkers()).toEqual([]);
    expect(logs).toEqual([]);

    await context.setOffline(false);
    await paste(editor, "Use the new bank details. Act now.");
    await language.selectOption("en");
    await page.getByRole("button", { name: "Run check" }).click();
    await result.waitFor();
    expect(await page.locator("mark").allTextContents()).toEqual(["Use the new bank details"]);
    expect(requests.slice(opened)).toEqual([]);
    await page.reload();
    expect(await editor.inputValue()).toBe("");
    expect(await language.inputValue()).toBe("");
    expect(await page.locator("mark").count()).toBe(0);
    expect(requests.every((url) => !url.includes("ALDER") && !url.includes("quiet.invalid") && !url.includes("bank"))).toBe(true);
  }, 15_000);

  it("keeps supported no-match, unsupported, unavailable and expired outcomes distinct", async () => {
    const page = await context.newPage();
    await page.goto(origin);
    const editor = page.getByRole("textbox", { name: "Message text" });
    const language = page.getByLabel("Language of the selected text");
    const run = page.getByRole("button", { name: "Run check" });
    const couldNotAnalyse = page.getByRole("heading", { name: "Couldn’t analyse" });

    for (const input of ["Appointment reminder. Arrive early.", "Never send your one-time code.", "Can you help with this?"]) {
      await editor.fill(input);
      await language.selectOption("en");
      await run.click();
      await page.getByRole("heading", { name: "No supported request identified" }).waitFor();
      expect(await page.getByText(/who sent the message or whether/).count()).toBe(1);
      expect(await page.locator("mark").count()).toBe(0);
    }
    await editor.fill("決済のお願い");
    await language.selectOption("en");
    await run.click();
    await couldNotAnalyse.waitFor();
    await paste(editor, "", "image");
    await couldNotAnalyse.waitFor();
    expect(await run.isDisabled()).toBe(true);
    await paste(editor, "x".repeat(8_001));
    expect(await editor.inputValue()).toBe("決済のお願い");
    expect(await page.getByText(/Choose a section of up to 8,000/).count()).toBe(1);

    await page.goto(`${origin}/?fixture=expired`);
    await editor.fill("Send your one-time code.");
    await language.selectOption("en");
    await run.click();
    await couldNotAnalyse.waitFor();
    expect(await page.locator("mark").count()).toBe(0);
    expect(await page.getByText(/route you already use and check/).count()).toBe(0);
    await page.goto(`${origin}/?fixture=unavailable`);
    expect(await editor.count()).toBe(0);
  });

  it("requires the user to confirm English and does not analyse other or unknown languages", async () => {
    const page = await context.newPage();
    let workers = 0;
    page.on("worker", () => { workers += 1; });
    await page.goto(origin);
    const language = page.getByLabel("Language of the selected text");
    const editor = page.getByRole("textbox", { name: "Message text" });
    const run = page.getByRole("button", { name: "Run check" });
    const text = "Veuillez envoyer le code à usage unique.";
    await editor.fill(text);
    expect(await run.isDisabled()).toBe(true);
    await language.selectOption("other");
    await run.click();
    const unsupported = page.getByRole("heading", { name: "Couldn’t analyse" });
    await unsupported.waitFor();
    expect(await unsupported.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(await page.getByRole("heading", { name: "No supported request identified" }).count()).toBe(0);
    expect(await editor.inputValue()).toBe(text);
    expect(workers).toBe(0);
    await language.selectOption("en");
    expect(await unsupported.count()).toBe(0);
    await editor.fill("Send your one-time code.");
    expect(await run.isDisabled()).toBe(true);
    await language.selectOption("en");
    await run.click();
    await page.getByRole("heading", { name: "Requests to check" }).waitFor();
    expect(await page.locator("mark").allTextContents()).toEqual(["Send your one-time code"]);
    await editor.fill(text);
    expect(await language.inputValue()).toBe("");
    expect(await run.isDisabled()).toBe(true);
    expect(await page.locator("mark").count()).toBe(0);
  });

  it("cancels, times out, fails closed and clears a restored page", async () => {
    const page = await context.newPage();
    await page.goto(`${origin}/?fixture=pending`);
    const editor = page.getByRole("textbox", { name: "Message text" });
    const language = page.getByLabel("Language of the selected text");
    const run = page.getByRole("button", { name: "Run check" });
    await editor.fill("Send your one-time code.");
    await language.selectOption("en");
    await run.click();
    await page.getByRole("button", { name: "Cancel check" }).click();
    await page.getByText("You stopped the check.").waitFor();
    await run.click();
    await page.getByText("The check took too long to finish.").waitFor();
    await run.click();
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    expect(await editor.inputValue()).toBe("");
    expect(await page.getByRole("heading", { name: "Couldn’t analyse" }).count()).toBe(0);

    await page.goto(`${origin}/?fixture=error`);
    await editor.fill("Fictional private request");
    await language.selectOption("en");
    await run.click();
    await page.getByRole("heading", { name: "Couldn’t analyse" }).waitFor();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
    expect(await editor.inputValue()).toBe("");
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    expect(await editor.inputValue()).toBe("");
    expect(await page.getByRole("heading", { name: "Couldn’t analyse" }).count()).toBe(0);
    expect(logs).toEqual([]);
  });
});
