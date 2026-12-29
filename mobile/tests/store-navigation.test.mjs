import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

function element(tagName, ...children) {
  const attrs = new Set();
  const node = {
    nodeType: 1, tagName, hasAttribute: key => attrs.has(key), className: "",
    // Enough of Element.closest for the guard's commercial selector: [attribute] and .class alternatives.
    closest(selector) {
      const parts = selector.split(",").map(part => part.trim());
      for (let at = this; at; at = at.parentElement) {
        if (parts.some(part => part.startsWith("[") ? at.hasAttribute?.(part.slice(1, -1).split("=")[0])
          : part.startsWith(".") && (at.className ?? "").split(" ").includes(part.slice(1)))) return at;
      }
      return null;
    },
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

// Q03 J01-7: prices are hidden only inside something commercial. The older journeys below model a page's price
// line, so by default the paragraph sits in a [data-kw-commercial] section; pass commercial = false for anything else.
function webView(pathname, commitment, paragraph = element("P", "£99 a year"), commercial = true, agent = "KeepWiseApp/1.0 (ios)") {
  const location = { pathname };
  const listeners = {};
  let changes;
  paragraph.toggleAttribute("data-kw-commitment", commitment);
  if (commercial) {
    const section = element("SECTION");
    section.toggleAttribute("data-kw-commercial", true);
    paragraph.parentElement = section;
  }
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
    navigator: { userAgent: agent },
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
    changes: list => changes(list),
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

test("Q03 J01-7: a scam warning quoting a fake subscription price is never hidden", () => {
  const warning = element("P", "Watch out for a fake £9.99 a month subscription renewal text.");
  assert.equal(webView("/guides", false, warning, false).hidden(), false);
  const split = element("P", "A fake ", element("STRONG", "£9.99"), " a month subscription");
  assert.equal(webView("/check", false, split, false).hidden(), false);
  // The same words inside a checker result or safety guidance block, with no commercial marker, stay visible.
  const result = element("DIV", element("P", "This looks like a scam: a fake £9.99 a month subscription."));
  assert.equal(webView("/check/result", false, result, false).hidden(), false);
  assert.equal(result.childNodes[0].hasAttribute("data-kw-store-price"), false);
});

test("Q03 J01-7: prices inside commercial elements and known pricing components are still hidden", () => {
  for (const marker of ["data-kw-commercial", "data-kw-buy", "data-buy", "data-offer", "data-member-box", "data-key-info"]) {
    const line = element("P", "£9.99 a month");
    const box = element("SECTION", line);
    box.toggleAttribute(marker, true);
    webView("/pricing", false, box, false);
    assert.equal(line.hasAttribute("data-kw-store-price"), true, marker);
  }
  const line = element("P", "£79 a year");
  const card = element("ARTICLE", line);
  card.className = "price-card featured";
  webView("/pricing", false, card, false);
  assert.equal(line.hasAttribute("data-kw-store-price"), true, ".price-card");
});

test("Q03 J01-7: marking something commercial after load rechecks what is inside it", () => {
  const line = element("P", "£9.99 a month");
  const box = element("SECTION", line);
  const view = webView("/pricing", false, box, false);
  assert.equal(line.hasAttribute("data-kw-store-price"), false);
  view.attribute(box, "data-kw-commercial", true);
  assert.equal(line.hasAttribute("data-kw-store-price"), true);
  view.attribute(box, "data-kw-commercial", false);
  assert.equal(line.hasAttribute("data-kw-store-price"), false);
});

test("roll-92 Q02 J01-4: every commercial marker, and the price-card class, rechecks what is inside it", () => {
  for (const marker of ["data-offer", "data-key-info", "data-kw-apple-paywall", "data-member-box", "data-buy"]) {
    const line = element("P", "£9.99 a month");
    const box = element("SECTION", line);
    const view = webView("/pricing", false, box, false);
    view.attribute(box, marker, true);
    assert.equal(line.hasAttribute("data-kw-store-price"), true, marker);
  }
  const line = element("P", "£9.99 a month");
  const box = element("SECTION", line);
  const view = webView("/pricing", false, box, false);
  box.className = "price-card";
  view.changes([{ type: "attributes", target: box, attributeName: "class", oldValue: "", addedNodes: [] }]);
  assert.equal(line.hasAttribute("data-kw-store-price"), true, "class");
});

test("Q03 J01-7: the commercial selector covers the site's markers", async () => {
  const { COMMERCIAL } = (await import("../www/store-guard.js")).default;
  for (const part of ["[data-kw-commercial]", "[data-kw-buy]", "[data-buy]", "[data-offer]", ".price-card", "[data-member-box]", "[data-key-info]"]) {
    assert.ok(COMMERCIAL.split(",").includes(part), part);
  }
});

test("roll-122 store Q03 J01-2: Android shows no membership amount, even a member's own on Account or the receipt", () => {
  for (const path of ["/account", "/account/receipt"]) {
    assert.equal(webView(path, true, element("P", "£99 a year"), true, "KeepWiseApp/1.0 (android)").hidden(), true, path);
    assert.equal(webView(path, true).hidden(), false, path);
  }
});
