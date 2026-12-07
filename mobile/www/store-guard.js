// KeepWise store apps: no prices and no way to buy inside the app (App Store rule 3.1.1; Apple
// doesn't yet let UK apps link to web payment). Injected by the iPhone and Android apps at document
// start on every KeepWise page. Belt and braces: the website also refuses the buying routes to the
// app (middleware.ts + lib/store-app.ts), and the apps block those URLs and Stripe natively.
(function () {
  "use strict";
  var CSS = [
    "[data-kw-buy]", "[data-buy]",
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

  // Members' own account pages keep their renewal terms visible (price and date of the next payment).
  var keepPrices = /^\/account(\/|$)/.test(location.pathname);

  function hidePrices(node) {
    if (!node || keepPrices) return;
    if (node.nodeType === 3) {
      if (PRICE.test(node.nodeValue || "") && node.parentElement) node.parentElement.style.setProperty("display", "none", "important");
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 9) return;
    var walker = document.createTreeWalker(node, 4 /* NodeFilter.SHOW_TEXT */);
    var text;
    while ((text = walker.nextNode())) hidePrices(text);
  }

  ensureStyle();
  // Hydration can drop the style or the class: put them back, and check anything new for prices.
  new MutationObserver(function (mutations) {
    ensureStyle();
    for (var i = 0; i < mutations.length; i++) {
      var m = mutations[i];
      if (m.type === "characterData") hidePrices(m.target);
      for (var j = 0; j < m.addedNodes.length; j++) hidePrices(m.addedNodes[j]);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { hidePrices(document.body); });
  else hidePrices(document.body);

})();
