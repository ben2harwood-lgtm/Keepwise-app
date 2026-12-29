import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../www/${file}`, import.meta.url), "utf8");
const home = read("index.html");

test("home and help work from the bundle before any script runs", () => {
  assert.match(home, /<a [^>]*href="emergency.html">Who to contact<\/a>/);
  assert.match(home, /<form id="check-form"[^>]* hidden/);
  assert.match(home, /<p id="check-intro" hidden/);
  for (const [tag] of home.matchAll(/<a [^>]*data-site=[^>]*>/g)) assert.doesNotMatch(tag, /href=/);
  assert.match(read("app.css"), /\[data-site\]:not\(\[href\]\)\s*\{\s*display: none/);
  const help = read("emergency.html");
  assert.match(help, /href="index.html"/);
  assert.match(help, /href="tel:999"/);
  assert.doesNotMatch(help, /<script|<form|(?:src|href)="https?:[^"]+"[^>]*rel="stylesheet"/i);
  assert.doesNotMatch(help, /\bsrc=|<link\b(?![^>]*href="app\.css")/i);
  const css = read("app.css");
  const fonts = ['url("fonts/newsreader-latin-var.woff2")', 'url("fonts/manrope-latin-var.woff2")'];
  assert.deepEqual(css.match(/url\([^)]+\)/gi), fonts);
  assert.doesNotMatch(css.replace(fonts[0], "").replace(fonts[1], ""), /@import|url\(/i);
});

test("Delete my account continues in the sign-in view and recovers offline without a local form", () => {
  assert.match(home, /<a href="account-deletion\.html">Delete my account<\/a>/);
  const info = read("account-deletion.html");
  assert.equal(info.match(/font-src 'self'; /g)?.length, 1);
  assert.match(info.replace("font-src 'self'; ", ""), /http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'"/);
  assert.doesNotMatch(info, /<form|<input|<iframe|http-equiv="refresh"|target=|data-kw-buy|checkout|£/i);
  assert.deepEqual([...info.matchAll(/href="([^"]+)"/g)].map(m => m[1]), ["app.css", "index.html"]);
  assert.match(info, /payment records for six years/);
  assert.match(info, /If you have a paid subscription, the next page explains when deletion can finish\./);
  assert.match(info, /id="offline-note" role="status">[^<]*connect/i);
  assert.match(info, /<a [^>]*data-site="\/account\/delete">Continue to delete my account<\/a>/);
  const paths = [...info.matchAll(/data-site="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(paths, ["/account/delete"]);
  const listeners = {}, note = {};
  const link = {
    getAttribute: () => paths[0], addEventListener(name, fn) { this[name] = fn; },
    setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
  };
  const context = vm.createContext({
    navigator: { onLine: false }, scrollTo() {},
    addEventListener(name, fn) { listeners[name] = fn; },
    document: {
      getElementById: id => id === "offline-note" ? note : null,
      querySelectorAll: selector => selector === "[data-site]" ? [link] : [],
    },
  });
  context.window = context;
  const scripts = [...info.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ["site.js", "logic.js", "app.js"]);
  for (const file of scripts) vm.runInContext(read(file), context);
  assert.equal(note.hidden, false);
  assert.equal(link.href, undefined);
  for (const event of ["online", "pageshow"]) {
    context.navigator.onLine = true;
    listeners[event]();
    assert.equal(note.hidden, true);
    assert.equal(link.href, "https://keepwise.uk/account/delete");
    link.click({ preventDefault: () => assert.fail("online link was intercepted") });
    context.navigator.onLine = false;
    let prevented = false;
    link.click({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    listeners.offline();
    assert.equal(note.hidden, false);
    assert.equal(link.href, undefined);
  }
});

test("web links disappear offline or when connectivity is unknown and recover on reconnect", () => {
  const listeners = {};
  const elements = {};
  const links = [...home.matchAll(/data-site="([^"]+)"/g)].map(([, path]) => ({
    path, getAttribute: () => path, addEventListener() {},
    setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
  }));
  assert.ok(links.length > 0);
  const context = vm.createContext({
    navigator: { onLine: false }, location: { hash: "" }, localStorage: { getItem: () => null },
    addEventListener(name, fn) { listeners[name] = fn; },
    document: {
      getElementById(id) { return elements[id] ??= { addEventListener() {} }; },
      querySelectorAll(selector) { return selector === "[data-site]" ? links : []; },
    },
  });
  context.window = context;
  for (const file of ["site.js", "logic.js", "app.js"]) vm.runInContext(read(file), context);
  assert.equal(elements["offline-note"].hidden, false);
  for (const link of links) assert.equal(link.href, undefined);
  for (const state of [false, true, undefined, true, false]) {
    context.navigator.onLine = state;
    listeners[state ? "online" : "offline"]();
    assert.equal(elements["offline-note"].hidden, state === true);
    for (const link of links) assert.equal(link.href, state ? "https://keepwise.uk" + link.path : undefined);
    assert.equal(elements["check-form"].hidden, true);
    assert.equal(elements["check-card"].hidden, true);
  }
  context.navigator.onLine = true;
  listeners.pageshow();
  for (const link of links) assert.equal(link.href, "https://keepwise.uk" + link.path);
});

test("the offline deletion page uses the website payment retention policy", async () => {
  const { PAYMENT_RETENTION, APPLE_RETENTION } = await import("../../lib/payment-retention.ts");
  assert.ok(read("account-deletion.html").includes(PAYMENT_RETENTION));
  // Roll-122 store Q03 J01-1: the whole current Apple paragraph, word for word.
  assert.ok(read("account-deletion.html").includes(APPLE_RETENTION));
  // Read as text: that file also looks up approved wording, which plain Node can't load.
  const [, copies] = readFileSync(new URL("../../lib/deletion-copies.ts", import.meta.url), "utf8").match(/DELETION_COPIES = "([^"]+)"/);
  assert.ok(read("account-deletion.html").includes(copies));
});

test("submission blocker 1 requires the privacy notice to be out of draft", () => {
  const checklist = readFileSync(new URL("../../docs/mobile/SUBMISSION.md", import.meta.url), "utf8");
  const first = checklist.split("## Blockers before anyone presses Submit")[1].split("\n2.")[0];
  assert.match(first, /^1\. The privacy notice must be out of draft \(record complete, ICO number, support address\) before submit\./m);
  assert.match(first, /hello@keepwise\.uk/);
});

test("the account build flag controls sign-in, household, reminder and both deletion links", () => {
  assert.match(home, /data-account hidden data-site="\/sign-in"/);
  assert.match(home, /data-account hidden data-site="\/library\/household"/);
  assert.match(home, /data-account hidden><a href="account-deletion.html"/);
  assert.match(read("account-deletion.html"), /data-account hidden data-site="\/account\/delete"/);
  assert.match(read("app.css"), /\[data-account\]\[hidden\] \{ display: none/);
  for (const enabled of [false, true, undefined]) {
    const item = {};
    const context = vm.createContext({
      KW_ACCOUNTS: enabled, addEventListener() {}, navigator: { onLine: true },
      document: { getElementById: id => id === "offline-note" || id === "remind-status" ? {} : null,
        querySelectorAll: selector => selector === "[data-account]" ? [item] : [] },
    });
    context.window = context;
    vm.runInContext(read("logic.js"), context);
    vm.runInContext(read("app.js"), context);
    assert.equal(item.hidden, enabled !== true);
  }
});

test("offline contacts and reminders lead the home, with no visible checker prompt in OFF", () => {
  const visible = home.replace(/<section [^>]* hidden>[\s\S]*?<\/section>/g, "");
  assert.doesNotMatch(visible, /check-title|check-form|check-intro|checker-off-note|Not sure about a message/);
  assert.match(visible, /<h1 [^>]*>Something happening now\?<\/h1>[\s\S]*href="emergency.html"[\s\S]*Family check-in reminder[\s\S]*<nav/);
});

test("home keeps local destinations and leaves the lock and code word unavailable", () => {
  assert.match(home, /<button [^>]*disabled[^>]*aria-label="App lock unavailable"/);
  assert.doesNotMatch(home, /code.word|Face ID|Blue kettle/i);
  assert.match(home, /<nav [^>]*aria-label="Main"[^>]*>[\s\S]*aria-current="page"[\s\S]*href="emergency.html"/);
  assert.match(home, /href="check-in.html"/);
  assert.match(home, /data-site="\/first-hour"[\s\S]*data-site="\/guides"/);
  assert.match(home, /id="today"/);
  assert.match(home, /id="greeting"/);
});

test("A4: only the Plan link stays live offline, and only when the build allows it and the app holds a saved plan", async () => {
  assert.match(read("site.js"), /^window\.KW_PLAN_OFFLINE = false;$/m);
  assert.deepEqual([...home.matchAll(/<a [^>]*data-offline-plan[^>]*>/g)].map(([tag]) => tag.match(/data-site="([^"]+)"/)[1]),
    ["/library/household"]);
  const saved = value => ({ planSaved: async () => ({ saved: value }) });
  const cases = [
    [true, true, saved(true), true], [true, true, saved(false), false], [true, true, saved("yes"), false],
    [true, true, { planSaved: async () => { throw new Error("no"); } }, false], [true, true, {}, false],
    [true, true, undefined, false], [true, false, saved(true), false], [false, true, saved(true), false],
    [true, undefined, saved(true), false],
  ];
  for (const [accounts, planOffline, rules, live] of cases) {
    const listeners = {};
    const links = [...home.matchAll(/<a ([^>]*data-site="([^"]+)"[^>]*)>/g)].map(([, attrs, path]) => ({
      path, offline: attrs.includes("data-offline-plan"), clicks: [],
      getAttribute: () => path, hasAttribute(name) { return name === "data-offline-plan" && this.offline; },
      addEventListener(type, fn) { if (type === "click") this.clicks.push(fn); },
      setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
    }));
    const elements = {};
    const context = vm.createContext({
      navigator: { onLine: false }, location: { hash: "" }, localStorage: { getItem: () => null }, scrollTo() {},
      addEventListener(name, fn) { listeners[name] = fn; }, Promise,
      Capacitor: rules === undefined ? undefined : { Plugins: { StoreRules: rules } },
      document: {
        getElementById(id) { return elements[id] ??= { addEventListener() {} }; },
        querySelectorAll(selector) { return selector === "[data-site]" ? links : []; },
      },
    });
    context.window = context;
    vm.runInContext(read("site.js"), context);
    Object.assign(context, { KW_ACCOUNTS: accounts, KW_PLAN_OFFLINE: planOffline });
    for (const file of ["logic.js", "app.js"]) vm.runInContext(read(file), context);
    for (const link of links) assert.equal(link.href, undefined, "nothing is live before the app answers");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(elements["offline-note"].hidden, false);
    for (const link of links) {
      const kept = live && link.offline;
      assert.equal(link.href, kept ? "https://keepwise.uk" + link.path : undefined, link.path);
      let prevented = false;
      link.clicks.forEach(fn => fn({ preventDefault() { prevented = true; } }));
      assert.equal(prevented, !kept, link.path);
    }
  }
});

test("A4: Help opens the bundled contacts, and the saved-plan flag is a yes or no only, on both platforms", () => {
  const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
  const java = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java", import.meta.url), "utf8");
  for (const name of ["openEmergency", "setPlanSaved", "planSaved"]) assert.match(swift, new RegExp(`CAPPluginMethod\\(name: "${name}"`));
  assert.match(swift, /func openEmergency[\s\S]*?appStartServerURL\.appendingPathComponent\("emergency\.html"\)/);
  // J01-3: on Android, Help opens the bundled contacts in their own screen (EmergencyActivity, emergency.html).
  assert.match(java, /public void openEmergency\(PluginCall call\) \{[\s\S]*?\(\(MainActivity\) getActivity\(\)\)\.openEmergencyScreen\(section\);/);
  assert.match(readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/EmergencyActivity.java", import.meta.url), "utf8"), /"\/assets\/public\/emergency\.html"/);
  assert.match(swift, /func setPlanSaved[\s\S]*?call\.getBool\("saved"\) == true/);
  assert.match(java, /public void setPlanSaved[\s\S]*?Boolean\.TRUE\.equals\(call\.getBoolean\("saved"\)\)/);
  for (const source of [swift, java]) {
    const body = source.slice(source.indexOf("openEmergency"), source.indexOf("shouldOverrideLoad"));
    // H10 J01-3: the one string read is a section id, checked against the fixed list straight away.
    assert.doesNotMatch(body.replace(/call\.getString\("section"\)/g, ""), /getString\(|call\.getString|getUrl/);
  }
});

test("A4: returning to the home asks again, so a plan removed by sign-out turns the offline Plan link off", async () => {
  const listeners = {};
  let saved = true;
  const link = { path: "/library/household", getAttribute: () => "/library/household", hasAttribute: () => true,
    addEventListener() {}, setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  const context = vm.createContext({
    navigator: { onLine: false }, location: { hash: "" }, localStorage: { getItem: () => null }, scrollTo() {}, Promise,
    addEventListener(name, fn) { listeners[name] = fn; },
    Capacitor: { Plugins: { StoreRules: { planSaved: async () => ({ saved }) } } },
    document: { getElementById: () => ({ addEventListener() {} }), querySelectorAll: s => s === "[data-site]" ? [link] : [] },
  });
  context.window = context;
  vm.runInContext(read("site.js"), context);
  Object.assign(context, { KW_ACCOUNTS: true, KW_PLAN_OFFLINE: true });
  for (const file of ["logic.js", "app.js"]) vm.runInContext(read(file), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(link.href, "https://keepwise.uk/library/household");
  saved = false;
  listeners.pageshow();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(link.href, undefined);
});

function unreachableHome(onLine, approved) {
  const listeners = {};
  const elements = {};
  const replaced = [];
  const context = vm.createContext({
    navigator: { onLine }, location: { hash: "#site-unreachable", pathname: "/index.html" },
    localStorage: { getItem: () => null }, scrollTo() {},
    history: { replaceState(_, __, path) { replaced.push(path); context.location.hash = ""; } },
    addEventListener(name, fn) { (listeners[name] ??= []).push(fn); },
    document: {
      getElementById(id) { return elements[id] ??= { addEventListener() {}, textContent: "approved" }; },
      querySelectorAll() { return []; },
    },
  });
  context.window = context;
  const app = approved ? read("app.js").replace("var SITE_UNREACHABLE_APPROVED = false;", "var SITE_UNREACHABLE_APPROVED = true;") : read("app.js");
  for (const source of [read("site.js"), read("logic.js"), app]) vm.runInContext(source, context);
  return { listeners, note: elements["offline-note"], replaced };
}

test("N6: until its line is approved, an unreachable site never shows \"You're offline\" on a working connection", () => {
  const { listeners, note, replaced } = unreachableHome(true, false);
  assert.equal(note.hidden, true);
  assert.equal(note.textContent, "approved");
  assert.deepEqual(replaced, ["/index.html"]);
  for (const event of ["online", "pageshow"]) listeners[event].forEach(fn => fn());
  assert.equal(note.hidden, true);
  // With no connection the offline note is right, and shows.
  assert.equal(unreachableHome(false, false).note.hidden, false);
});

test("N6: once approved, the site-unreachable line shows and stays up whatever the connection does", () => {
  const { listeners, note } = unreachableHome(true, true);
  assert.equal(note.hidden, false);
  assert.match(note.textContent, /^KeepWise can't be reached right now\./);
  for (const event of ["online", "pageshow", "offline", "online"]) listeners[event].forEach(fn => fn());
  assert.equal(note.hidden, false);
});

test("PR 418 review: the existing offline note is registered, pending", () => {
  const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url), "utf8"));
  const claim = claims.find(c => c.id === "CLM-418-002");
  assert.equal(claim.status, "pending-ben");
  assert.ok(home.includes(`id="offline-note" role="status" hidden>${claim.wording}</p>`));
});

test("N6: the site-unreachable line is registered, pending, and stays off until Ben approves it", () => {
  const app = read("app.js");
  const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url), "utf8"));
  const claim = claims.find(c => c.id === "CLM-418-001");
  assert.ok(claim);
  assert.deepEqual(claim.sources, ["mobile/www/app.js"]);
  const wording = app.match(/var SITE_UNREACHABLE_NOTE = `([^`$\\]*)`;/)[1];
  assert.equal(wording, claim.wording, "the shipped words are the registered words");
  const approved = app.match(/var SITE_UNREACHABLE_APPROVED = (true|false);/)[1];
  assert.equal(approved, String(claim.status === "approved"), "flip the flag only once the claim is approved");
  assert.match(app, /if \(SITE_UNREACHABLE_APPROVED\) document\.getElementById\("offline-note"\)\.textContent = SITE_UNREACHABLE_NOTE;/);
  assert.equal(app.match(/SITE_UNREACHABLE_NOTE/g).length, 2, "declared once and used once, behind its flag");
  // The new words are nowhere in the bundled pages themselves.
  assert.ok(!home.includes("can't be reached"));
});

