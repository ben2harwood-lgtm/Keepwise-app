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

const textTemplate = readFileSync(new URL("../www/share-text-handover.js", import.meta.url), "utf8");
const fillText = (body, { deadline = START + 30_000 } = {}) =>
  textTemplate.replace("__KW_ORIGIN__", "https://keepwise.uk").replace("__KW_DEADLINE__", String(deadline))
    .replace("__KW_ID__", `share-text-${++ids}`).replace("__KW_CUT__", "false").replace('"__KW_TEXT__"', JSON.stringify(body));

function page({ origin = "https://keepwise.uk", pathname = "/library/check", ready = true } = {}) {
  const events = [];
  const timers = new Map();
  const appended = [];
  let next = 1;
  const clock = { now: START, mono: 0 };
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
    performance: { now: () => clock.mono },
    Math,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    setTimeout: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  const run = (script) => vm.runInNewContext(script, context);
  // Moves the clock on, then fires whatever timers were waiting (as a resumed web view would).
  const tick = (ms = 500, wallMs = ms) => {
    clock.mono += ms;
    clock.now += wallMs;
    const pending = [...timers.values()];
    timers.clear();
    pending.forEach((fn) => fn());
  };
  const delivered = () => events.map((e) => e.detail.dataUrl.replace("data:image/jpeg;base64,", ""));
  const failNote = () => document.getElementById("kw-share-failed");
  return { window, clock, location: context.location, events, timers, run, tick, delivered, failNote };
}

