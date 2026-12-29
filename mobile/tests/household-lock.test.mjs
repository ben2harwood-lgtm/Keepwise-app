import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../www/" + path, import.meta.url), "utf8");

function screen(hash, plugin) {
  const nodes = {}, listeners = {};
  function node(id) {
    return nodes[id] ??= {
      hidden: true, disabled: true, setAttribute(key, value) { this[key] = value; },
      addEventListener(event, fn) { this[event] = fn; }, focus() {},
    };
  }
  const context = vm.createContext({
    Capacitor: { Plugins: { StoreRules: plugin } },
    location: { hash }, navigator: { onLine: false },
    addEventListener(name, fn) { listeners[name] = fn; },
    document: { getElementById: node, addEventListener(name, fn) { listeners[name] = fn; } },
  });
  context.window = context;
  vm.runInContext(read("lock.js"), context);
  return { node, listeners, context };
}

test("offline help is a real link before the bridge loads, and the card starts hidden", () => {
  const html = read("lock.html");
  assert.match(html, /href="emergency.html"[^>]*>\s*Who to contact never needs unlocking/);
  assert.match(html, /id="callback" hidden/);
  assert.doesNotMatch(html, /Blue kettle|<input|<form|unsafe-inline/);
});

test("a fragment, cancellation and a stale result cannot reveal the callback card", async () => {
  let resolve;
  const { node, listeners } = screen("#card", {
    unlock: () => new Promise(done => { resolve = done; }),
  });
  assert.equal(node("callback").hidden, true);
  let attempt = node("unlock").click();
  resolve({ success: false });
  await attempt;
  assert.equal(node("callback").hidden, true);
  attempt = node("unlock").click();
  listeners.pagehide();
  resolve({ success: true });
  await attempt;
  assert.equal(node("callback").hidden, true);
  attempt = node("unlock").click();
  resolve({ success: true });
  await attempt;
  assert.equal(node("callback").hidden, false);
  listeners.pagehide();
  assert.equal(node("callback").hidden, true);
});

test("a code word widget tap on an open lock page (a #fragment change only) still shows the card after unlock", async () => {
  let resolve;
  const { node, listeners, context } = screen("", { unlock: () => new Promise(done => { resolve = done; }) });
  assert.equal(node("subject").textContent, undefined);
  context.location.hash = "#card";
  listeners.hashchange();
  assert.equal(node("subject").textContent, "Your code word card");
  assert.equal(node("heading")["aria-label"], "Your code word card is locked.");
  // The fragment change still resets anything in progress.
  assert.equal(node("callback").hidden, true);
  const attempt = node("unlock").click();
  resolve({ success: true });
  await attempt;
  assert.equal(node("callback").hidden, false);
  // And back to the plain lock page: the card mode goes with it.
  context.location.hash = "";
  listeners.hashchange();
  assert.equal(node("callback").hidden, true);
  assert.notEqual(node("subject").textContent, "Your code word card");
});

test("client navigation to the plan goes through a document load, including encoded history writes", async () => {
  const navigations = [], writes = [], listeners = {};
  const location = new URL("https://keepwise.uk/guides");
  location.assign = url => navigations.push(url);
  location.replace = location.assign;
  const context = vm.createContext({
    URL, location, DOMException, fetch: async url => url, history: {
      pushState: (...args) => writes.push(args[2]), replaceState: (...args) => writes.push(args[2]),
    },
    document: { addEventListener(name, fn) { listeners[name] = fn; } },
    addEventListener(name, fn) { listeners[name] = fn; },
  });
  context.window = context;
  context.top = context;
  vm.runInContext(read("lock-navigation.js"), context);
  for (const url of ["/library", "/LIBRARY/%68ousehold", "/a/%2E%2e/library%2fhousehold/one?x=1#two"]) {
    context.history.pushState({}, "", url);
    assert.equal(navigations.at(-1), new URL(url, location).href);
  }
  await assert.rejects(context.fetch("/library/household?_rsc=one"), { name: "AbortError" });
  assert.equal(await context.fetch("/emergency"), "/emergency");
  assert.equal(await context.fetch("/api/account"), "/api/account");
  context.history.replaceState({}, "", "/emergency");
  assert.deepEqual(writes, ["/emergency"]);
});

