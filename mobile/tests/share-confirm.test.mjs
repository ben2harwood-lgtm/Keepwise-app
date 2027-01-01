import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Q02 J01-8 to J01-12 (the share checker, still off: KWCheckerLive false).
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const bridge = read("ios/App/App/KeepWiseBridge.swift");
const ext = read("ios/App/CheckThis/ShareViewController.swift");
const inbox = read("ios/App/CheckThis/SharedInbox.swift");
const template = read("www/share-text-handover.js");
const claims = JSON.parse(read("../content/claims/register.json")).claims;
const claim = (id) => claims.find((c) => c.id === id);
const swiftConst = (name) => bridge.match(new RegExp(`static let ${name} = "([^"]*)"`))[1];

test("J01-8: the question's words and the text note are registered, and stay off until approved", () => {
  const approved = /static let approved = (true|false)/.exec(bridge.slice(bridge.indexOf("enum ShareConfirm")))[1] === "true";
  for (const [id, words] of [["CLM-418-003", swiftConst("title")], ["CLM-418-004", swiftConst("check")], ["CLM-418-005", swiftConst("notNow")]]) {
    assert.equal(claim(id).wording, words, id);
    assert.equal(approved, claim(id).status === "approved", id);
  }
  assert.ok(template.includes(claim("CLM-418-006").wording));
  assert.equal(claim("CLM-418-006").status, "pending-ben");
  assert.equal(approved, false);
  // Unapproved (or the checker off): a waiting share is never shown, only the "opens soon" note.
  assert.match(bridge, /private var sharesOpen: Bool \{ checkerLive && ShareConfirm\.approved \}/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWCheckerLive<\/key>\s*<false\/>/);
});