for (const [kind, make, subject] of [["image", fill, "picture"], ["text", fillText, "message"]]) {
  function assertFailed(p) {
    assert.equal(p.events.length, 0);
    assert.equal(p.timers.size, 0);
    assert.equal(p.window.__kwShareState, "gave-up");
    assert.equal(p.failNote().textContent, `KeepWise couldn't check the ${subject} you shared, and it wasn't kept. Please share it again.`);
  }

  test(`${kind}: delivers once through the exact remaining deadline`, () => {
    for (const ms of [500, 1000]) {
      const p = page({ ready: false });
      p.clock.mono = 42_000;
      p.run(make("AAAA", { deadline: START + 1000 }));
      p.window.__kwShareImageReady = true;
      p.tick(ms);
      p.tick();
      assert.deepEqual(p.events.map(e => e.type), [`kw:share-${kind}`]);
      assert.equal(p.failNote(), null);
    }
  });

  test(`${kind}: stalled wall cannot extend either the cap or a shorter remaining budget`, () => {
    for (const [remaining, elapsed] of [[30_000, 15_000], [1000, 1001]]) {
      const p = page({ ready: false });
      p.run(make("AAAA", { deadline: START + remaining }));
      p.tick(500, 0);
      p.window.__kwShareImageReady = true;
      p.tick(elapsed - 500, 0);
      assertFailed(p);
    }
  });

  test(`${kind}: rejects expired wall time even when the monotonic clock barely moves`, () => {
    const expired = page();
    expired.run(make("AAAA", { deadline: START - 1 }));
    assertFailed(expired);
    const p = page({ ready: false });
    p.run(make("AAAA", { deadline: START + 1000 }));
    p.window.__kwShareImageReady = true;
    p.tick(1, 1001);
    assertFailed(p);
  });

  test(`${kind}: rejects clock regressions and invalid readings`, () => {
    for (const [elapsed, wall] of [[500, -1], [15_000, -1000], [-1, 500], [NaN, 500], [500, NaN]]) {
      const p = page({ ready: false });
      p.run(make("AAAA"));
      p.tick();
      p.window.__kwShareImageReady = true;
      p.tick(elapsed, wall);
      assertFailed(p);
    }
    const missing = page();
    missing.run("delete globalThis.performance");
    missing.run(make("AAAA"));
    assertFailed(missing);
    for (const bad of [{ mono: Infinity }, { mono: Number.MAX_VALUE }, { mono: -1 }, { now: NaN }, { mono: undefined }]) {
      const p = page();
      Object.assign(p.clock, bad);
      p.run(make("AAAA"));
      assertFailed(p);
    }
  });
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
  // iOS: on a newer share request (even one that failed), and on taking a new picture (usable or not) or text;
  // Q02 J01-8 adds a share held for the question that is no longer the newest, leaving the app with one held, and
  // an account change. Q03 J01-6: and words typed on the bundled Home (a new request of their own).
  assert.equal((swift.match(/cancelWaitingHandOver\(webView\)/g) || []).length, 10);
  // Leaving the app (to share anything else) drops a waiting picture, whatever the request marker says.
  assert.match(readFileSync(new URL("../ios/App/App/App.swift", import.meta.url), "utf8"), /if phase == \.background \{ KeepWiseBridgeViewController\.current\?\.appLeft\(\) \}/);
  assert.match(swift, /let newest = ShareRequest\.current\(\)[\s\S]{0,400}if delivery\.isWaiting, newest\?\.id != delivery\.request \{ cancelWaitingHandOver\(webView\) \}/);
  // Q02 J01-12: a newer request is told apart by its id, not by the phone's clock.
  assert.match(swift, /if let id = newest\?\.id, id != lastShareRequest \{\s*lastShareRequest = id\s*cancelWaitingHandOver\(webView\)/);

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

test("B3: the foreground poll and final script submission both require the current request", () => {
  const inbox = readFileSync(new URL("../ios/App/CheckThis/SharedInbox.swift", import.meta.url), "utf8");
  const request = inbox.slice(inbox.indexOf("enum ShareRequest"), inbox.indexOf("enum SharedImageInbox"));
  assert.ok(request.includes("share-owner"), "a surviving share-request alone still authorises A");
  assert.match(request, /String\(contentsOf: owner, encoding: \.utf8\) == String\(parts\[0\]\)/);
  assert.equal((swift.match(/guard let request, ShareRequest\.isCurrent\(request\) else \{ return \}\s*runHandOver\(script, request: request, webView\)/g) || []).length, 2);
  assert.match(swift, /private func runHandOver\(_ script: String, request: String, _ webView: WKWebView\) \{\s*stopWatching\(\)\s*handOverWatch\.start\(request, until: ShareClock\.now\(\)\.addingTimeInterval\(CheckerPage\.watchFor\)\)\s*webView\.evaluateJavaScript\(script\)/);
});

test("S1: a completed worker cannot veto a queued timeout or deliver past the read deadline", () => {
  const overdue = main.slice(main.indexOf("private void readOverdue")).split("\n    }")[0];
  assert.ok(!overdue.includes("shareRead.isDone()"), "a finished worker bypasses the queued failure");
  assert.match(java, /READ_TIMEOUT_MS = 15_000L/);
  assert.match(main, /SystemClock\.elapsedRealtime\(\) >= readDeadline/);
  assert.match(main, /catch \(RejectedExecutionException \w+\) \{[^}]*showHomeNote\("share-failed"\)/);
});

test("S5: a failed replacement stops the old page timer even if its callback is already queued", () => {
  for (const cancel of [CANCEL, swiftString("cancelScript")]) {
    const p = page({ ready: false });
    p.run(fill("OLD1"));
    const queued = [...p.timers.values()][0];
    p.run(cancel);
    p.window.__kwShareImageReady = true;
    queued();
    p.tick(16_000);
    assert.deepEqual(p.delivered(), []);
    p.run(fill("RETRY"));
    assert.deepEqual(p.delivered(), ["RETRY"]);
  }
});

test("S5: Android wires eight workers with no queue and reports rejection on the home screen", () => {
  assert.match(main, /new ThreadPoolExecutor\(0, 8, 30, TimeUnit\.SECONDS, new SynchronousQueue<>\(\)\)/);
  assert.match(main, /shareRead = shareWorker\.submit\([\s\S]*?catch \(RejectedExecutionException e\) \{[^}]*replace\(null\);\s*showHomeNote\("share-failed"\)/);
  assert.match(main, /void showHomeNote\(String note\) \{ MainActivity\.this\.showHomeNote\(note\); \}/);
  assert.match(main, /generation == reads\.shareGeneration[^}]*loadUrl\(bridge\.getLocalUrl\(\) \+ "\/index.html#" \+ note\)/);
});

// Q03 J01-7 (second reading): run on an unexpected page, both hand-over scripts answer "failed" (and hand nothing
// over), so the app shows its "couldn't check" note; on the checker they answer "started".
test("Q03 J01-7: both hand-over scripts report a failure to the app on an unexpected page", () => {
  for (const where of [{ origin: "https://evil.example" }, { pathname: "/sign-in" }, { pathname: "/library/check/other" }, { origin: "http://keepwise.uk" }]) {
    const p = page(where);
    assert.equal(p.run(fill("AAAA")), "failed", JSON.stringify(where));
    assert.equal(p.run(fillText("hello")), "failed", JSON.stringify(where));
    for (let i = 0; i < 25; i++) p.tick();
    assert.equal(p.events.length, 0);
  }
  const ready = page();
  assert.equal(ready.run(fill("AAAA")), "started");
  assert.equal(ready.events.length, 1);
  const waiting = page({ ready: false });
  assert.equal(waiting.run(fillText("hello")), "started");
  // The apps read the answer and show the home screen's existing "couldn't check" note (share-failed).
  assert.match(swift, /static func handOverFailed\(_ result: Any\?\) -> Bool \{\s*\(result as\? String\) == "failed"\s*\}/);
  assert.match(swift, /webView\.evaluateJavaScript\(script\) \{ \[weak self, weak webView\] result, _ in\s*guard let self, let webView, ShareRequest\.isCurrent\(request\) else \{ return \}\s*guard CheckerPage\.handOverFailed\(result\) else \{ return self\.watchHandOver\(request, webView\) \}\s*self\.stopWatching\(\)\s*self\.shareFailed\(webView\)/);
  assert.match(java, /static boolean handOverFailed\(String value\) \{\s*return "\\"failed\\""\.equals\(value\);/);
  assert.match(main, /view\.evaluateJavascript\(script, value -> \{\s*if \(generation != reads\.shareGeneration\) return;\s*if \(!ShareImage\.handOverFailed\(value\)\) \{ watchHandOver\(view, generation\); return; \}\s*handOverWatch\.stop\(\);\s*shareFailed\(\);/);
  assert.equal((main.match(/runHandOver\((view|webView), /g) || []).length, 2);
  assert.doesNotMatch(main, /evaluateJavascript\(script, null\)|takeDeliveredScript\(\), null/);
});

// Q03 J01-7 (second reading): the page can also stop being the checker while a hand-over waits for it to get ready,
// or be replaced by a full page load. The script keeps its state for the app; both apps ask until it is delivered or
// given up, and a main-frame load meanwhile ends the share with the "couldn't check" note.
test("Q03 J01-7: a hand-over reports its state, and a page that leaves the checker is reported once", () => {
  const PROBE = javaString("STATE_PROBE");
  assert.equal(swiftString("stateProbe"), PROBE, "the same probe on both platforms");
  for (const script of [fill("AAAA"), fillText("hello")]) {
    // An in-page address change while it waits: reported once.
    const p = page({ ready: false });
    assert.equal(p.run(script), "started");
    assert.equal(p.run(PROBE), "waiting");
    p.location.pathname = "/sign-in";
    p.tick();
    assert.equal(p.events.length, 0, "nothing handed to the other page");
    assert.equal(p.run(PROBE), "failed");
    assert.equal(p.run(PROBE), "reported", "reported once");
    // Delivered: nothing to report.
    const fine = page({ ready: false });
    fine.run(script);
    fine.window.__kwShareImageReady = true;
    fine.tick();
    assert.equal(fine.events.length, 1);
    assert.equal(fine.run(PROBE), "delivered");
    assert.equal(page().run(script), "started");
    // Never ready: the page gives up with its own note, so the app has nothing to add.
    const slow = page({ ready: false });
    slow.run(script);
    for (let i = 0; i < 25; i++) slow.tick();
    assert.ok(slow.failNote());
    assert.equal(slow.run(PROBE), "gave-up");
    // Cancelled by a newer share: nothing to report.
    const old = page({ ready: false });
    old.run(script);
    old.run(CANCEL);
    assert.equal(old.run(PROBE), "cancelled");
    // Started on the wrong page: the script's own answer is the report; the probe has nothing more.
    const wrong = page({ pathname: "/sign-in" });
    assert.equal(wrong.run(script), "failed");
    assert.equal(wrong.run(PROBE), "reported");
  }
  // A page without a hand-over (a new page after a full load) has no state.
  assert.equal(page().run(PROBE), null);
});

test("Q03 J01-7: a full page load while the page still has the hand-over ends it with the note, on both apps", () => {
  // iOS: asked every quarter second until delivered or given up (HandOverWatch, unit-tested in AppTests).
  assert.match(swift, /static let watchEvery: TimeInterval = 0\.25\s*static let watchFor: TimeInterval = 1\.5/);
  assert.match(swift, /webView\.evaluateJavaScript\(CheckerPage\.stateProbe\) \{ \[weak self, weak webView\] result, _ in\s*guard let self, let webView, self\.handOverWatch\.request == request else \{ return \}\s*switch self\.handOverWatch\.answer\(result, now: ShareClock\.now\(\)\) \{\s*case \.keep: break\s*case \.stop: self\.stopWatching\(\)\s*case \.note: self\.stopWatching\(\); self\.shareFailed\(webView\)/);
  // A main-frame load starting (WKWebView.isLoading) while it is watched: the note.
  assert.match(swift, /if webView\.isLoading, let self, self\.handOverWatch\.navigationStarted\(\) == \.note \{\s*self\.stopWatching\(\)\s*self\.shareFailed\(webView\)/);
  // Its own Home note, a newer share or a cancel stops the watch first, so nothing is reported twice.
  assert.match(swift, /private func loadHomeNote\(_ webView: WKWebView, _ note: String\) \{\s*\/\/[^\n]*\n\s*stopWatching\(\)/);
  assert.match(swift, /private func cancelWaitingHandOver\(_ webView: WKWebView\) \{[\s\S]{0,200}stopWatching\(\)/);
  const watch = swift.slice(swift.indexOf("struct HandOverWatch"), swift.indexOf("/// Q02 J01-11: the two timers"));
  assert.match(watch, /case "failed"\?:\s*request = nil\s*return \.note/);
  assert.match(watch, /mutating func navigationStarted\(\) -> Step \{\s*guard request != nil else \{ return \.stop \}\s*request = nil\s*return \.note/);
  // Android: every 500 ms for 11 seconds; onPageStarted (main frame) while watched: the note.
  assert.match(java, /static final long WATCH_EVERY_MS = 500L;\s*static final long WATCH_FOR_MS = 11_000L;/);
  assert.match(main, /rules\.pageStarted\(url\);[\s\S]{0,120}if \(handOverWatch\.navigationStarted\(reads\.shareGeneration\) == HandOverWatch\.Step\.NOTE\) shareFailed\(\);/);
  assert.match(main, /view\.evaluateJavascript\(ShareImage\.STATE_PROBE, value -> \{\s*switch \(handOverWatch\.answer\(generation, value, SystemClock\.elapsedRealtime\(\)\)\) \{\s*case NOTE: shareFailed\(\); break;\s*case KEEP: watchHandOver\(view, generation\); break;/);
  assert.match(main, /rules\.homeNoteRequested\(note\);\s*\}\s*\/\/[^\n]*\n\s*handOverWatch\.stop\(\);/);
  const androidWatch = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/HandOverWatch.java", import.meta.url), "utf8");
  assert.match(androidWatch, /Step navigationStarted\(int generation\) \{\s*if \(!watching\(generation\)\) return Step\.STOP;\s*watching = false;\s*return Step\.NOTE;/);
  // The old one-look probe is gone.
  assert.doesNotMatch(swift + java + main, /__kwShareLost|lostProbe|LOST_PROBE/);
});

// Q03: leaving the checker (or the app's page load landing elsewhere) before it said ready drops the share as before,
// and the "couldn't check" note shows once on the next Home or return, through shareFailed (text gets its line).
test("Q03: a share lost before the checker was ready is reported once on the next Home or return, on both apps", () => {
  const pending = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/PendingShare.java", import.meta.url), "utf8");
  assert.match(pending, /enum Outcome \{ DELIVER, FAILED, LOST, NOTHING \}/);
  // iOS: .lost is recorded, never shown over the page the person went to.
  assert.match(swift, /case \.lost:\s*stopPolling\(\)\s*if let id = request \?\? ShareRequest\.current\(\)\?\.id \{ lostShare\.lost\(id, text: shareIsText\) \}/);
  assert.match(swift, /private func reportLostShare\(_ webView: WKWebView\) \{\s*guard let text = lostShare\.take\(newestRequest: ShareRequest\.current\(\)\?\.id\) else \{ return \}\s*shareIsText = text\s*shareFailed\(webView\)/);
  assert.match(swift, /func openPendingShare\(\) \{[\s\S]{0,1100}reportLostShare\(webView\)/);
  // Review of 1ff5cc40f: on a return, only after the sign-in cookies are read (an account change forgets it first),
  // and an account change forgets it.
  assert.match(swift, /rules\.readSignIn\(webView\.configuration\.websiteDataStore\.httpCookieStore\) \{ \[weak self, weak webView\] in\s*guard let self, let webView else \{ return \}\s*self\.reportLostShare\(webView\)\s*\}/);
  assert.doesNotMatch(swift, /\n\s*reportLostShare\(webView\)\n/, "never synchronously before the cookie read");
  assert.match(swift, /func dropWaitingShare\(\) \{[\s\S]{0,300}lostShare = LostShare\(\)/);
  // The picture dropped while away: cancelled at once, its note held the same way (never shown before the read).
  assert.match(swift, /if failedWhileAway \{\s*failedWhileAway = false\s*cancelWaitingHandOver\(webView\)\s*holdAwayNote\(awayRequest\)\s*awayRequest = nil\s*\}/);
  assert.match(swift, /let request = delivery\.request\s*guard delivery\.leftApp\(\) == \.failed else \{ return \}\s*stopPolling\(\)\s*failedWhileAway = true\s*awayRequest = request/);
  assert.match(swift, /if let home = self\.bridge\?\.config\.appStartServerURL, CheckerPage\.isPlainHome\(webView\.url, start: home\) \{\s*self\.reportLostShare\(webView\)/);
  // Android: the same, by share generation (a newer share moves it on).
  assert.match(main, /case LOST: lostGeneration = reads\.shareGeneration; lostWasText = shareIsText; break;/);
  assert.match(main, /if \(bridge != null && ShareImage\.isPlainHome\(view\.getUrl\(\), bridge\.getLocalUrl\(\)\)\) reportLostShare\(\);/);
  assert.match(main, /public void onResume\(\) \{[\s\S]{0,800}reportLostShare\(\);/);
  // Review of 3dae60ef8: on a return only on Home or the checker, never over the page a picker or dialog returns to.
  assert.match(main, /if \(bridge != null && ShareImage\.reportsLostShareOn\(bridge\.getWebView\(\)\.getUrl\(\), bridge\.getLocalUrl\(\),\s*getString\(R\.string\.keepwise_site\)\)\) \{\s*reportLostShare\(\);\s*\}/);
  assert.doesNotMatch(main, /\n {8}reportLostShare\(\);\n {4}\}/, "never on every resume");
  assert.match(main, /private void reportLostShare\(\) \{\s*int lost = lostGeneration;\s*lostGeneration = -1;\s*if \(lost < 0 \|\| lost != reads\.shareGeneration \|\| bridge == null \|\| isFinishing\(\)\) return;\s*shareIsText = lostWasText;\s*shareFailed\(\);/);
});