test("home follows native enrolment, cancellation and verified setting changes", async () => {
  const nodes = {}, listeners = {};
  const node = id => nodes[id] ??= {
    hidden: true, disabled: true, setAttribute(key, value) { this[key] = value; },
    addEventListener(event, fn) { this[event] = fn; }, scrollIntoView() {},
  };
  let available = false, enabled = false, allow = false;
  const rules = {
    lockStatus: async () => ({ available, enabled }),
    changeLock: async () => {
      if (allow) enabled = !enabled;
      return { success: allow };
    },
  };
  const context = vm.createContext({
    Capacitor: { Plugins: { StoreRules: rules } },
    document: { getElementById: node, addEventListener() {} },
    addEventListener(name, fn) { listeners[name] = fn; },
  });
  context.window = context;
  vm.runInContext(read("lock-settings.js"), context);
  await listeners.pageshow();
  const choice = node("lock-choice");
  assert.equal(choice.disabled, true);
  assert.equal(node("family-card").hidden, true);
  available = enabled = true;
  await listeners.pageshow();
  node("lock-settings").click();
  assert.equal(node("lock-options").hidden, false);
  assert.equal(choice.checked, true);
  assert.equal(node("family-card").hidden, false);
  choice.checked = false;
  await choice.change();
  assert.equal(choice.checked, true);
  allow = true;
  choice.checked = false;
  await choice.change();
  assert.equal(choice.checked, false);
  assert.equal(node("family-card").hidden, false);
  assert.match(read("index.html"), /href="lock.html#card" hidden/);
});

test("a missing bridge keeps the card closed and allows retry", async () => {
  const { node } = screen("#card", undefined);
  await node("unlock").click();
  assert.equal(node("callback").hidden, true);
  assert.equal(node("unlock").disabled, false);
});

