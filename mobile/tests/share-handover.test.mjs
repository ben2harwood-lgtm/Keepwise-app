import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Runs the real www/share-handover.js, filled in the way both apps fill it in, against a pretend page with a
// pretend clock. Timers only fire when the test says so, like a web view that may be paused.
const template = readFileSync(new URL("../www/share-handover.js", import.meta.url), "utf8");
const java = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/ShareImage.java", import.meta.url), "utf8");
const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
const main = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/MainActivity.java", import.meta.url), "utf8");
const javaString = (name) => [...java.matchAll(new RegExp(`${name} = ([\\s\\S]*?);\\n`, "g"))][0][1].match(/"([^"]*)"/g).map((s) => s.slice(1, -1)).join("");
const swiftString = (name) => swift.match(new RegExp(`static let ${name} = ([\\s\\S]*?)\\n\\n|static let ${name} = ([\\s\\S]*?)\\n    ///`))[0].match(/"([^"]*)"/g).map((s) => s.slice(1, -1)).join("");
const CANCEL = javaString("CANCEL_SCRIPT");
const START = 1_800_000_000_000;
let ids = 0;
const fill = (jpeg, { origin = "https://keepwise.uk", deadline = START + 30_000, id = `share-id-${++ids}` } = {}) =>
  template.replace("__KW_ORIGIN__", origin).replace("__KW_DEADLINE__", String(deadline)).replace("__KW_JPEG__", jpeg).replace("__KW_ID__", id);

function page({ origin = "https://keepwise.uk", pathname = "/library/check", ready = true } = {}) {
  const events = [];
  const timers = new Map();
  const appended = [];
  let next = 1;
  const clock = { now: START };
  const window = { __kwShareImageReady: ready, dispatchEvent: (e) => events.push(e) };
  const body = {
    appendChild: (el) => { el.parentNode = body; appended.push(el); },
    removeChild: (el) => { const i = appended.indexOf(el); if (i >= 0) appended.splice(i, 1); el.parentNode = null; },
  };
  const document = {
    body,
    getElementById: (id) => appended.find((el) => el.id === id) || null,
    createElement: () => ({ style: {}, setAttribute(k, v) { this[k] = v; } }),
  };
  const context = {
    window, document,
    location: { origin, pathname },
    Date: { now: () => clock.now },
    Math,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    setTimeout: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  const run = (script) => vm.runInNewContext(script, context);
  // Moves the clock on, then fires whatever timers were waiting (as a resumed web view would).
  const tick = (ms = 500) => { clock.now += ms; const pending = [...timers.values()]; timers.clear(); pending.forEach((fn) => fn()); };
  const delivered = () => events.map((e) => e.detail.dataUrl.replace("data:image/jpeg;base64,", ""));
  const failNote = () => document.getElementById("kw-share-failed");
  return { window, location: context.location, events, timers, run, tick, delivered, failNote };
}

test("hands the picture to a ready checker page, once", () => {
  const p = page();
  p.run(fill("AAAA"));
  assert.deepEqual(p.delivered(), ["AAAA"]);
  assert.equal(p.events[0].type, "kw:share-image");
  assert.equal(p.events[0].detail.type, "image/jpeg");
  assert.match(p.events[0].detail.id, /^[A-Za-z0-9_-]{8,128}$/);
  for (let i = 0; i < 5; i++) p.tick();
  assert.equal(p.events.length, 1);
});

test("never hands it to another site or another page, and says nothing there", () => {
  for (const where of [{ origin: "https://evil.example" }, { pathname: "/sign-in" }, { origin: "http://keepwise.uk" }]) {
    const p = page(where);
    p.run(fill("AAAA"));
    for (let i = 0; i < 25; i++) p.tick();
    assert.equal(p.events.length, 0, JSON.stringify(where));
    assert.equal(p.failNote(), null);
  }
});

test("waits up to 10 seconds of real time for the page to get ready", () => {
  const p = page({ ready: false });
  p.run(fill("AAAA"));
  for (let i = 0; i < 19; i++) p.tick();
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.deepEqual(p.delivered(), ["AAAA"]);
});

test("a checker that never gets ready (or isn't there) gets a clear 'not checked' note, not the picture", () => {
  const p = page({ ready: false });
  p.run(fill("AAAA"));
  for (let i = 0; i < 21; i++) p.tick();
  assert.equal(p.timers.size, 0);
  assert.match(p.failNote().textContent, /couldn't check the picture you shared, and it wasn't kept/);
  assert.equal(p.failNote().role, "alert");
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 0);
});

