import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Dry run 28 Dec: a share handed to the checker, then KeepWise closed (swiped away) before the checker had it, was lost
// without a word. The apps now keep, between runs, only that a hand-over was under way, and report it once with its
// own note on the next start. Its words (CLM-9322) are new and pending: until approved nothing renders, in either app.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const app = read("www/app.js");
const home = read("www/index.html");
const swift = read("ios/App/App/KeepWiseBridge.swift");
const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
const lost = read("android/app/src/main/java/uk/keepwise/app/LostAfterRestart.java");
const claim = JSON.parse(read("../content/claims/register.json")).claims.find((c) => c.id === "CLM-9322");

function lostHome(hash, { approved = false } = {}) {
  const elements = {};
  const context = vm.createContext({
    navigator: { onLine: true }, location: { hash, pathname: "/index.html" },
    localStorage: { getItem: () => null }, scrollTo() {}, Promise,
    history: { replaceState() { context.location.hash = ""; } },
    addEventListener() {},
    document: {
      getElementById(id) {
        if (id === "checker-template") return null;
        return elements[id] ??= { addEventListener() {}, textContent: "", hidden: true, value: "" };
      },
      querySelectorAll() { return []; },
    },
  });
  context.window = context;
  let source = app;
  if (approved) source = source.replace("var SHARE_LOST_APPROVED = false;", "var SHARE_LOST_APPROVED = true;");
  vm.runInContext(read("www/site.js"), context);
  context.KW_CHECKER_LIVE = true;
  for (const script of [read("www/logic.js"), source]) vm.runInContext(script, context);
  return elements;
}

test("the note's words are registered, pending, and only in app.js behind their flag", () => {
  assert.ok(claim);
  assert.equal(claim.status, "pending-ben");
  assert.deepEqual(claim.sources, ["mobile/www/app.js"]);
  assert.equal(app.match(/var SHARE_LOST_NOTE = "([^"\\]*)";/)[1], claim.wording);
  assert.equal(app.match(/var SHARE_LOST_APPROVED = (true|false);/)[1], String(claim.status === "approved"));
  assert.equal(app.match(/SHARE_LOST_NOTE/g).length, 2, "declared once and used once, behind its flag");
  assert.match(app, /if \(SHARE_LOST_APPROVED && lostNote\) lostNote\.textContent = SHARE_LOST_NOTE;/);
  const template = home.slice(home.indexOf('<template id="checker-template">'), home.indexOf("</template>", home.indexOf('<template id="checker-template">')));
  assert.ok(template.includes('<p class="note" id="share-lost-note" role="status" hidden></p>'));
  for (const file of [home, swift, main, lost]) assert.ok(!file.includes(claim.wording));
});

test("while pending, #share-lost renders nothing; once approved, its own line", () => {
  let page = lostHome("#share-lost");
  assert.equal(page["share-lost-note"].hidden, true);
  assert.equal(page["share-lost-note"].textContent, "");
  for (const other of ["share-failed-note", "share-text-failed-note", "offline-share-note", "checker-soon-note"]) {
    assert.equal(page[other]?.hidden ?? true, true, other);
  }
  page = lostHome("#share-lost", { approved: true });
  assert.equal(page["share-lost-note"].hidden, false);
  assert.equal(page["share-lost-note"].textContent, claim.wording);
});

