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
