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
  assert.match(info, /cancel your renewal.*refund/i);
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
  const { PAYMENT_RETENTION } = await import("../../lib/payment-retention.ts");
  assert.ok(read("account-deletion.html").includes(PAYMENT_RETENTION));
  const { DELETION_COPIES } = await import("../../lib/deletion-copies.ts");
  assert.ok(read("account-deletion.html").includes(DELETION_COPIES));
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
  assert.match(java, /public void openEmergency\(PluginCall call\) \{[\s\S]*?\(\(MainActivity\) getActivity\(\)\)\.openEmergencyScreen\(\);/);
  assert.match(readFileSync(new URL("../android/app/src/main/java/uk/keepwise/app/EmergencyActivity.java", import.meta.url), "utf8"), /"\/assets\/public\/emergency\.html"/);
  assert.match(swift, /func setPlanSaved[\s\S]*?call\.getBool\("saved"\) == true/);
  assert.match(java, /public void setPlanSaved[\s\S]*?Boolean\.TRUE\.equals\(call\.getBoolean\("saved"\)\)/);
  for (const source of [swift, java]) {
    const body = source.slice(source.indexOf("openEmergency"), source.indexOf("shouldOverrideLoad"));
    assert.doesNotMatch(body, /getString\(|call\.getString|getUrl/);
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