test("a web view paused for 11 minutes never delivers the old picture when it wakes", () => {
  const p = page({ ready: false });
  p.run(fill("AAAA"));
  p.window.__kwShareImageReady = true;
  p.tick(11 * 60 * 1000);
  assert.equal(p.events.length, 0);
  assert.ok(p.failNote());
});

test("a picture past the deadline the app set is never delivered, even to a ready page", () => {
  const p = page();
  p.run(fill("AAAA", { deadline: START - 1 }));
  assert.equal(p.events.length, 0);
  assert.ok(p.failNote());
});

test("stops if the page moves away while waiting", () => {
  const p = page({ ready: false });
  p.run(fill("AAAA"));
  p.location.pathname = "/account";
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 0);
  assert.equal(p.timers.size, 0);
});

test("a newer picture replaces an older one still waiting: only the newer one arrives", () => {
  const p = page({ ready: false });
  p.run(fill("OLD1"));
  p.run(fill("NEW2"));
  p.window.__kwShareImageReady = true;
  for (let i = 0; i < 5; i++) p.tick();
  assert.deepEqual(p.delivered(), ["NEW2"]);
});

test("a new share of any kind stops a picture the page is still waiting for (both apps' cancel script)", () => {
  assert.equal(swiftString("cancelScript"), CANCEL);
  // Android runs it on every new share; iOS whenever it takes a new share from the extension.
  assert.match(main, /shareGeneration\+\+;[\s\S]{0,450}evaluateJavascript\(ShareImage\.CANCEL_SCRIPT/);
  // iOS: on a newer share request (even one that failed), and on taking a new picture (usable or not) or text.
  assert.equal((swift.match(/cancelWaitingHandOver\(webView\)/g) || []).length, 6);
  // Leaving the app (to share anything else) drops a waiting picture, whatever the request marker says.
  assert.match(readFileSync(new URL("../ios/App/App/App.swift", import.meta.url), "utf8"), /if phase == \.background \{ KeepWiseBridgeViewController\.current\?\.appLeft\(\) \}/);
  assert.match(swift, /if delivery\.isWaiting, ShareRequest\.current\(\)\?\.id != delivery\.request \{ cancelWaitingHandOver\(webView\) \}/);
  assert.match(swift, /if let started = ShareRequest\.startedAt\(\), started > lastShareRequest \{\s*lastShareRequest = started\s*cancelWaitingHandOver\(webView\)/);

  const p = page({ ready: false });
  p.run(fill("OLD1"));
  p.run(CANCEL);
  p.window.__kwShareImageReady = true;
  for (let i = 0; i < 25; i++) p.tick();
  assert.equal(p.events.length, 0);
  assert.equal(p.failNote(), null);
  page().run(CANCEL); // harmless with nothing waiting
});

test("both apps fill in the deadline the same way: shared time plus 30 seconds", () => {
  assert.match(java, /DELIVERY_WINDOW_MS = 30_000L/);
  assert.match(swift, /deliveryWindow: TimeInterval = 30\b/);
  assert.match(java, /replace\(DEADLINE_PLACEHOLDER, Long\.toString\(deadlineEpochMs\)\)/);
  assert.match(swift, /replacingOccurrences\(of: "__KW_DEADLINE__", with: String\(deadlineMs\)\)/);
});

test("every delivery carries a fresh one-use id, filled in by both apps", () => {
  const p = page({ ready: false });
  p.run(fill("AAAA", { id: "first-share-0001" }));
  p.run(fill("BBBB", { id: "second-share-0002" }));
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.deepEqual(p.events.map((e) => e.detail.id), ["second-share-0002"]);
  assert.match(java, /\.replace\(ID_PLACEHOLDER, shareId\)/);
  assert.match(java, /handOverScript\(template, site, jpeg, deadlineEpochMs, newShareId\(\)\)/);
  assert.match(swift, /let shareId = UUID\(\)\.uuidString[\s\S]{0,400}replacingOccurrences\(of: "__KW_ID__", with: shareId\)/);
});

test("a retry that gets through clears the earlier 'couldn't check' note", () => {
  const p = page({ ready: false });
  p.run(fill("OLD1", { deadline: START + 1_000 }));
  p.tick(600);
  p.tick(600);
  assert.ok(p.failNote(), "the timed-out picture is reported");
  p.window.__kwShareImageReady = true;
  p.run(fill("NEW1", { deadline: START + 60_000 }));
  assert.deepEqual(p.delivered(), ["NEW1"]);
  assert.equal(p.failNote(), null);
});
