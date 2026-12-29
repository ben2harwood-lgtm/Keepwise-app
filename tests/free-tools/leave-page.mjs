// Run with node tests/free-tools/leave-page.mjs. In a real browser: once someone leaves, the screen clears at once and
// Back doesn't return to the help page, however they jumped around it first. Every page is answered here, so no site is opened.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const { outputFiles } = await build({
  bundle: true, write: false, define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { LeavePage } from "./components/free-tools/LeavePage";
    createRoot(document.getElementById("root")).render(<>
      <a href="#other">Other help</a> <a href="#card">This help</a>
      <a href="#other" onClick={(event) => event.preventDefault()}>Handled here</a>
      <p id="other" style={{ marginTop: 3000 }}>Other card</p>
      <div id="card" style={{ marginTop: 3000 }}><LeavePage>Leave</LeavePage></div>
      <LeavePage to="https://www.bbc.co.uk/weather">Weather exit</LeavePage>
    </>);
  ` },
});
const { outputFiles: [early] } = await build({
  bundle: true, write: false, format: "esm", define: { "process.env.NODE_ENV": '"production"' },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import { EarlyLeave } from "./components/free-tools/EarlyLeave";
    export default EarlyLeave({ path: "/help" }).props.dangerouslySetInnerHTML.__html;
  ` },
});
const { default: earlyScript } = await import(`data:text/javascript;base64,${Buffer.from(early.text).toString("base64")}`);
const site = "https://site.test";
const help = `<!doctype html><html lang="en-GB"><body><div id="root"></div><script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: process.argv.slice(2) });
try {
  for (const app of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    let release;
    const slow = new Promise((resolve) => { release = resolve; });
    const exit = app ? `${site}/` : "https://www.bbc.co.uk/weather";
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      if (url === exit) await slow;
      await route.fulfill({ contentType: "text/html", body: url === `${site}/help` ? help : "<p>Another page</p>" });
    });
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    if (app) await page.evaluate(() => document.documentElement.setAttribute("data-app", "1"));

    await page.evaluate(() => history.replaceState({ router: "kept" }, ""));
    await page.getByText("Handled here").click();
    assert.equal(new URL(page.url()).hash, "", "a link the page deals with itself is left alone");
    await page.getByText("Other help").click();
    assert.equal(new URL(page.url()).hash, "#other");
    await page.getByText("This help").click();
    assert.equal(new URL(page.url()).hash, "#card");
    assert.ok(await page.evaluate(() => scrollY > 3000), "the jump link moves down the page");
    assert.deepEqual(await page.evaluate(() => history.state), { router: "kept" }, "Next can still come Back to this page");

    // Asked from inside the page, because the browser can't be questioned while the next page is loading.
    const words = page.waitForEvent("console", (message) => message.text().startsWith("words:"));
    await page.evaluate(() => window.addEventListener("click", () => console.log(`words:${document.title}|${document.body.innerText.trim()}`)));
    await page.getByText("Leave", { exact: true }).click({ noWaitAfter: true });
    assert.equal((await words).text(), "words:Open another page|Open another page", "clears before the next page loads");
    release();
    await page.waitForURL(exit);
    await page.goBack();
    assert.equal(page.url(), `${site}/before`);
    await page.close();
  }
  // A quick tap on a slow connection: the words are there, but the page's own scripts never arrive.
  for (const app of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const exit = app ? `${site}/` : "https://www.bbc.co.uk/weather";
    const waiting = `<!doctype html><html lang="en-GB"${app ? ' data-app="1"' : ""}><head><script>${earlyScript}</script></head><body><a href="#card">This help</a>
      <div id="card" style="margin-top:3000px"><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></div></body></html>`;
    await page.route("**/*", (route) => route.fulfill({ contentType: "text/html", body: route.request().url() === `${site}/help` ? waiting : "<p>Another page</p>" }));
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    await page.evaluate(() => history.replaceState({ kept: "yes" }, ""));
    await page.getByText("This help").click();
    assert.equal(new URL(page.url()).hash, "#card");
    assert.deepEqual(await page.evaluate(() => history.state), { kept: "yes" }, "an early jump keeps the page's own state");
    await page.getByText("Leave", { exact: true }).click();
    await page.waitForURL(exit);
    await page.goBack();
    assert.equal(page.url(), `${site}/before`, "Back skips the help page after an early tap");
    await page.close();
  }

  // A page that adds steps to the tab for its own screens (features/something-happened/ui/path.tsx). Neither Back nor Forward
  // may return to any of them, wherever on the page someone was, and with or without the page's scripts.
  for (const early of [false, true]) for (const app of [false, true]) for (const back of [0, 1, 2]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const exit = app ? `${site}/` : "https://www.bbc.co.uk/weather";
    const waiting = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></body></html>`;
    await page.route("**/*", (route) => route.fulfill({ contentType: "text/html", body: route.request().url() === `${site}/help` ? (early ? waiting : help) : "<p>Another page</p>" }));
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    if (app) await page.evaluate(() => document.documentElement.setAttribute("data-app", "1"));
    await page.evaluate(() => { history.replaceState({ kwSteps: 0 }, ""); history.pushState({ kwSteps: 1 }, ""); history.pushState({ kwSteps: 2 }, ""); });
    for (let step = 0; step < back; step += 1) await page.evaluate(() => new Promise((done) => { addEventListener("popstate", done, { once: true }); history.back(); }));
    const at = `early ${early}, app ${app}, ${back} back`;
    await page.getByText("Leave", { exact: true }).click();
    await page.waitForURL(exit);
    {
      assert.equal(await page.goForward(), null, `nothing ahead (${at})`);
      assert.equal(page.url(), exit, at);
      await page.goBack();
      assert.equal(page.url(), app ? `${site}/?` : `${site}/`, `Back finds KeepWise's first page (${at})`);
      assert.equal(await page.evaluate(() => document.body.innerText.trim()), "Another page", `loaded afresh (${at})`);
    }
    await page.goBack();
    assert.equal(page.url(), `${site}/before`, at);
    await page.close();
  }

  // Going back over the page's steps can be slow, or never happen. Only the first step is ever cleared, and there is always a
  // way out (roll-61 Q03 J01-3).
  for (const early of [false, true]) for (const slow of [800, "one at a time", null]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const waiting = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></body></html>`;
    await page.route("**/*", (route) => route.fulfill({ contentType: "text/html", body: route.request().url() === `${site}/help` ? (early ? waiting : help) : "<p>Another page</p>" }));
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    await page.evaluate((wait) => {
      history.replaceState({ kwSteps: 0 }, ""); history.pushState({ kwSteps: 1 }, ""); history.pushState({ kwSteps: 2 }, "");
      const go = history.go.bind(history);
      history.go = (by) => {
        // Landing on a step in between isn't arriving.
        if (wait === "one at a time") { go(-1); setTimeout(() => go(by + 1), 300); } else if (wait) setTimeout(() => go(by), wait);
      };
    }, slow);
    await page.getByText("Leave", { exact: true }).click();
    await page.waitForURL("https://www.bbc.co.uk/weather");
    if (slow) {
      assert.equal(await page.goForward(), null, `nothing ahead after a slow way back (early ${early})`);
      await page.goBack();
      assert.equal(page.url(), `${site}/`);
      await page.goBack();
      assert.equal(page.url(), `${site}/before`, `no step is left after a slow way back (early ${early})`);
    }
    await page.close();
  }

  // On a member page the way out is beside the words that wait for the sign-in, so it can be pressed and reached by keyboard.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const held = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><p><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></p><main><div inert><p>Help words</p><a href="#card">Card</a></div></main></body></html>`;
    await page.route("**/*", (route) => route.fulfill({ contentType: "text/html", body: route.request().url() === `${site}/help` ? held : "<p>Another page</p>" }));
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Leave", "it is the first thing the keyboard reaches");
    await page.keyboard.press("Enter");
    await page.waitForURL("https://www.bbc.co.uk/weather");
    await page.goBack();
    assert.equal(page.url(), `${site}/before`);
    await page.close();
  }

  // An early tap, then the page's scripts arrive and take over.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    let arrive;
    const scripts = new Promise((resolve) => { arrive = resolve; });
    const slowHelp = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><a href="#card">Early link</a><div id="root"></div><script src="/page.js" async></script></body></html>`;
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      if (url === `${site}/page.js`) { await scripts; return route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text }); }
      return route.fulfill({ contentType: "text/html", body: url.startsWith(`${site}/help`) ? slowHelp : "<p>Another page</p>" });
    });
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`, { waitUntil: "commit" });
    await page.getByText("Early link").click({ noWaitAfter: true });
    arrive();
    await page.getByText("Other help").click();
    await page.getByText("Leave", { exact: true }).click();
    await page.waitForURL("https://www.bbc.co.uk/weather");
    await page.goBack();
    assert.equal(page.url(), `${site}/before`, "Back skips the help page when the scripts take over from an early tap");
    await page.close();
  }
  // The next page never comes. The words that were here must not come back, and there must be a way on.
  for (const early of [false, true]) for (const app of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const exit = app ? `${site}/` : "https://www.bbc.co.uk/weather";
    const waiting = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><p>Help words</p><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></body></html>`;
    let stalled = true;
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url === exit && stalled) return route.fulfill({ status: 204 });
      return route.fulfill({ contentType: "text/html", body: url === `${site}/help` ? (early ? waiting : help) : "<p>Another page</p>" });
    });
    await page.goto(`${site}/before`);
    await page.goto(`${site}/help`);
    if (app) await page.evaluate(() => document.documentElement.setAttribute("data-app", "1"));
    await page.getByText("Leave", { exact: true }).click({ noWaitAfter: true });
    // Asked from inside the page, because Playwright's own locators wait for the page that never comes.
    const seen = () => page.evaluate(() => document.documentElement.innerText.trim());
    await page.waitForTimeout(500);
    assert.equal(await seen(), "Open another page", "only the link shows");
    assert.equal(await page.evaluate(() => document.title), "Open another page");
    // The page's own scripts arrive now and draw the whole page again.
    const flashed = await page.evaluate(() => new Promise((done) => {
      document.title = "Help";
      document.body.innerHTML = "<p>Help words</p>";
      requestAnimationFrame(() => done(document.documentElement.innerText.trim()));
    }));
    assert.equal(flashed, "Open another page", "late scripts can't bring the words back");
    assert.equal(await page.evaluate(() => document.title), "Open another page");
    // A late change to the words of the title alone, which is how React updates one that is already there.
    assert.equal(await page.evaluate(() => new Promise((done) => {
      document.querySelector("title").firstChild.nodeValue = "Help";
      requestAnimationFrame(() => done(document.title));
    })), "Open another page", "a late title can't come back");
    stalled = false;
    await page.keyboard.press("Enter");
    await page.waitForURL(exit);
    await page.goBack();
    assert.equal(page.url(), `${site}/before`, "Back skips the help page after the link");
    await page.close();
  }

  // Both handlers hear one press while the scripts take over. Only one may act, or each keeps replacing the other's link.
  for (const first of ["early", "page"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const both = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><div id="root"></div><script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;
    await page.route("**/*", (route) => (route.request().url() === `${site}/help`
      ? route.fulfill({ contentType: "text/html", body: both }) : route.fulfill({ status: 204 })));
    await page.goto(`${site}/help`);
    await page.getByText("Leave", { exact: true }).waitFor();
    const drawn = await page.evaluate(async (capture) => {
      document.addEventListener("click", window.kwEarlyLeave, capture);
      let changes = 0;
      new MutationObserver((list) => { changes += list.length; }).observe(document.body, { childList: true });
      [...document.querySelectorAll("a")].find((a) => a.textContent === "Leave").click();
      await new Promise((done) => setTimeout(done, 300));
      return { changes, words: document.body.innerText.trim() };
    }, first === "early");
    assert.deepEqual(drawn, { changes: 1, words: "Open another page" }, `the neutral screen settles when both hear the press (${first} first)`);
    await page.close();
  }

  // An exit whose words name the weather page opens it in the apps too, also before the page's scripts have loaded.
  // The link left behind leads back into KeepWise.
  for (const early of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    const asked = [];
    const waiting = `<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body>
      <a href="https://www.bbc.co.uk/weather" data-leave="https://www.bbc.co.uk/weather">Weather exit</a></body></html>`;
    await page.route("**/*", (route) => {
      const url = route.request().url();
      asked.push(url);
      return url === `${site}/help` ? route.fulfill({ contentType: "text/html", body: early ? waiting : help }) : route.fulfill({ status: 204 });
    });
    await page.goto(`${site}/help`);
    assert.equal(await page.getByText("Weather exit").getAttribute("data-leave"), "https://www.bbc.co.uk/weather");
    await page.evaluate(() => document.documentElement.setAttribute("data-app", "1"));
    asked.length = 0;
    await page.getByText("Weather exit").click({ noWaitAfter: true });
    await page.waitForTimeout(500);
    assert.deepEqual(asked, ["https://www.bbc.co.uk/weather"]);
    await page.evaluate(() => document.querySelector("a").click());
    await page.waitForTimeout(500);
    assert.deepEqual(asked, ["https://www.bbc.co.uk/weather", `${site}/`]);
    await page.close();
  }

  // The skip link comes before the page itself, so the page can still be on its way when it is pressed.
  {
    const { createServer } = await import("node:http");
    const server = createServer((request, response) => {
      response.setHeader("content-type", "text/html");
      if (request.url !== "/help") return response.end("<p>Another page</p>");
      response.write(`<!doctype html><html lang="en-GB"><head><script>${earlyScript}</script></head><body><a href="#main">Skip</a>${" ".repeat(4000)}`);
      setTimeout(() => response.end('<main id="main"><a href="https://www.bbc.co.uk/weather" data-leave="">Leave</a></main></body></html>'), 1000);
    });
    await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
    const local = `http://127.0.0.1:${server.address().port}`;
    const page = await browser.newPage();
    await page.route("https://www.bbc.co.uk/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>Another page</p>" }));
    await page.goto(`${local}/before`);
    await page.goto(`${local}/help`, { waitUntil: "commit" });
    await page.getByText("Skip").focus();
    await page.keyboard.press("Enter");
    await page.getByText("Leave", { exact: true }).click();
    await page.waitForURL("https://www.bbc.co.uk/weather");
    await page.goBack();
    assert.equal(page.url(), `${local}/before`, "Back skips the help page after an early press of the skip link");
    await page.close();
    server.close();
  }
  console.log("Leave button: clears the screen, Back skips the help page, and a stalled exit offers a link");
} finally {
  await browser.close();
}
