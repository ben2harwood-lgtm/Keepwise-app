import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

function element(tagName, ...children) {
  const attrs = new Set();
  const node = {
    nodeType: 1, tagName, hasAttribute: key => attrs.has(key),
    toggleAttribute(key, on) { if (on) attrs.add(key); else attrs.delete(key); },
    style: { setProperty() { attrs.add("inline"); } },
    get textContent() { return this.childNodes.map(c => c.textContent ?? c.nodeValue).join(""); },
  };
  node.childNodes = children.map(child => {
    const item = typeof child === "string" ? { nodeType: 3, nodeValue: child } : child;
    item.parentElement = node;
    return item;
  });
  return node;
}

function webView(pathname, commitment, paragraph = element("P", "£99 a year")) {
  const location = { pathname };
  const listeners = {};
  let changes;
  paragraph.toggleAttribute("data-kw-commitment", commitment);
  const text = paragraph.childNodes[0];
  const document = {
    body: paragraph, readyState: "complete",
    createTreeWalker(root, show) {
      const walk = node => [node, ...(node.childNodes ?? []).flatMap(walk)];
      const nodes = root.childNodes.flatMap(walk).filter(node => show & (1 << (node.nodeType - 1)));
      return { nextNode: () => nodes.shift() };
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
    hidden: () => paragraph.hasAttribute("inline") || paragraph.hasAttribute("data-kw-store-price"),
    edit(target, value) {
      target.nodeValue = value;
      changes([{ type: "characterData", target, addedNodes: [] }]);
    },
    attribute(target, name, on) {
      target.toggleAttribute(name, on);
      changes([{ type: "attributes", target, attributeName: name, addedNodes: [] }]);
    },
    replaceLastChild(target, child) {
      target.childNodes.pop().parentElement = null;
      target.childNodes.push(child);
      child.parentElement = target;
      changes([{ type: "childList", target, addedNodes: [child] }]);
    },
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
  assert.ok(CSS.includes('a[href*="keepwise.uk/gift"]'));
  const note = read("../../docs/mobile/RELEASE.md");
  assert.match(note, /no sales offers/i);
  assert.doesNotMatch(note, /shows no prices/);
});

test("checkout and interval wording is hidden without hiding ordinary amounts", () => {
  for (const price of ["£99 for a year", "£11 for a month", "£199 yearly", "£11 monthly", "£99, one payment"]) {
    assert.equal(webView("/terms", false, element("P", price)).hidden(), true, price);
  }
  for (const text of ["lost £99 last year", "£11 for a gift", "£99 a yearbook"]) {
    assert.equal(webView("/guides", false, element("P", text)).hidden(), false, text);
  }
});

test("split prices recheck on edits and history, even with no direct text in the paragraph", () => {
  const amount = element("STRONG", "£99");
  const line = element("P", amount, element("SPAN", " a year"));
  const view = webView("/account", true, line);
  assert.equal(view.hidden(), false);
  view.push("/terms");
  assert.equal(view.hidden(), true);
  view.back("/account");
  assert.equal(view.hidden(), false);
  view.attribute(line, "data-kw-commitment", false);
  assert.equal(view.hidden(), true);
  view.edit(amount.childNodes[0], "Once");
  assert.equal(view.hidden(), false);
  view.edit(amount.childNodes[0], "£11");
  assert.equal(view.hidden(), true);
  view.replaceLastChild(line, element("SPAN", " lost"));
  assert.equal(view.hidden(), false);
  view.replaceLastChild(line, element("SPAN", " for a month"));
  assert.equal(view.hidden(), true);
});

test("joins adjacent text and inline fragments without swallowing neighbouring guidance", () => {
  for (const line of [element("P", "£", "99", " a year"), element("P", element("STRONG", "£99"), " a year")]) {
    assert.equal(webView("/terms", false, line).hidden(), true);
  }
  const quote = element("SPAN", "£99 a year");
  const terms = element("P", quote, " We will tell you before renewal.");
  assert.equal(webView("/terms", false, terms).hidden(), false);
  assert.equal(quote.hasAttribute("data-kw-store-price"), true);
  const guide = element("DIV", element("P", "Lost £99"), element("P", "A year later"));
  assert.equal(webView("/guides", false, guide).hidden(), false);
});

test("only the plan box with a buy action disappears, including after hydration", () => {
  const action = element("DIV", "Buy");
  action.toggleAttribute("data-kw-buy", true);
  const box = element("SECTION", element("P", "Membership shows you how"), action);
  box.toggleAttribute("data-member-box", true);
  const view = webView("/plan", false, box);
  assert.equal(view.hidden(), true);
  view.attribute(action, "data-kw-buy", false);
  assert.equal(view.hidden(), false);
  view.attribute(action, "data-kw-buy", true);
  assert.equal(view.hidden(), true);
  view.push("/guides");
  assert.equal(view.hidden(), false);
  view.back("/plan");
  assert.equal(view.hidden(), true);
  for (const child of [element("A", "Open the set-up steps"), element("DIV", "Waiting for confirmation")]) {
    view.replaceLastChild(box, child);
    assert.equal(view.hidden(), false);
    view.replaceLastChild(box, action);
    assert.equal(view.hidden(), true);
  }
});
