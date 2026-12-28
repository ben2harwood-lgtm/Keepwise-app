import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { build } from "vite";
import { expect, it } from "vitest";

const chrome = process.env.KEEPWISE_FIN_T6_CHROME;
const origin = "https://fin-t6-fixture.test";

// Private synthetic fixture dated 2026-12-04. Reuses t7's in-memory Vite/Playwright
// fixture pattern: no server, external fetch, account, real secret or saved input.
it.skipIf(!chrome)("checks only chosen text, edits and recovers locally with denied network/storage", async () => {
  const built = await build({
    configFile: false, root: fileURLToPath(new URL("./browser", import.meta.url)), logLevel: "error",
    build: { write: false, minify: false },
  });
  if (Array.isArray(built) || !("output" in built)) throw new Error("Expected one fixture build");
  const files = new Map(built.output.map((file) => [
    `/${file.fileName}`, file.type === "chunk" ? file.code : Buffer.from(file.source),
  ]));
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: "block" });
    const requests: string[] = [];
    const errors: string[] = [];
    context.on("request", (request) => requests.push(request.url()));
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const body = url.origin === origin ? files.get(path) : undefined;
      if (body === undefined) return route.abort();
      await route.fulfill({ body, contentType: path.endsWith(".js") ? "text/javascript" : "text/html" });
    });
    // Any attempted persistence fails; checking must still work and recover.
    await context.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage denied"); } });
      Object.defineProperty(window, "sessionStorage", { get() { throw new Error("Storage denied"); } });
      Object.defineProperty(window, "indexedDB", { get() { throw new Error("Storage denied"); } });
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(origin);
    const input = page.getByLabel("Text to check");
    const run = page.getByRole("button", { name: "Check this text", exact: true });
    const status = page.getByRole("status");
    await input.waitFor();
    const loaded = requests.length;
    expect(await page.getByText(/can miss secrets, names and other identifying details/).count()).toBe(1);
    await page.keyboard.press("Tab");
    expect(await page.getByRole("button", { name: "Load a fictional example" }).evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Enter");
    expect(await input.evaluate((el) => el === document.activeElement)).toBe(true);
    expect(await status.innerText()).toContain("Choose Check this text");
    expect(await page.locator("mark").count()).toBe(0);
    await page.keyboard.press("Tab");
    expect(await run.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Enter");
    await page.getByText(/^2 details to review\. This is not a full list/).waitFor();
    expect(await page.getByRole("heading", { name: "What this check can’t spot" }).count()).toBe(1);
    expect(await page.getByRole("heading", { name: "What to do next" }).count()).toBe(1);
    await page.getByRole("button", { name: "Edit detail 1 in text", exact: true }).click();
    expect(await input.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe("organiser@example.test");
    await page.keyboard.insertText("the fictional club");
    expect(await page.locator("mark").count()).toBe(0); // stale findings removed on edit
    await run.click();
    await page.getByText(/^1 detail to review\./).waitFor();
    await page.getByRole("button", { name: "Replace detail 1 with “[removed]”", exact: true }).click();
    await run.click();
    expect(await status.innerText()).toContain("No supported pattern was found");
    expect(await status.innerText()).toContain("That does not mean it is fine to share.");
    expect(await page.getByRole("heading", { name: "What this check can’t spot" }).count()).toBe(1);

    await input.fill("Robin Example is 11 and goes to Pretend Primary School. He has ADHD. We live at 14 Pretend Road, ZZ99 9ZZ.");
    await run.click();
    await page.getByText(/^6 details to review\./).waitFor();
    await page.getByRole("button", { name: "Replace detail 3 with “a school in our town”", exact: true }).click();
    expect(await input.inputValue()).toContain("goes to a school in our town.");

    const previous = await input.inputValue();
    await input.fill("x".repeat(4001));
    expect(await status.innerText()).toContain("was not kept or checked");
    expect(await input.inputValue()).toBe(previous);
    await input.fill("fictional@example.test ".repeat(61));
    await run.click();
    expect(await status.innerText()).toContain("stopped before it could finish");
    expect(await page.locator("mark").count()).toBe(0);

    await context.setOffline(true);
    await input.fill("Full name: Fictional Organiser");
    await run.click();
    await page.getByText(/^1 detail to review\./).waitFor();
    expect(await page.locator("mark").innerText()).toBe("Fictional Organiser");
    // CSS zoom exercises this isolated component at doubled layout scale;
    // actual application/browser 200% zoom and shared focus styles stay a gate.
    await page.evaluate(() => { document.body.style.zoom = "2"; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Clear text and results" }).click();
    expect(await input.inputValue()).toBe("");
    expect(await input.evaluate((el) => el === document.activeElement)).toBe(true);
    await run.click();
    expect(await status.innerText()).toContain("Add some text before checking.");
    await input.fill("Full name: Fictional Temporary Organiser");
    await run.click();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    await page.waitForFunction(() => (document.getElementById("prompt-privacy-text") as HTMLTextAreaElement).value === "");
    expect(await page.locator("mark").count()).toBe(0);
    expect(requests.slice(loaded)).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    expect(errors).toEqual([]);
    expect(page.url()).toBe(`${origin}/`);
  } finally {
    await browser.close();
  }
}, 35_000);