test("J01-8: a waiting share is held in memory and shown only after Check it; leaving or a newer share drops it", () => {
  const open = bridge.slice(bridge.indexOf("func openPendingShare()"), bridge.indexOf("private func askBeforeShowing"));
  assert.match(open, /askBeforeShowing\(\.image\(jpeg\), request: request\)/);
  assert.match(open, /askBeforeShowing\(\.text\(shared\.text, cut: shared\.cut\), request: shared\.request\)/);
  assert.doesNotMatch(open, /webView\.load\(URLRequest\(url: url\)\)|delivery\.wait/);
  const ask = bridge.slice(bridge.indexOf("private func askBeforeShowing"), bridge.indexOf("private func showHeldShare"));
  assert.match(ask, /UIAlertAction\(title: ShareConfirm\.notNow, style: \.cancel\) \{ \[weak self\] _ in\s*self\?\.heldShare = nil/);
  assert.match(ask, /UIAlertAction\(title: ShareConfirm\.check, style: \.default\) \{ \[weak self\] _ in\s*self\?\.showHeldShare\(\)/);
  const show = bridge.slice(bridge.indexOf("private func showHeldShare"), bridge.indexOf("private func startExpiry"));
  // Q03 J01-6: words typed on the bundled Home skip the question (confirmed), so they need only the checker live.
  assert.match(show, /guard confirmed \? checkerLive : sharesOpen, let newest = ShareRequest\.current\(\), newest\.id == held\.request else \{ return \}/);
  assert.match(bridge, /UIAlertAction\(title: ShareConfirm\.check, style: \.default\) \{ \[weak self\] _ in\s*self\?\.showHeldShare\(\)\s*\}/);
  assert.match(bridge, /private func cancelWaitingHandOver\(_ webView: WKWebView\) \{\s*delivery\.cancel\(\)\s*heldShare = nil\s*shareQuestion\?\.dismiss\(animated: false\)/);
  assert.match(bridge, /if let held = heldShare, newest\?\.id != held\.request \{ cancelWaitingHandOver\(webView\) \}/);
  assert.match(bridge, /func appLeft\(\) \{\s*rules\.leave\(\)[\s\S]{0,120}if heldShare != nil, let webView \{ cancelWaitingHandOver\(webView\) \}/);
});

test("J01-8: an account change or sign-out drops waiting and displayed shares", () => {
  const drop = bridge.slice(bridge.indexOf("func dropWaitingShare()"), bridge.indexOf("/// A new share replaces any picture"));
  assert.match(drop, /SharedInbox\.discard\(\)\s*SharedImageInbox\.discard\(\)/);
  assert.match(drop, /cancelWaitingHandOver\(webView\)/);
  assert.match(drop, /CheckerPage\.matches\(webView\.url, site: site, needFragment: false\)[\s\S]{0,160}webView\.load\(URLRequest\(url: home\.appendingPathComponent\("index\.html"\)\)\)/);
  assert.match(bridge, /func accountChanged\(\) \{[\s\S]{0,300}KeepWiseBridgeViewController\.current\?\.dropWaitingShare\(\)/);
});

// The text hand-over script, filled in the way the iPhone app fills it in (the text as a JSON string literal), run
// against a pretend page and clock.
const START = 1_800_000_000_000;
const CANCEL = bridge.match(/static let cancelScript = ([\s\S]*?)\n\n/)[1].match(/"([^"]*)"/g).map((s) => s.slice(1, -1)).join("");
const fill = (text, { origin = "https://keepwise.uk", deadline = START + 30_000, id = "share-text-0001", cut = false } = {}) =>
  template.replace("__KW_ORIGIN__", origin).replace("__KW_DEADLINE__", String(deadline)).replace("__KW_ID__", id)
    .replace("__KW_CUT__", String(cut)).replace('"__KW_TEXT__"', () => JSON.stringify(text));

function page({ origin = "https://keepwise.uk", pathname = "/library/check", ready = true } = {}) {
  const events = [];
  const timers = new Map();
  const appended = [];
  let next = 1;
  const clock = { now: START };
  const window = { __kwShareImageReady: ready, dispatchEvent: (e) => events.push(e) };
  const body = { appendChild: (el) => { el.parentNode = body; appended.push(el); }, removeChild: () => {} };
  const document = { body, getElementById: (id) => appended.find((el) => el.id === id) || null, createElement: () => ({ style: {}, setAttribute(k, v) { this[k] = v; } }) };
  const context = {
    window, document, location: { origin, pathname }, Date: { now: () => clock.now }, performance: { now: () => clock.now - START }, Math,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    setTimeout: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  const run = (script) => vm.runInNewContext(script, context);
  const tick = (ms = 500) => { clock.now += ms; const pending = [...timers.values()]; timers.clear(); pending.forEach((fn) => fn()); };
  return { window, events, run, tick, failNote: () => document.getElementById("kw-share-failed") };
}

test("J01-8: text reaches a ready checker once, in memory, exactly as shared", () => {
  const text = 'Pay "now"\n</script> __KW_ID__ \\ £200';
  const p = page();
  p.run(fill(text, { cut: true }));
  assert.equal(p.events.length, 1);
  assert.equal(p.events[0].type, "kw:share-text");
  assert.deepEqual({ ...p.events[0].detail }, { text, cut: true, id: "share-text-0001" });
  for (let i = 0; i < 5; i++) p.tick();
  assert.equal(p.events.length, 1);
  assert.doesNotMatch(template, /location\.(hash|href)\s*=|#share=/);
});

test("J01-8: never to another site or page; a checker that never gets ready gets the note, not the text", () => {
  for (const where of [{ origin: "https://evil.example" }, { pathname: "/sign-in" }]) {
    const p = page(where);
    p.run(fill("secret"));
    for (let i = 0; i < 25; i++) p.tick();
    assert.equal(p.events.length, 0);
    assert.equal(p.failNote(), null);
  }
  const p = page({ ready: false });
  p.run(fill("secret"));
  for (let i = 0; i < 21; i++) p.tick();
  assert.equal(p.failNote().textContent, claim("CLM-418-006").wording);
  p.window.__kwShareImageReady = true;
  p.tick();
  assert.equal(p.events.length, 0);
  const late = page();
  late.run(fill("secret", { deadline: START - 1 }));
  assert.equal(late.events.length, 0);
});

test("J01-8: a newer share's cancel script stops text still waiting", () => {
  const p = page({ ready: false });
  p.run(fill("old"));
  p.run(CANCEL);
  p.window.__kwShareImageReady = true;
  for (let i = 0; i < 25; i++) p.tick();
  assert.equal(p.events.length, 0);
});

test("J01-9: replacing a request, and checking and saving a result, happen under one file lock in the app group", () => {
  assert.match(inbox, /let opened = open\(url\.path, O_RDWR \| O_CREAT \| O_CLOEXEC, 0o600\)/);
  assert.match(inbox, /guard flock\(opened, LOCK_EX\) == 0/);
  assert.match(inbox, /appendingPathComponent\("share\.lock"\)/);
  assert.match(inbox, /FileManager\.default\.isWritableFile\(atPath: owner\.path\)/);
  assert.match(ext, /guard ShareRequest\.publish\(request, \{ SharedImageInbox\.put\(jpeg, request: request\) \}\)/);
  assert.match(ext, /guard ShareRequest\.publish\(request, \{ SharedInbox\.put\(text, request: request\) \}\)/);
});

test("J01-10: text and links are both collected from each attachment, then combined", () => {
  const collect = ext.slice(ext.indexOf("private func sharedText()"));
  assert.doesNotMatch(collect, /\} else if provider\.hasItemConformingToTypeIdentifier\(UTType\.plainText/);
  assert.match(collect, /links\.append\(url\.absoluteString\)\s*\}\s*if provider\.hasItemConformingToTypeIdentifier\(UTType\.plainText\.identifier\)/);
  assert.match(collect, /if let text = item\.attributedContentText\?\.string \{ texts\.append\(text\) \}/);
  assert.match(collect, /return ShareText\.combine\(texts: texts, links: links\)/);
});

test("J01-11: reading has a cancellable deadline, Done always shows, and a waiting share has its own expiry", () => {
  assert.match(ext, /static let readTimeout: TimeInterval = 20/);
  assert.match(ext, /readDeadline = Timer\.scheduledTimer\(withTimeInterval: Self\.readTimeout, repeats: false\)/);
  assert.match(ext, /private func readTimedOut\(\) \{[\s\S]{0,120}reading\?\.cancel\(\)/);
  assert.match(ext, /reading = Task \{ await handOver\(\) \}/);
  assert.equal((ext.match(/guard stillWanted else \{ return \}/g) || []).length, 2);
  assert.doesNotMatch(ext, /isHidden/);
  assert.match(bridge, /delivery\.wait\(held\.payload, expires: expires, request: held\.request\)\s*startExpiry\(expires, webView\)/);
  assert.match(bridge, /self\.act\(on: self\.delivery\.resumed\(now: ShareClock\.now\(\)\), webView\)/);
});

test("J01-12: future-dated records are refused and deadlines use elapsed time", () => {
  assert.match(inbox, /clock_gettime_nsec_np\(CLOCK_MONOTONIC\)/);
  assert.match(inbox, /sysctlbyname\("kern\.bootsessionuuid"/);
  assert.match(inbox, /Date\(\)\.timeIntervalSince1970 >= at,/);
  assert.match(inbox, /return age >= 0 && age <= maxAge/);
  assert.match(inbox, /Date\(\)\.timeIntervalSince\(written\) >= 0,/);
  assert.doesNotMatch(bridge, /now: Date\(\)/);
});

// Android's half of J01-8 (Android can't compile on this Mac; the Java unit tests are ShareHoldTest and
// PendingShareTest).
const javaFile = (name) => read(`android/app/src/main/java/uk/keepwise/app/${name}.java`);

test("Android J01-8: the same question, words and approval switch as iOS", () => {
  const hold = javaFile("ShareHold");
  const javaConst = (name) => hold.match(new RegExp(`static final String ${name} = "([^"]*)"`))[1];
  assert.equal(javaConst("TITLE"), claim("CLM-418-003").wording);
  assert.equal(javaConst("CHECK"), claim("CLM-418-004").wording);
  assert.equal(javaConst("NOT_NOW"), claim("CLM-418-005").wording);
  assert.match(hold, /static final boolean APPROVED = false;/);
  for (const id of ["CLM-418-003", "CLM-418-004", "CLM-418-005"]) {
    assert.ok(claim(id).sources.includes("mobile/android/app/src/main/java/uk/keepwise/app/ShareHold.java"), id);
  }
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>false</);
});

test("Android J01-8: text and pictures are held, asked about, then handed over in memory to the marked checker", () => {
  const main = javaFile("MainActivity");
  const open = main.slice(main.indexOf("private void openShared(Intent intent)"), main.indexOf("private void askBeforeShowing"));
  assert.match(open, /askBeforeShowing\(text\);/);
  assert.doesNotMatch(open, /loadUrl/);
  const image = main.slice(main.indexOf("private void openSharedImage"), main.indexOf("abstract static class ShareReads"));
  assert.match(image, /else askBeforeShowing\(picture\);/);
  assert.doesNotMatch(image, /deliverShare|loadUrl/);
  const ask = main.slice(main.indexOf("private void askBeforeShowing"), main.indexOf("private void showHeldShare"));
  assert.match(ask, /\.setNegativeButton\(ShareHold\.NOT_NOW, \(dialog, which\) -> held = null\)/);
  assert.match(ask, /\.setPositiveButton\(ShareHold\.CHECK, \(dialog, which\) -> showHeldShare\(\)\)/);
  assert.match(ask, /\.setOnCancelListener\(dialog -> held = null\)/);
  const show = main.slice(main.indexOf("private void showHeldShare"), main.indexOf("/** A screenshot or photo"));
  // Q03: through shareFailed, which keeps the picture line and gives text its own (gated) line.
  assert.match(show, /if \(!share\.inTime\(SystemClock\.elapsedRealtime\(\)\)\) \{\s*shareFailed\(\);/);
  assert.match(show, /ShareLink\.handOverScript\(textHandOverTemplate, site, share\.content, share\.cut, deadline\)/);
  assert.match(show, /deliverShare\(site, script, SystemClock\.elapsedRealtime\(\) \+ ShareImage\.DELIVERY_WINDOW_MS, share\.fragment\(\)\)/);
  assert.match(main, /pending\.await\(script, expires, fragment\);\s*String checker = site \+ ShareImage\.CHECK_PATH \+ "#" \+ fragment;/);
  assert.match(javaFile("PendingShare"), /if \(!ShareImage\.isCheckerPage\(url, site, marker\)\) return Outcome\.LOST;/);
  assert.match(javaFile("ShareLink"), /static final String FRAGMENT = "share-text";/);
});

test("Android J01-8: the held share goes on leaving, a newer share, emergency help, a widget, a reminder or an account change", () => {
  const main = javaFile("MainActivity");
  assert.match(main, /public void onStop\(\) \{[\s\S]{0,200}dropHeldShare\(\);/);
  for (const at of ["void dropWaitingPicture()", "void openEmergencyScreen(String section)", "private void openWidget(Intent intent)", "private void openShared(Intent intent)", "void dropWaitingShare()"]) {
    const body = main.slice(main.indexOf(at), main.indexOf("\n    }\n", main.indexOf(at)));
    assert.match(body, /dropHeldShare\(\);/, at);
  }
  const drop = main.slice(main.indexOf("void dropWaitingShare()"), main.indexOf("private void dropHeldShare()"));
  assert.match(drop, /ShareImage\.isCheckerPage\(webView\.getUrl\(\), site, \(String\) null\)\) \{\s*webView\.loadUrl\(bridge\.getLocalUrl\(\) \+ "\/index\.html"\);/);
  assert.match(javaFile("StoreRulesPlugin"), /dropWaitingShare\(\)/);
});

test("checker review: starting the ready poll never invalidates the waiting share's own expiry (J01-11)", () => {
  const start = bridge.slice(bridge.indexOf("private func startPolling("), bridge.indexOf("private func stopPolling()"));
  assert.ok(start.length > 0);
  assert.doesNotMatch(start, /stopPolling\(\)|stopAll\(\)|shareTimers\.startExpiry|expiry\?\.invalidate/);
  assert.match(start, /shareTimers\.startPoll\(/);
  const timers = bridge.slice(bridge.indexOf("struct ShareTimers"), bridge.indexOf("/// A shared picture waiting to be handed"));
  const startPoll = timers.slice(timers.indexOf("mutating func startPoll"), timers.indexOf("mutating func startExpiry"));
  assert.doesNotMatch(startPoll, /expiry/);
  assert.match(timers, /mutating func stopReadyPoll\(\) \{\s*readyPoll\?\.invalidate\(\)\s*readyPoll = nil\s*\}/);
  assert.doesNotMatch(bridge, /private var shareExpiry|private var readyPoll/);
  // J01-12: a picture is asked about only while its request is in time by elapsed time.
  assert.match(bridge, /guard newest\.elapsed <= SharedImageInbox\.maxAge else \{ loadHomeNote\(webView, "share-failed"\); return \}\s*askBeforeShowing\(\.image\(jpeg\), request: request\)/);
});

test("checker review: on Android a picture read after the app has stopped is dropped, never asked about", () => {
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const image = main.slice(main.indexOf("private void openSharedImage"), main.indexOf("abstract static class ShareReads"));
  assert.match(image, /if \(!getLifecycle\(\)\.getCurrentState\(\)\.isAtLeast\(Lifecycle\.State\.STARTED\)\) return;\s*ShareHold picture = ShareHold\.image\(base64, sharedAt\);/);
  assert.match(main, /import androidx\.lifecycle\.Lifecycle;/);
});