test("only the native-held plan destination can resume, never a JS return URL", async () => {
  const { node } = screen("#next=/library", { unlock: async (...args) => {
    assert.equal(args.length, 0);
    return { success: true };
  } });
  await node("unlock").click();
  assert.equal(node("callback").hidden, true);
  assert.equal(node("unlock").disabled, true);
});

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const plugin = source("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
const bridge = source("ios/App/App/KeepWiseBridge.swift");
const body = (text, start) => text.slice(text.indexOf(start), text.indexOf("\n    }\n", text.indexOf(start)));

test("Android: a share that only changes the #fragment never leaves the web view hidden", () => {
  const resume = body(plugin, "void resume()");
  // Covered for a share only while a locked page is on screen; otherwise the page shows at once.
  assert.match(resume, /if \(HouseholdLock\.awaitingNewPage\(shareNavigation, lockedHere\(\), SystemClock\.elapsedRealtime\(\) - shareAt\)\)/);
  assert.match(source("android/app/src/main/java/uk/keepwise/app/HouseholdLock.java"),
    /return navigating && lockedHere && sinceStart >= 0 && sinceStart < 2_000;/);
  // J01-2: stays covered until the share's page is drawn, never lifted on a timer.
  assert.match(resume, /- shareAt\)\) \{\s*(\/\/[^\n]*\n\s*)*coverUntilDrawn\(\);\s*\/\/ J01-4: a destination chosen while away may be written to only after the lock check \(PR 414\)\.\s*acceptPickedSave\(\);\s*return;/);
  assert.doesNotMatch(resume, /postDelayed/);
  assert.match(plugin, /private boolean lockedHere\(\) \{\s*return HouseholdLock\.requiresUnlock\(view\(\)\.getUrl\(\)\) && !session\.unlocked && enabled\(\);/);
  const history = body(plugin, "void checkHistory(");
  // J01-2: a #fragment-only arrival shows only on a document already confirmed drawn.
  assert.match(history, /if \(!intercept\(url\) && shareArrived && !away && !coveredUntilDrawn &&\s*HouseholdLock\.sameDocument\(drawnDocument, url\)\) view\(\)\.setVisibility\(View\.VISIBLE\);/);
});

test("Android (J09-4): a page replacing a locked one shows only once drawn, never at start or commit", () => {
  assert.match(body(plugin, "void openingShare()"), /supersedeQueuedLock\(\);\s*if \(lockedHere\(\)\) coverUntilDrawn\(\);/);
  // While it is covered: no other path shows the view, and no lock screen is queued over the page that is coming.
  assert.match(body(plugin, "private boolean intercept("), /if \(widgetPage != null \|\| coveredUntilDrawn\) return true;/);
  // J01-2: a loaded page never lifts the cover; only a drawn one does.
  assert.doesNotMatch(body(plugin, "void pageLoaded("), /setVisibility/);
  // The queued lock screen is itself covered until drawn, and shown from its own visual commit.
  assert.match(body(plugin, "private boolean intercept("), /awaitingLockPage = true;\s*(\/\/[^\n]*\n\s*)*coverUntilDrawn\(\);/);
  assert.doesNotMatch(body(plugin, "private boolean intercept("), /View\.VISIBLE/);
  // Only a drawn document counts for #fragment-only shortcuts; a new document forgets it as it starts.
  assert.match(body(plugin, "void pageStarted("), /drawnDocument = null;/);
  assert.match(plugin, /void pageCommitVisible\(String url\) \{\s*(\/\/[^\n]*\n\s*)*if \(StoreRules\.isBlocked\(url\)\) \{\s*view\(\)\.setVisibility\(View\.INVISIBLE\);\s*leaveBlockedPage\(\);\s*return;\s*\}\s*(\/\/[^\n]*\n\s*)*drawnDocument = url;\s*if \(awaitingLockPage && local\("lock\.html"\)\.equals\(url\)\) \{\s*awaitingLockPage = false;/);
  assert.match(body(plugin, "private void showUnlessLocked()"), /!coveredUntilDrawn && widgetPage == null/);
  // Shown from onPageCommitVisible, unless it is the locked page itself; a page that never draws falls back in time.
  const drawn = body(plugin, "void pageCommitVisible(");
  assert.match(drawn, /if \(HouseholdLock\.requiresUnlock\(url\) && !session\.unlocked && enabled\(\)\) return;/);
  assert.match(drawn, /coveredUntilDrawn = false;[\s\S]*showUnlessLocked\(\)/);
  // J01-2: a page that never says it is drawn never has its cover lifted on a timer: the bundled Home opens instead,
  // itself covered until drawn.
  const cover = body(plugin, "private void coverUntilDrawn()");
  assert.match(cover, /postDelayed\(\(\) -> \{\s*if \(draw == drawWait && coveredUntilDrawn\) openSafeHome\(\);\s*\}/);
  assert.doesNotMatch(cover, /showUnlessLocked|setVisibility\(View\.VISIBLE\)|coveredUntilDrawn = false/);
  const safe = body(plugin, "private void openSafeHome(int attempt)");
  assert.match(safe, /coveredUntilDrawn = true;[\s\S]*setVisibility\(View\.INVISIBLE\);\s*view\(\)\.loadUrl\(local\("index\.html"\)\);/);
  assert.doesNotMatch(safe, /View\.VISIBLE|coveredUntilDrawn = false/);
  // Home not drawn after 10 s: loaded once more; still not drawn, the native screen. Never uncovered on a timer.
  assert.match(safe, /postDelayed\(\(\) -> \{\s*if \(wait != safeHomeWait \|\| !coveredUntilDrawn\) return;\s*if \(attempt < 2\) openSafeHome\(attempt \+ 1\);\s*else showSafeScreen\(\);\s*\}, 10_000\);/);
  // The native screen uses only the app's existing words: its name, Try again and Who to contact.
  const screen = body(plugin, "private void showSafeScreen()");
  assert.deepEqual([...screen.matchAll(/R\.string\.(\w+)/g)].map(m => m[1]), ["app_name", "try_again", "widget_contact"]);
  assert.doesNotMatch(screen, /\.text\("|\.button\("/);
  assert.match(screen, /hideSafeScreen\(\);\s*openSafeHome\(1\);/);
  assert.match(screen, /startActivity\(EmergencyActivity\.intent\(activity\)\)/);
  const strings = source("android/app/src/main/res/values/strings.xml");
  assert.match(strings, /<string name="try_again">Try again<\/string>/);
  assert.ok(source("www/lock.js").includes("Still locked. Try again."));
  // Drawn at last (or a newer cover): the wait ends and the native screen goes.
  assert.match(drawn, /coveredUntilDrawn = false;\s*drawWait\+\+;\s*safeHomeWait\+\+;\s*hideSafeScreen\(\);/);
  assert.match(cover, /safeHomeWait\+\+;/);
  // A widget's page that has arrived ends any cover, and emergency help drops a widget's page still on its way.
  assert.match(body(plugin, "private boolean widgetPageArrived("), /widgetFrom = null;\s*(\/\/[^\n]*\n\s*)*coveredUntilDrawn = false;/);
  // Emergency help no longer loads in the main web view (J01-3), so it has no widget page to drop.
  assert.match(source("android/app/src/main/java/uk/keepwise/app/MainActivity.java"),
    /public void onPageCommitVisible\(WebView view, String url\) \{\s*super\.onPageCommitVisible\(view, url\);\s*rules\.pageCommitVisible\(url\);/);
});

test("a reminder tap or Home note supersedes a queued lock screen on both platforms", () => {
  // J01-2: a verified reminder tap drops a queued lock, and a locked page still on screen stays covered until check-in
  // itself is drawn.
  assert.match(body(plugin, "public void openCheckIn("), /supersedeQueuedLock\(\);\s*if \(lockedHere\(\)\) coverUntilDrawn\(\);\s*getBridge\(\)\.getWebView\(\)\.loadUrl/);
  assert.match(body(plugin, "void openingShare()"), /supersedeQueuedLock\(\);/);
  assert.match(body(plugin, "private void supersedeQueuedLock()"), /lockLoad\+\+;[\s\S]*awaitingLockPage = false;[\s\S]*pending = null;/);
  assert.match(body(bridge, "@objc func openCheckIn("), /self\.supersedeQueuedLock\(\)\s*webView\.load/);
  assert.match(body(bridge, "private func loadHomeNote("), /rules\.supersedeQueuedLock\(\)\s*webView\.load/);
  // A locked page still on screen stays hidden after the queued lock screen is dropped.
  assert.match(body(bridge, "func supersedeQueuedLock()"), /isHidden = covered \|\| \(HouseholdLock\.requiresUnlock\(view\.url\) && !session\.unlocked && enabled\)/);
});
test("Help (openEmergency) supersedes a queued lock screen on both platforms, as a reminder tap does", () => {
  // Help pressed while a lock screen is queued: the queued lock.html must not replace emergency help or keep it hidden.
  // J01-3: on Android, Help opens its own screen, so nothing queued in the main web view can touch it.
  assert.match(body(plugin, "public void openEmergency("), /\(\(MainActivity\) getActivity\(\)\)\.openEmergencyScreen\(section\);/);
  assert.doesNotMatch(body(plugin, "public void openEmergency("), /loadUrl/);
  assert.match(body(bridge, "@objc func openEmergency("),
    /self\.supersedeQueuedLock\(\)\s*var target = URLComponents\(url: bridge\.config\.appStartServerURL\.appendingPathComponent\("emergency\.html"\), resolvingAgainstBaseURL: false\)\s*target\?\.fragment = section\s*guard let url = target\?\.url else \{ return \}\s*webView\.load\(URLRequest\(url: url\)\)/);
  assert.match(body(bridge, "@objc func openEmergency("), /let section = asked\.flatMap \{ Self\.emergencySections\.contains\(\$0\) \? \$0 : nil \}/);
  // The lock itself stays: superseding only drops the queued load, never unlocks the session.
  assert.doesNotMatch(body(plugin, "private void supersedeQueuedLock()"), /session\.unlocked =|session\.unlock\(/);
  assert.doesNotMatch(body(bridge, "func supersedeQueuedLock()"), /session\.unlocked =|session\.unlock\(/);
});

test("iOS: Back onto a spent lock screen keeps going back instead of bouncing forward", () => {
  const check = body(bridge, "func checkVisiblePage(");
  assert.match(check, /let cameBack = lastPage\.map \{ left in history\.forwardList\.contains \{ \$0 === left \} \} \?\? false/);
  assert.match(check, /if cameBack, let earlier = history\.backList\.last\(where: \{ !bundled\(\$0\.url, "lock\.html"\) \}\) \{\s*view\.go\(to: earlier\)/);
  assert.match(check, /\} else if !cameBack, view\.canGoForward \{\s*view\.goForward\(\)/);
  assert.match(check, /if finished \{ lastPage = view\.backForwardList\.currentItem \}/);
});

test("a fresh unlock forgets time away, so resuming from the credential screen cannot re-lock it", () => {
  assert.match(source("android/app/src/main/java/uk/keepwise/app/HouseholdLock.java"), /void unlock\(\) \{\s*unlocked = true;\s*away = -1;/);
  assert.match(body(plugin, "private void finish("), /session\.unlock\(\);/);
  assert.doesNotMatch(plugin, /session\.unlocked = true/);
  assert.match(source("ios/App/App/HouseholdLock.swift"), /mutating func unlock\(\) \{\s*unlocked = true\s*away = nil/);
  assert.match(bridge, /self\.session\.unlock\(\)/);
  assert.doesNotMatch(bridge, /session\.unlocked = true/);
});

test("A4: householdUnlocked answers only a yes or no from the lock session, on both platforms", () => {
  // Registered exactly once on iOS.
  assert.equal(bridge.match(/CAPPluginMethod\(name: "householdUnlocked"/g)?.length, 1);
  const android = body(plugin, "public void householdUnlocked(");
  const ios = body(bridge, "@objc func householdUnlocked(");
  // True only while the lock is in force and passed: a locked, switched-off or unavailable lock answers false.
  assert.match(android, /response\.put\("unlocked", session\.unlocked && enabled\(\)\);\s*call\.resolve\(response\);/);
  assert.match(ios, /call\.resolve\(\["unlocked": self\.session\.unlocked && self\.enabled\]\)/);
  // Only the boolean: one key, no URL, page or setting data, and it never changes the session.
  for (const method of [android, ios]) {
    assert.equal(method.match(/"unlocked"/g)?.length, 1);
    assert.doesNotMatch(method, /"(available|enabled|url|page|plan)"|session\.unlock\(|session\.unlocked =|pending/);
  }
  // Only the bundled pages or the KeepWise site may ask.
  assert.match(android, /page\.startsWith\(getBridge\(\)\.getLocalUrl\(\) \+ "\/"\)[\s\S]*keepwise_site[\s\S]*call\.reject/);
  assert.match(ios, /bundledPage \|\| \(site\.map \{ page\.absoluteString\.hasPrefix\(\$0 \+ "\/"\) \} \?\? false\)[\s\S]*call\.reject/);
});

test("a Home tap supersedes a queued lock screen on both platforms", () => {
  assert.match(body(plugin, "public void openHome("),
    /supersedeQueuedLock\(\);\s*getBridge\(\)\.getWebView\(\)\.loadUrl\(getBridge\(\)\.getLocalUrl\(\) \+ "\/index\.html"\)/);
  assert.match(body(bridge, "@objc func openHome("),
    /self\.supersedeQueuedLock\(\)\s*webView\.load\(URLRequest\(url: bridge\.config\.appStartServerURL\.appendingPathComponent\("index\.html"\)\)\)/);
});

test("J01-6: a sub-frame never drives the main page; a protected address there is cancelled, not queued", () => {
  const load = body(bridge, "override func shouldOverrideLoad(");
  // iOS: intercept() (which queues the lock screen over the main page) runs only for the main frame.
  assert.match(load, /guard navigationAction\.targetFrame\?\.isMainFrame == true else \{\s*if HouseholdLock\.requiresUnlock\(url\), !session\.unlocked, enabled \{ return true \}\s*return nil\s*\}\s*(\/\/[^\n]*\n\s*)*let source: WKFrameInfo\? = navigationAction\.sourceFrame\s*if let source, !source\.isMainFrame, HouseholdLock\.requiresUnlock\(url\), !session\.unlocked, enabled \{ return true \}\s*if intercept\(url\) \{ return true \}/);
  assert.ok(load.indexOf("guard navigationAction.targetFrame?.isMainFrame") < load.indexOf("intercept(url)"));
  // Android: a sub-frame request never reaches the plugins; what it may not open is cancelled there.
  const main = source("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(main, /public boolean shouldOverrideUrlLoading\(WebView view, WebResourceRequest request\) \{\s*if \(!request\.isForMainFrame\(\)\) return rules == null \|\| rules\.refuseSubFrame\(request\.getUrl\(\)\.toString\(\)\);\s*boolean handled = super\.shouldOverrideUrlLoading\(view, request\);/);
  const refuse = body(plugin, "boolean refuseSubFrame(");
  assert.match(refuse, /return StoreRules\.isBlocked\(target\) \|\|\s*\(HouseholdLock\.requiresUnlock\(target\) && !session\.unlocked && enabled\(\)\);/);
  assert.doesNotMatch(refuse, /intercept|pending|awaitingLockPage|loadUrl/);
});

test("J01-7: a buying page reached by pushState (/pricing) is hidden at once and left: back, or Home", () => {
  // iOS: the address observer checks every change, including pushState, before anything else.
  const check = body(bridge, "func checkVisiblePage(");
  assert.match(check, /^func checkVisiblePage\(_ view: WKWebView, finished: Bool = false\) \{\s*(\/\/[^\n]*\n\s*)*if StoreRules\.isBlocked\(view\.url\) \{\s*view\.isHidden = true\s*if view\.canGoBack \{\s*view\.goBack\(\)\s*\} else if let home = bridge\?\.config\.appStartServerURL \{\s*view\.load\(URLRequest\(url: home\.appendingPathComponent\("index\.html"\)\)\)\s*\}\s*return\s*\}/);
  assert.match(bridge, /urlObserver = webView\?\.observe\(\\\.url, options: \[\.new\]\) \{ \[weak self\] view, _ in\s*self\?\.rules\.checkVisiblePage\(view\)/);
  // Android: doUpdateVisitedHistory (which pushState also fires) does the same.
  const history = body(plugin, "void checkHistory(");
  assert.match(history, /if \(StoreRules\.isBlocked\(url\)\) \{\s*leaveBlockedPage\(\);\s*return;\s*\}/);
  assert.match(body(plugin, "private void leaveBlockedPage("), /coverUntilDrawn\(\);\s*if \(view\(\)\.canGoBack\(\)\) \{\s*leavingBlocked = true;\s*view\(\)\.goBack\(\);\s*\} else \{\s*leavingBlocked = false;\s*view\(\)\.loadUrl\(local\("index\.html"\)\);/);
  // Back within the same document draws no page, so the page before is shown there (unless locked).
  assert.match(history, /if \(leavingBlocked && drawnDocument != null\) \{\s*leavingBlocked = false;\s*coveredUntilDrawn = false;\s*drawWait\+\+;\s*safeHomeWait\+\+;\s*if \(!away\) showUnlessLocked\(\);\s*return;\s*\}/);
  // The address pushState gives is one the rules block, however it is written.
  const store = source("android/app/src/main/java/uk/keepwise/app/StoreRules.java");
  assert.match(store, /"\/pricing"/);
  assert.match(bridge, /static let blockedPaths = \["\/checkout", "\/pricing", "\/gift", "\/api\/billing"\]/);
});
