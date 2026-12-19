// Offline UI walk only. The server action is a test double. Real authorization and storage have separate suites.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const url = "https://circle.example.test/circle";
const css = ["tokens", "brand"].map(file => readFileSync("app/" + file + ".css", "utf8")).join("\n");
const bundle = await build({
  stdin: { contents: `
    import { createRoot } from "react-dom/client";
    import { Circle } from "./app/circle/Circle";
    createRoot(document.getElementById("app")).render(<Circle payer={window.payer} callAction={window.callAction} />);
  `, resolveDir: process.cwd(), loader: "tsx" },
  bundle: true, jsx: "automatic", write: false,
});
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 1280]) {
    const id = crypto.randomUUID(), token = "t".repeat(43);
    let sealed, joined = false;
    const calls = [];
    async function open(payer, address) {
      const page = await browser.newPage({ viewport: { width, height: 812 } });
      page.setDefaultTimeout(5000);
      await page.route("**/*", route => route.request().url() === url
        ? route.fulfill({ contentType: "text/html", body: '<!doctype html><style>' + css + '</style><div id="app"></div>' })
        : route.abort());
      await page.exposeFunction("callAction", request => {
        calls.push(request.action);
        if (request.action === "invite" && payer && request.consent) {
          sealed = request.sealed;
          return { status: "pending", id, token };
        }
        if (request.action === "accept" && !payer && request.consent && request.token === token) joined = true;
        if (request.action === "remove" && request.id === id) { sealed = undefined; joined = false; }
        if (joined) return payer ? { status: "owner", id } : { status: "guest", id, sealed };
        return sealed && payer ? { status: "pending", id } : { status: "none" };
      });
      await page.goto(address);
      await page.evaluate(value => { window.payer = value; }, payer);
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      return page;
    }
    const owner = await open(true, url);
    await owner.getByLabel(/Practise calling/).check();
    await owner.getByLabel(/agree to share/).check();
    await owner.getByText("Create personal link").click();
    const link = await owner.getByLabel("Personal link", { exact: true }).inputValue();
    assert.ok(link.startsWith(url + "#"));
    const guest = await open(false, link);
    await guest.getByText("Join plan", { exact: true }).click();
    assert.ok(!calls.includes("accept"));
    await guest.getByLabel(/agree to join/).check();
    await guest.getByText("Join plan", { exact: true }).click();
    await guest.getByLabel(/Show “Practise/).check();
    assert.equal(guest.url(), url);
    const count = calls.length;
    await guest.getByLabel(/^Practise calling/).check();
    assert.equal(calls.length, count);
    await owner.getByText("Refresh plan").click();
    await owner.getByLabel(/Choose a time/).check();
    assert.equal(await owner.getByText(/Practise calling/).count(), 0);
    assert.equal(await guest.getByText(/Choose a time/).count(), 0);
    for (const page of [guest, owner]) {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    const [actor, other] = width === 375 ? [guest, owner] : [owner, guest];
    await actor.getByText(width === 375 ? "Remove me" : "Remove other adult").click();
    await actor.getByText(/Both accounts remain/).waitFor();
    await other.getByText("Refresh plan").click();
    await other.getByText("My actions").waitFor({ state: "detached" });
    assert.equal(sealed, undefined);
    await guest.close();
    await owner.close();
    console.log(width, "two-adult component walk passed");
  }
} finally { await browser.close(); }
