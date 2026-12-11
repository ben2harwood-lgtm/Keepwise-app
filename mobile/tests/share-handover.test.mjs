import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Runs the real www/share-handover.js, filled in the way both apps fill it in, against a pretend page.
const template = readFileSync(new URL("../www/share-handover.js", import.meta.url), "utf8");
const fill = (origin) => template.replace("__KW_ORIGIN__", origin).replace("__KW_JPEG__", "/9gBAg==");

function page({ origin = "https://keepwise.uk", pathname = "/library/check", ready = true } = {}) {
  const events = [];
  const timers = new Map();
  let next = 1;
  const window = {
    __kwShareImageReady: ready,
    dispatchEvent: (e) => events.push(e),
  };
  const context = {
    window,
    location: { origin, pathname },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    setTimeout: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  const run = (script) => vm.runInNewContext(script, context);
  const tick = () => { const pending = [...timers.values()]; timers.clear(); pending.forEach((fn) => fn()); };
  return { window, location: context.location, events, timers, run, tick };
}

test("hands the picture to a ready checker page", () => {
  const p = page();
  p.run(fill("https://keepwise.uk"));
  assert.equal(p.events.length, 1);
  assert.equal(p.events[0].type, "kw:share-image");
  assert.deepEqual(JSON.parse(JSON.stringify(p.events[0].detail)), { type: "image/jpeg", dataUrl: "data:image/jpeg;base64,/9gBAg==" });
});

test("never hands it to another site or another page", () => {
  for (const where of [{ origin: "https://evil.example" }, { pathname: "/sign-in" }, { origin: "http://keepwise.uk" }]) {
    const p = page(where);
    p.run(fill("https://keepwise.uk"));
    for (let i = 0; i < 25; i++) p.tick();
    assert.equal(p.events.length, 0, JSON.stringify(where));
  }
});

test("waits up to 10 seconds (20 more tries, 500 ms apart) for the page to get ready", () => {
  const p = page({ ready: false });
  p.run(fill("https://keepwise.uk"));
  for (let i = 0; i < 19; i++) p.tick();
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 1);

  const late = page({ ready: false });
  late.run(fill("https://keepwise.uk"));
  for (let i = 0; i < 20; i++) late.tick();
  assert.equal(late.timers.size, 0);
  late.window.__kwShareImageReady = true;
  late.tick();
  assert.equal(late.events.length, 0);
});

test("stops if the page moves away while waiting", () => {
  const p = page({ ready: false });
  p.run(fill("https://keepwise.uk"));
  p.location.pathname = "/account";
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 0);
  assert.equal(p.timers.size, 0);
});

test("a newer share cancels an older one still waiting, so only one picture arrives", () => {
  const p = page({ ready: false });
  p.run(fill("https://keepwise.uk"));
  p.run(fill("https://keepwise.uk"));
  assert.equal(p.timers.size, 1);
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 1);
});

test("a new share stops a picture the page is still waiting for (both apps' cancel script)", () => {
  const java = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/ShareImage.java", import.meta.url), "utf8");
  const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
  const cancel = java.match(/CANCEL_SCRIPT = "([^"]+)"/)[1];
  assert.equal(swift.match(/static let cancelScript = "([^"]+)"/)[1], cancel);
  // Android runs it on every new share; iOS whenever it takes a new share from the extension.
  const main = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/MainActivity.java", import.meta.url), "utf8");
  assert.match(main, /shareGeneration\+\+;[\s\S]{0,200}evaluateJavascript\(ShareImage\.CANCEL_SCRIPT/);
  assert.equal((swift.match(/cancelWaitingHandOver\(webView\)/g) || []).length, 2);

  const p = page({ ready: false });
  p.run(fill("https://keepwise.uk"));
  p.run(cancel);
  p.window.__kwShareImageReady = true;
  for (let i = 0; i < 25; i++) p.tick();
  assert.equal(p.events.length, 0);
  // Harmless on a page with nothing waiting.
  page().run(cancel);
});