test("N6: a failed or stalled main-frame load of the site opens Home with #site-unreachable, on both platforms", () => {
  const src = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const bridge = src("ios/App/App/KeepWiseBridge.swift");
  // iOS: in front of Capacitor's delegate, which still gets every call.
  assert.match(bridge, /siteLoads\.inner = webView\?\.navigationDelegate\s*webView\?\.navigationDelegate = siteLoads/);
  // Roll-122 store Q02 J01-2: a site page answered 500 to 599 shows the note on the iPhone too (Android: isUnavailableStatus).
  const watch = src("ios/App/App/HouseholdLock.swift");
  assert.match(watch, /if let status = \(navigationResponse\.response as\? HTTPURLResponse\)\?\.statusCode, \(500\.\.\.599\)\.contains\(status\),\s*SiteUnreachable\.isPagePath\(url\.path\), let unavailable \{\s*decisionHandler\(\.cancel\)\s*unavailable\(webView\)/);
  assert.match(bridge, /signInResponses\.unavailable = \{ \[weak self\] view in\s*guard let self else \{ return \}\s*self\.siteWait \+= 1\s*self\.loadHomeNote\(view, SiteUnreachable\.note\)/);
  assert.match(bridge, /func webView\(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error\) \{\s*inner\?\.webView\?\(webView, didFailProvisionalNavigation: navigation, withError: error\)\s*failed\?\(webView, error\)/);
  assert.match(bridge, /func webView\(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error\) \{\s*inner\?\.webView\?\(webView, didFail: navigation, withError: error\)\s*failed\?\(webView, error\)/);
  assert.match(bridge, /override func forwardingTarget\(for aSelector: Selector!\) -> Any\? \{\s*inner\?\.responds\(to: aSelector\) == true \? inner : nil/);
  // Cancelled loads (the household lock and the buying rules cancel some) never count; only the site does.
  assert.match(bridge, /if e\.domain == NSURLErrorDomain && e\.code == NSURLErrorCancelled \{ return false \}/);
  assert.match(bridge, /static let firstPaintTimeout: TimeInterval = 8/);
  assert.match(bridge, /guard let self, let view, self\.siteWait == wait else \{ return \}[\s\S]*?self\.loadHomeNote\(view, SiteUnreachable\.note\)/);
  // roll-112 Q02 J01-4: the first bytes don't end the wait: the page then has loadTimeout to finish.
  assert.match(bridge, /siteLoads\.committed = \{ \[weak self\] view in self\?\.siteLoadCommitted\(view\) \}\s*siteLoads\.finished = \{ \[weak self\] _ in self\?\.siteWait \+= 1 \}/);
  assert.match(bridge, /static let loadTimeout: TimeInterval = 20/);
  assert.match(bridge, /func webView\(_ webView: WKWebView, didFinish navigation: WKNavigation!\) \{\s*inner\?\.webView\?\(webView, didFinish: navigation\)\s*finished\?\(webView\)/);
  assert.match(bridge, /private func siteLoadCommitted\(_ view: WKWebView\) \{\s*siteWait \+= 1\s*guard SiteUnreachable\.isSite\(view\.url\) else \{ return \}\s*let wait = siteWait\s*DispatchQueue\.main\.asyncAfter\(deadline: \.now\(\) \+ SiteUnreachable\.loadTimeout\)/);
  // Roll-115 Q01 J01-4: only a page that still shows nothing is replaced; anything drawn (a form included) stays.
  assert.match(bridge, /let blank = "\(document\.readyState === 'loading' && !\(document\.body && document\.body\.innerText\.trim\(\)\)"\s*\+ " && !document\.querySelector\('input, textarea, select, button, \[contenteditable\]'\)\) \? 'blank' : 'shown'"\s*view\.evaluateJavaScript\(blank\)[\s\S]*?guard \(result as\? String\) == "blank" else \{ return \}/);
  assert.match(bridge, /static let note = "site-unreachable"/);
  // Android: onReceivedError for the main frame (unreachable errors only), and no answer within 8 seconds.
  const main = src("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(main, /public void onReceivedError\(WebView view, WebResourceRequest request, WebResourceError error\) \{\s*super\.onReceivedError\(view, request, error\);\s*if \(request\.isForMainFrame\(\) && rules != null && StoreRules\.isUnreachableError\(error\.getErrorCode\(\)\)\) \{\s*rules\.siteFailed\(request\.getUrl\(\)\.toString\(\)\);/);
  const plugin = src("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  assert.match(plugin, /void siteFailed\(String url\) \{\s*if \(!StoreRules\.isSite\(url\)\) return;\s*siteWait\+\+;\s*\(\(MainActivity\) getActivity\(\)\)\.showHomeNote\("site-unreachable"\);/);
  // PR 418 review: the wait starts when the load is asked for (links, redirects, the app's own loads), ends at the
  // server's answer or any history change, never stops a page, and never fires in the background.
  assert.match(main, /boolean handled = super\.shouldOverrideUrlLoading\(view, request\);[\s\S]{0,160}if \(!handled && rules != null\) rules\.siteLoadRequested\(request\.getUrl\(\)\.toString\(\)\);\s*return handled;/);
  // Shared text and pictures both load the checker through deliverShare (Q02 J01-8).
  assert.match(main, /rules\.siteLoadRequested\(checker\);\s*\}\s*webView\.loadUrl\(checker\);/);
  assert.match(main, /super\.doUpdateVisitedHistory\(view, url, reload\);[\s\S]{0,140}rules\.siteCommitted\(\);/);
  assert.match(plugin, /void siteCommitted\(\) \{\s*siteWait\+\+;\s*\}/);
  assert.match(plugin, /if \(wait != siteWait \|\| away\) return;\s*siteWait\+\+;\s*\(\(MainActivity\) getActivity\(\)\)\.showHomeNote\("site-unreachable"\);\s*\}, StoreRules\.FIRST_PAINT_TIMEOUT_MS\);/);
  assert.doesNotMatch(plugin, /stopLoading\(\)/);
  assert.match(plugin, /void pageStarted\(String url\) \{[\s\S]{0,300}if \(!StoreRules\.isSite\(url\)\) siteWait\+\+;/);
  for (const name of ["HOST_LOOKUP", "CONNECT", "TIMEOUT", "IO", "FAILED_SSL_HANDSHAKE", "PROXY_AUTHENTICATION"]) {
    assert.match(src("android/app/src/main/java/uk/keepwise/app/StoreRules.java"), new RegExp(`case android\\.webkit\\.WebViewClient\\.ERROR_${name}:`));
  }
  assert.match(plugin.split("void pageCommitVisible(String url) {")[1].split("\n    }\n")[0], /siteWait\+\+;/);
  assert.match(src("android/app/src/main/java/uk/keepwise/app/StoreRules.java"), /static final long FIRST_PAINT_TIMEOUT_MS = 8_000;/);
});

test("PR 418 review: Back from Home never returns to the page that failed (site-unreachable or offline note)", () => {
  const src = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const main = src("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const plugin = src("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  assert.match(main, /void showHomeNote\(String note\) \{[\s\S]{0,200}rules\.homeNoteRequested\(note\);/);
  // The offline note for a share goes through showHomeNote (Q02 J01-8), which marks it above.
  assert.match(main, /if \(!isOnline\(\)\) \{\s*showHomeNote\("offline-share"\);/);
  assert.match(plugin, /forgetHistoryAtHome = "site-unreachable"\.equals\(note\) \|\| "offline-share"\.equals\(note\);/);
  // Only once Home itself is drawn, so the current entry is Home and only what was behind it goes.
  const drawn = plugin.split("void pageCommitVisible(String url) {")[1].split("\n    }\n")[0];
  assert.match(drawn, /if \(forgetHistoryAtHome && url != null && url\.startsWith\(local\("index\.html"\)\)\) \{\s*forgetHistoryAtHome = false;\s*view\(\)\.clearHistory\(\);\s*\}/);
});

test("PR 418 review: on iPhone, swipe-back is off on the Home opened with the site-unreachable or offline note", () => {
  const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
  assert.match(swift, /guard let target = parts\?\.url else \{ return \}\s*rules\.homeNoteRequested\(note\)/);
  assert.match(swift, /homeNoteLoading = note == SiteUnreachable\.note \|\| note == "offline-share"/);
  assert.match(swift, /if finished, homeNoteLoading, bundled\(view\.url, "index\.html"\) \{\s*homeNoteLoading = false\s*freshHome = view\.backForwardList\.currentItem\s*\}/);
  assert.match(swift, /view\.allowsBackForwardNavigationGestures = !onFreshHome && (!lastAccountPages\.anyIn\(around\) && )?\(session\.unlocked \|\|/);
});

// Q03 J01-6: with the checker live, the bundled Home's check box hands the words to the app (the one-use in-memory
// hand-over, as a share does) and never puts them in the address. The box is cleared once the app has them.
function liveHome({ onLine = true, checkText } = {}) {
  const elements = {};
  let submit;
  const location = { hash: "", pathname: "/index.html", href: "capacitor://localhost/index.html" };
  const calls = [];
  const context = vm.createContext({
    navigator: { onLine }, location, localStorage: { getItem: () => null }, scrollTo() {}, Promise,
    history: { replaceState() {} },
    addEventListener() {},
    Capacitor: { Plugins: { StoreRules: checkText === undefined ? {} : { checkText: async (args) => { calls.push(args); return checkText(args); } } } },
    document: {
      getElementById(id) {
        if (id === "check-form") return elements[id] ??= { addEventListener(name, fn) { if (name === "submit") submit = fn; } };
        if (id === "checker-template") return null;
        return elements[id] ??= { addEventListener() {}, value: "" };
      },
      querySelectorAll: () => [],
    },
  });
  context.window = context;
  vm.runInContext(read("site.js"), context);
  context.KW_CHECKER_LIVE = true;
  for (const file of ["logic.js", "app.js"]) vm.runInContext(read(file), context);
  const box = elements["check-text"];
  return {
    box, calls, location,
    async send(text) { box.value = text; submit({ preventDefault() {} }); for (let i = 0; i < 5; i++) await Promise.resolve(); },
  };
}

test("Q03 J01-6: Home hands typed words to the app, never in the address, and clears the box after", async () => {
  const home = liveHome({ checkText: () => undefined });
  await home.send("Hi Mum, my phone broke. Text me on 07700 900123");
  assert.deepEqual(home.calls.map(c => c.text), ["Hi Mum, my phone broke. Text me on 07700 900123"]);
  assert.equal(home.box.value, "");
  assert.equal(home.location.href, "capacitor://localhost/index.html");
  assert.equal(home.location.hash, "");
  assert.doesNotMatch(read("app.js"), /logic\.checkUrl|#share=/);
  assert.match(read("index.html"), /<textarea id="check-text" rows="4" autocomplete="off"/);
  // Q03 J01-9: sent cleaned, cut to the agreed length and marked cut, with lone surrogates as U+FFFD.
  const long = liveHome({ checkText: () => undefined });
  await long.send("a\udc00\udc00b" + "x".repeat(5000));
  assert.equal(long.calls[0].text, "a\ufffd\ufffdb" + "x".repeat(3996));
  assert.equal(long.calls[0].cut, true);
  assert.equal(home.calls[0].cut, false);
});

test("Q03 J01-6: if the app can't take the words, they stay in the box and nothing opens", async () => {
  const refused = liveHome({ checkText: () => { throw new Error("unavailable"); } });
  await refused.send("a message");
  assert.equal(refused.calls.length, 1);
  assert.equal(refused.box.value, "a message");
  assert.equal(refused.location.href, "capacitor://localhost/index.html");
  // No app plugin: nothing is sent anywhere, and the words stay.
  const none = liveHome();
  await none.send("a message");
  assert.equal(none.box.value, "a message");
  assert.equal(none.location.href, "capacitor://localhost/index.html");
  // Offline: the app isn't asked; the offline note shows (updateConnection) and the words stay.
  const offline = liveHome({ onLine: false, checkText: () => undefined });
  await offline.send("a message");
  assert.equal(offline.calls.length, 0);
  assert.equal(offline.box.value, "a message");
  // An empty box sends nothing.
  const empty = liveHome({ checkText: () => undefined });
  await empty.send("   ");
  assert.equal(empty.calls.length, 0);
});

test("Q03 J01-6: both apps take Home's words only from the bundled Home and use the share hand-over", () => {
  const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
  const java = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java", import.meta.url), "utf8");
  const main = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/MainActivity.java", import.meta.url), "utf8");
  assert.match(swift, /CAPPluginMethod\(name: "checkText", returnType: CAPPluginReturnPromise\)/);
  assert.match(swift, /@objc func checkText\(_ call: CAPPluginCall\) \{[\s\S]{0,400}page\.scheme == home\.scheme, page\.host == home\.host, page\.port == home\.port,\s*page\.path == "\/" \|\| page\.path == "\/index\.html"/);
  assert.match(swift, /func checkTypedText\(_ text: String, cut: Bool\) -> Bool \{\s*guard checkerLive, let webView, site != nil, let clean = SharedInbox\.clean\(text\) else \{ return false \}\s*cancelWaitingHandOver\(webView\)\s*let request = ShareRequest\.begin\(\)/);
  assert.match(swift, /heldShare = \(\.text\(clean, cut: cut \|\| SharedInbox\.isCut\(text\)\), request\)\s*showHeldShare\(confirmed: true\)/);
  assert.match(java, /public void checkText\(PluginCall call\) \{[\s\S]{0,240}if \(!home\(view\(\)\.getUrl\(\)\)\) \{ call\.reject\("Not available here"\); return; \}/);
  assert.match(main, /boolean checkTypedText\(String text, boolean cut\) \{[\s\S]{0,200}ShareHold share = ShareHold\.typed\(text, cut, SystemClock\.elapsedRealtime\(\)\);[\s\S]{0,200}reads\.replace\(bridge\.getWebView\(\)\);\s*held = share;\s*showHeldShare\(\);/);
});

// Q03: a text share (or words typed on Home) that wasn't checked lands with #share-text-failed. Its own line
// (CLM-418-007) is pending: until approved the existing line shows, and with the checker off the note isn't there.
function failedHome(hash, { approved = false, live = true } = {}) {
  const elements = {};
  const context = vm.createContext({
    navigator: { onLine: true }, location: { hash, pathname: "/index.html" },
    localStorage: { getItem: () => null }, scrollTo() {}, Promise,
    history: { replaceState() { context.location.hash = ""; } },
    addEventListener() {},
    document: {
      getElementById(id) {
        // The checker template's notes are in the page only once the checker is live.
        if (!live && /^(share-failed-note|share-text-failed-note|offline-share-note|check-form)$/.test(id)) return null;
        if (id === "checker-template") return null;
        return elements[id] ??= { addEventListener() {}, textContent: "", hidden: true, value: "" };
      },
      querySelectorAll() { return []; },
    },
  });
  context.window = context;
  let app = read("app.js");
  if (approved) app = app.replace("var SHARE_TEXT_FAILED_APPROVED = false;", "var SHARE_TEXT_FAILED_APPROVED = true;");
  vm.runInContext(read("site.js"), context);
  if (live) context.KW_CHECKER_LIVE = true;
  for (const source of [read("logic.js"), app]) vm.runInContext(source, context);
  return elements;
}

test("Q03: a text that wasn't checked gets its own line once approved; until then the existing line, as before", () => {
  const app = read("app.js");
  const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url), "utf8"));
  const claim = claims.find(c => c.id === "CLM-418-007");
  assert.ok(claim);
  assert.equal(claim.status, "pending-ben");
  assert.deepEqual(claim.sources, ["mobile/www/app.js"]);
  const wording = app.match(/var SHARE_TEXT_FAILED_NOTE = "([^"\\]*)";/)[1];
  assert.equal(wording, claim.wording, "the shipped words are the registered words");
  const approved = app.match(/var SHARE_TEXT_FAILED_APPROVED = (true|false);/)[1];
  assert.equal(approved, String(claim.status === "approved"), "flip the flag only once the claim is approved");
  assert.match(app, /if \(SHARE_TEXT_FAILED_APPROVED && textFailedNote\) textFailedNote\.textContent = SHARE_TEXT_FAILED_NOTE;/);
  assert.equal(app.match(/SHARE_TEXT_FAILED_NOTE/g).length, 2, "declared once and used once, behind its flag");
  // The note is empty in the page, inside the checker template (not in the page while the checker is off).
  const template = home.slice(home.indexOf('<template id="checker-template">'), home.indexOf("</template>", home.indexOf('<template id="checker-template">')));
  assert.ok(template.includes('<p class="note" id="share-text-failed-note" role="status" hidden></p>'));
  assert.ok(!home.includes(claim.wording));
  // The picture line is unchanged.
  assert.ok(template.includes(`<p class="note" id="share-failed-note" role="status" hidden>KeepWise couldn't read that picture, and it wasn't kept. Try sharing a screenshot, or type the words into the box above.</p>`));

  // Pending: #share-text-failed shows the existing line, and the new note stays empty and hidden.
  let page = failedHome("#share-text-failed");
  assert.equal(page["share-failed-note"].hidden, false);
  assert.equal(page["share-text-failed-note"].hidden, true);
  assert.equal(page["share-text-failed-note"].textContent, "");
  // Approved: its own line shows instead.
  page = failedHome("#share-text-failed", { approved: true });
  assert.equal(page["share-text-failed-note"].hidden, false);
  assert.equal(page["share-text-failed-note"].textContent, claim.wording);
  assert.equal(page["share-failed-note"].hidden, true);
  // A picture still gets the picture line, approved or not.
  page = failedHome("#share-failed", { approved: true });
  assert.equal(page["share-failed-note"].hidden, false);
  assert.equal(page["share-text-failed-note"].hidden, true);
  // Checker off: nothing of it renders, even if the flag were on.
  page = failedHome("#share-text-failed", { approved: true, live: false });
  assert.equal(page["share-text-failed-note"], undefined);
});

test("Q03: the apps send #share-text-failed only for text, and only while shares are open", () => {
  const swift = readFileSync(new URL("../ios/App/App/KeepWiseBridge.swift", import.meta.url), "utf8");
  const hold = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/ShareHold.java", import.meta.url), "utf8");
  const main = readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/MainActivity.java", import.meta.url), "utf8");
  assert.match(swift, /static func failureNote\(text: Bool, sharesOpen: Bool\) -> String \{\s*text && sharesOpen \? "share-text-failed" : "share-failed"\s*\}/);
  assert.match(swift, /private func shareFailed\(_ webView: WKWebView\) \{\s*loadHomeNote\(webView, CheckerPage\.failureNote\(text: shareIsText, sharesOpen: sharesOpen\)\)/);
  assert.match(hold, /static String failureNote\(boolean text, boolean sharesOpen\) \{\s*return text && sharesOpen \? "share-text-failed" : "share-failed";/);
  assert.match(main, /boolean sharesOpen = Boolean\.parseBoolean\(getString\(R\.string\.keepwise_checker_live\)\) && ShareHold\.APPROVED;\s*showHomeNote\(ShareHold\.failureNote\(shareIsText, sharesOpen\)\);/);
  // Which kind: set when a share is held (or words typed), never left over from a picture.
  assert.match(swift, /heldShare = \(payload, request\)\s*shareIsText = payload\.isText/);
  assert.match(main, /held = share;\s*shareIsText = share\.kind == ShareHold\.Kind\.TEXT;/);
  // A picture that can't be read keeps the picture line directly.
  assert.ok((swift.match(/loadHomeNote\(webView, "share-failed"\)/g) || []).length >= 2);
  assert.ok((main.match(/showHomeNote\("share-failed"\)/g) || []).length >= 4);
  // The switches stay off.
  assert.match(swift, /static let approved = false/);
  assert.match(hold, /static final boolean APPROVED = false;/);
});

test("roll-112 Q02 J01-8: with the checker off the home never shows the 'opens soon' note", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../www/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /"#checker-soon": "checker-soon-note",/);
  assert.match(app, /if \(window\.KW_CHECKER_LIVE === true\) notes\["#checker-soon"\] = "checker-soon-note";/);
  assert.match(app, /if \(hash === "#checker-soon" && !notes\[hash\]\) \{ history\.replaceState/);
});
