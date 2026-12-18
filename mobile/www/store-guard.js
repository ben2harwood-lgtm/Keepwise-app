// KeepWise store apps: no sales offers and no way to buy inside the app (App Store rule 3.1.1; Apple
// doesn't yet let UK apps link to web payment). Injected by the iPhone and Android apps at document
// start on every KeepWise page. Belt and braces: the website also refuses the buying routes to the
// app (middleware.ts + lib/store-app.ts), and the apps block those URLs and Stripe natively.
(function () {
  "use strict";
  var CSS = [
    "[data-kw-buy]", "[data-buy]", "[data-kw-store-price]",
    'a[href^="/gift"]', 'a[href*="keepwise.uk/gift"]', 'a[href*="keepwise.uk/api/billing"]',
    'a[href^="/pricing"]', 'a[href^="/checkout"]', 'a[href^="/api/billing"]',
    'a[href*="keepwise.uk/pricing"]', 'a[href*="keepwise.uk/checkout"]',
    'a[href*="stripe.com"]', 'form[action*="/api/billing"]', 'form[action*="stripe.com"]'
  ].join(",") + "{display:none!important}";

  // Membership prices ("£79 a year", "£9.99/mo", "£99 per year"), not money in general:
  // guides talk about amounts lost to scams, and those must stay visible.
  var PRICE = /£\s?\d[\d,]*(\.\d{2})?\s*(\/|a|per|each)\s*(year|yr|month|mo)\b/i;

  // Tests read the rules without a browser.
  if (typeof module === "object" && module.exports) { module.exports = { CSS: CSS, PRICE: PRICE }; return; }
  if (window.__kwStoreGuard) return;
  window.__kwStoreGuard = true;

  function ensureStyle() {
    var root = document.documentElement;
    if (!root) return;
    if (!document.getElementById("kw-store-guard")) {
      var style = document.createElement("style");
      style.id = "kw-store-guard";
      style.textContent = CSS;
      (document.head || root).appendChild(style);
    }
    if (!root.classList.contains("kw-store-app")) root.classList.add("kw-store-app");
  }

  // A reused paragraph can change from an offer to a commitment or ordinary guide text.
  // Remove only our own marker, never a site's buy marker or inline styles.
  function checkPrice(element) {
    if (!element || element.nodeType !== 1) return;
    var commitment = /^\/account(?:\/receipt)?\/?$/.test(location.pathname) &&
      element.hasAttribute("data-kw-commitment");
    var price = Array.prototype.some.call(element.childNodes, function (child) {
      return child.nodeType === 3 && PRICE.test(child.nodeValue || "");
    });
    element.toggleAttribute("data-kw-store-price", price && !commitment);
  }

  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    var walker = document.createTreeWalker(node, 4 /* NodeFilter.SHOW_TEXT */);
    var text;
    while ((text = walker.nextNode())) checkPrice(text.parentElement);
  }

  function refresh() {
    ensureStyle();
    scan(document.body);
  }

  // Next can retain the DOM across a client navigation. History writes do not fire popstate.
  ["pushState", "replaceState"].forEach(function (method) {
    var original = window.history[method];
    window.history[method] = function () {
      var before = location.pathname;
      var result = original.apply(this, arguments);
      if (location.pathname !== before) refresh();
      return result;
    };
  });
  window.addEventListener("popstate", refresh);
  window.addEventListener("pageshow", refresh);

  new MutationObserver(function (mutations) {
    ensureStyle();
    for (var i = 0; i < mutations.length; i++) {
      var m = mutations[i];
      checkPrice(m.type === "characterData" ? m.target.parentElement : m.target);
      for (var j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true, attributeFilter: ["data-kw-commitment"] });
  refresh();
})();
