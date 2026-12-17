import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

function webView(pathname, commitment) {
  const location = { pathname };
  const listeners = {};
  let changes;
  const attrs = new Set(commitment ? ["data-kw-commitment"] : []);
  const paragraph = {
    nodeType: 1, hasAttribute: key => attrs.has(key),
    toggleAttribute(key, on) { if (on) attrs.add(key); else attrs.delete(key); },
    style: { setProperty() { attrs.add("inline"); } },
  };
  const text = { nodeType: 3, nodeValue: "£99 a year", parentElement: paragraph };
  paragraph.childNodes = [text];
  const document = {
    body: paragraph, readyState: "complete",
    createTreeWalker() {
      const nodes = [text];
      return { nextNode: () => nodes.pop() };
    },
  };
  const window = {
    history: {
      pushState(_, _title, path) { location.pathname = path; },
      replaceState(_, _title, path) { location.pathname = path; },
    },
    addEventListener(name, fn) { listeners[name] = fn; },
  };
  vm.runInNewContext(read("../www/store-guard.js"), {
    window, location, document,
    MutationObserver: class {
      constructor(callback) { changes = callback; }
      observe() {}
    },
  });
  return {
    hidden: () => attrs.has("inline") || attrs.has("data-kw-store-price"),
    navigate(path, marked, value) {
      location.pathname = path;
      paragraph.toggleAttribute("data-kw-commitment", marked);
      text.nodeValue = value;
      changes([{ type: "characterData", target: text, addedNodes: [] }]);
    },
    push(path) { window.history.pushState({}, "", path); },
    replace(path) { window.history.replaceState({}, "", path); },
    back(path) { location.pathname = path; listeners.popstate(); },
  };
}

test("Account to Terms and back rechecks reused text and never exempts an account offer", () => {
  const view = webView("/account", true);
  assert.equal(view.hidden(), false);
  view.navigate("/terms", false, "£11 a month");
  assert.equal(view.hidden(), true);
  view.navigate("/account", true, "£99 a year");
  assert.equal(view.hidden(), false);
  view.navigate("/account", false, "£199 a year");
  assert.equal(view.hidden(), true);
  view.navigate("/guides", false, "lost £200");
  assert.equal(view.hidden(), false);
});

test("history-only transitions re-evaluate retained nodes", () => {
  const view = webView("/account", true);
  view.push("/terms");
  assert.equal(view.hidden(), true);
  view.replace("/account");
  assert.equal(view.hidden(), false);
});

test("Terms to Account, history and receipt reload preserve only existing commitments", () => {
  const view = webView("/terms", false);
  assert.equal(view.hidden(), true);
  view.navigate("/account", true, "£11 a month");
  assert.equal(view.hidden(), false);
  view.back("/terms");
  assert.equal(view.hidden(), true);
  view.back("/account");
  assert.equal(view.hidden(), false);
  assert.equal(webView("/account/receipt", true).hidden(), false);
  assert.equal(webView("/account", false).hidden(), true);
});

test("the guard covers gift links and the reviewer note describes the exception", async () => {
  const { CSS } = (await import("../www/store-guard.js")).default;
  assert.match(CSS, /\[data-kw-store-price\]/);
  assert.ok(CSS.includes('a[href^="/gift"]'));
  const note = read("../../docs/mobile/RELEASE.md");
  assert.match(note, /no sales offers/i);
  assert.doesNotMatch(note, /shows no prices/);
});