test("both apps keep the note off while pending, and only with shares open", () => {
  assert.match(swift, /enum ShareLostNote \{\s*static let approved = false\s*static let note = "share-lost"/);
  assert.match(swift, /guard ShareLostNote\.approved, sharesOpen else \{ return \}\s*shareIsText = left\.text\s*loadHomeNote\(webView, ShareLostNote\.note\)/);
  assert.match(lost, /static final boolean APPROVED = false;/);
  assert.match(main, /if \(!LostAfterRestart\.APPROVED \|\| !sharesOpen\(\)\) return;\s*shareIsText = left\.text;\s*showHomeNote\(LostAfterRestart\.NOTE\);/);
});

test("never to another account: an account change drops it, and it waits for the first look at the sign-in", () => {
  // iOS: accountChanged calls dropWaitingShare during the first look at the cookies, before the note may show.
  assert.match(swift.slice(swift.indexOf("func dropWaitingShare()")), /^func dropWaitingShare\(\) \{[\s\S]{0,400}leftOver = nil\s*restart\.ended\(\)/);
  assert.match(swift, /func reportLeftOver\(_ webView: WKWebView\) \{\s*guard let left = leftOver else \{ return \}\s*let plainHome = \(bridge\?\.config\.appStartServerURL\)\.map \{ CheckerPage\.isPlainHome\(webView\.url, start: \$0\) \} \?\? false/);
  assert.match(swift, /switch LeftOverNow\.decide\(looked: rules\.signIn\.looked, plainHome: plainHome,/);
  assert.match(swift, /guard looked, plainHome else \{ return \.wait \}\s*if let newest, newest != request \{ return \.drop \}\s*guard LostAfterRestart\.fresh\(started, at: now\) else \{ return \.drop \}\s*return busy \? \.wait : \.report/);
  assert.match(swift, /if leftOver != nil \{\s*rules\.readSignIn\(webView\.configuration\.websiteDataStore\.httpCookieStore\) \{ \[weak self, weak webView\] in\s*guard let self, let webView else \{ return \}\s*self\.reportLeftOver\(webView\)/);
  // Android: the account check is synchronous and moves the share generation on; a left-over from before it goes.
  assert.match(main, /void dropWaitingShare\(\) \{\s*dropHeldShare\(\);\s*pending\.cancel\(\);\s*reads\.replace\([^;]*;\s*(\/\/[^\n]*\n\s*)*leftOver = null;\s*leftOvers\.ended\(\);/);
  assert.match(main, /leftOver = leftOvers\.takeLeftOver\(bootCount\(\), SystemClock\.elapsedRealtime\(\)\);\s*registerPlugin\(WidgetsPlugin\.class\);/);
  assert.match(main, /if \(rules != null\) rules\.resume\(\);[\s\S]{0,900}reportLeftOver\(\);/);
  // Kept between runs: the request, the kind and the time only (never what was shared, nothing about the account).
  assert.match(swift, /defaults\.set\("\\\(request\)\|\\\(text \? 1 : 0\)\|\\\(boot \?\? "-"\)\|\\\(at\)", forKey: Self\.key\)/);
});

test("review of 84b978eef: only on the plain Home, never over a newer share, and every deliberate end clears the marker", () => {
  // iOS: the plain Home's own hook (as reportLostShare), and a newer request drops it; a share in hand keeps it waiting.
  assert.match(swift, /CheckerPage\.isPlainHome\(webView\.url, start: home\) \{\s*self\.reportLostShare\(webView\)\s*self\.reportLeftOver\(webView\)/);
  assert.match(swift, /let busy = heldShare != nil \|\| delivery\.isWaiting \|\| handOverWatch\.request != nil/);
  assert.match(swift, /heldShare = nil\s*\/\/[^\n]*\n\s*leftOver = nil/);
  assert.match(swift, /lastShareRequest = request\s*leftOver = nil/);
  assert.match(swift, /private func loadHomeNote\([^)]*\) \{[\s\S]{0,300}restart\.ended\(\)/);
  // Android: only on Home or the checker, only after a real account check, and each deliberate drop clears the marker.
  assert.match(main, /private void reportLeftOver\(\) \{\s*if \(leftOver == null \|\| bridge == null \|\| isFinishing\(\)\) return;\s*if \(rules == null \|\| !rules\.signInLooked\(\)\) return;/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/SignInWatch.java"), /boolean looked\(\) \{\s*return last != null;\s*\}/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java"), /boolean signInLooked\(\) \{\s*return signIn != null && signIn\.looked\(\);\s*\}/);
  for (const name of ["void dropWaitingPicture(", "void openEmergencyScreen(", "void showHomeNote(String note) {\n"]) {
    const at = main.indexOf(name);
    assert.ok(at > 0, name);
    assert.match(main.slice(at, at + 900), /leftOvers\.ended\(\);/, name);
  }
  assert.match(main, /default: if \(generation == reads\.shareGeneration\) leftOvers\.ended\(\); break;/);
  assert.match(main, /reportLostShare\(\);\s*\/\/[^\n]*\n\s*if \(bridge != null && ShareImage\.isPlainHome\(view\.getUrl\(\), bridge\.getLocalUrl\(\)\)\) reportLeftOver\(\);/);
});

test("review of 469140756: plain Home only, never under a widget's or reminder's page on its way, and the hour is checked again", () => {
  const report = main.slice(main.indexOf("private void reportLeftOver() {"), main.indexOf("private boolean sharesOpen()"));
  assert.match(report, /if \(!ShareImage\.isPlainHome\(bridge\.getWebView\(\)\.getUrl\(\), bridge\.getLocalUrl\(\)\)\) return;\s*if \(rules\.widgetPageOnItsWay\(\) \|\| ReminderTaps\.pending\(\)\) return;/);
  assert.doesNotMatch(report, /reportsLostShareOn/);
  assert.match(report, /leftOver = null;\s*\/\/[^\n]*\n\s*if \(!left\.fresh\(SystemClock\.elapsedRealtime\(\)\)\) return;\s*if \(!LostAfterRestart\.APPROVED/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/ReminderTaps.java"), /static synchronized boolean pending\(\) \{ return ticket != 0 && ticket == turn; \}/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java"), /boolean widgetPageOnItsWay\(\) \{\s*return widgetPage != null;\s*\}/);
  assert.match(swift, /newest: ShareRequest\.current\(\)\?\.id, busy: busy, started: left\.at, now: ShareClock\.seconds\(\)\)/);
});
