import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { build } from "vite";
import { expect, it } from "vitest";

const chrome = process.env.KEEPWISE_C2PA_CHROME;
const origin = "https://credentials-fixture.test";
const external = "https://external-manifest.invalid/fixture.c2pa";
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.jpg`, import.meta.url));

function withRemoteReference(plain: Buffer) {
  const xmp = Buffer.from(`http://ns.adobe.com/xap/1.0/\0<x xmlns:dcterms="http://purl.org/dc/terms/" dcterms:provenance="${external}"/>`);
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xffe1);
  header.writeUInt16BE(xmp.length + 2, 2);
  return Buffer.concat([plain.subarray(0, 2), header, xmp, plain.subarray(2)]);
}

it.skipIf(!chrome)("runs the exact C2PA worker on synthetic files with no external requests", async () => {
  const built = await build({
    configFile: false, root: fileURLToPath(new URL("./browser", import.meta.url)), logLevel: "error",
    build: { write: false, minify: false },
  });
  if (Array.isArray(built) || !("output" in built)) throw new Error("Expected one fixture build");
  const files = new Map(built.output.map((file) => [
    `/${file.fileName}`, { body: file.type === "chunk" ? file.code : Buffer.from(file.source) },
  ]));
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: "block" });
    const requests: string[] = [];
    const denied: string[] = [];
    let workers = 0;
    context.on("request", (request) => requests.push(request.url()));
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = url.origin === origin && files.get(path);
      if (!file) {
        denied.push(url.href);
        return route.abort();
      }
      const contentType = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
      await route.fulfill({ ...file, contentType, headers: {
        // Let the interception above see any external attempt rather than masking it with CSP.
        "Content-Security-Policy": "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src blob:; connect-src * data:; form-action 'none'",
      } });
    });
    const page = await context.newPage();
    page.on("worker", () => { workers += 1; });
    await page.goto(origin);
    const input = page.getByLabel("JPEG to examine");
    const run = page.getByRole("button", { name: "Examine JPEG locally" });
    await input.waitFor();
    expect(workers).toBe(0);
    const opened = requests.length;

    async function check(buffer: Buffer, expected: string) {
      await input.setInputFiles({ name: "fictional.jpg", mimeType: "image/jpeg", buffer });
      await run.click();
      await page.getByText(expected, { exact: true }).waitFor();
    }

    const unsigned = fixture("unsigned");
    await check(withRemoteReference(unsigned), "External or extended provenance is outside this reader");
    expect(workers).toBe(0);
    expect(requests.slice(opened)).toEqual([]);

    const signed = fixture("signed");
    await check(signed, "The file hash and claim signature passed the local check");
    expect(workers).toBe(1);
    expect(await page.getByText("Synthetic image demo", { exact: true }).count()).toBe(1);
    expect(await page.getByText(/Signer trust, current revocation status/).count()).toBe(1);
    const warmed = requests.length;
    await context.setOffline(true);
    await check(unsigned, "No embedded manifest found");

    const tampered = Buffer.from(signed);
    const scan = tampered.lastIndexOf(Buffer.from([0xff, 0xda]));
    expect(scan).toBeGreaterThan(0);
    tampered[scan + 2 + tampered.readUInt16BE(scan + 2)] ^= 1;
    await check(tampered, "Could not confirm the embedded record locally");
    await check(Buffer.from([0xff, 0xd8, 0xff, 0xeb, 0x00, 0x02, 0xff, 0xd9]), "Could not confirm the embedded record locally");

    expect(workers).toBe(3);
    expect(requests.slice(warmed)).toEqual([]);
    expect(denied).toEqual([]);
    expect(requests.every((url) => new URL(url).origin === origin && !url.includes("fictional.jpg"))).toBe(true);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  } finally {
    await browser.close();
  }
}, 35_000);
