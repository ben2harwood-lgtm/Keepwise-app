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
  var PRICE = /£\s*\d[\d,]*(?:\.\d{2})?\s*(?:(?:\/|a|per|each|for\s+a)\s*(?:year|yr|month|mo)|yearly|monthly|(?:,\s*)?one\s+payment)\b/i;
  var INLINE = /^(A|B|EM|I|MARK|SMALL|SPAN|STRONG|SUB|SUP|U)$/;
  // Q03 J01-7: a price is hidden only inside something commercial: an element marked [data-kw-commercial], a buy
  // marker, or one of the site's known pricing components (offers, price cards, the plan's member box, checkout key
  // information). Scam explanations ("a fake £9.99 a month subscription"), checker results and safety guidance are
  // never commercial, so they always stay visible. Apple's purchase screen ([data-kw-apple-paywall]) is commercial too:
  // its prices show only under the one exemption below (applePaywall), and are hidden everywhere else.
  var COMMERCIAL = "[data-kw-commercial],[data-kw-buy],[data-buy],[data-offer],.price-card,[data-member-box],[data-key-info]," +
    "[data-kw-apple-paywall]";
  // The attributes COMMERCIAL names, watched so a part that becomes commercial is checked again with all inside it.
  var MARKERS = ["data-kw-commercial", "data-kw-buy", "data-buy", "data-offer", "data-member-box", "data-key-info",
    "data-kw-apple-paywall"];
  var CARD = /(^|\s)price-card(\s|$)/;

  // Tests read the rules without a browser.
  if (typeof module === "object" && module.exports) { module.exports = { CSS: CSS, PRICE: PRICE, COMMERCIAL: COMMERCIAL }; return; }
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

  // Join fragments such as <strong>£99</strong> a year. A complete quote inside a
  // child is handled there, so it cannot hide the surrounding terms or guidance.
  function hasPrice(element) {
    var line = "";
    for (var i = 0; i < element.childNodes.length; i++) {
      var child = element.childNodes[i];
      if (child.nodeType === 3) {
        if (PRICE.test(child.nodeValue)) return true;
        line += child.nodeValue;
      } else if (child.nodeType === 1) {
        var fragment = INLINE.test(child.tagName) ? child.textContent : null;
        line += fragment !== null && !PRICE.test(fragment) ? fragment : "|";
      }
    }
    return PRICE.test(line);
  }

  function commercial(element) {
    return typeof element.closest === "function" && element.closest(COMMERCIAL) !== null;
  }

  // A7-1: the one exemption. Apple's own in-app purchase screen shows StoreKit's price, only at exactly
  // /app/membership, only in the iPhone app, and only inside the screen's [data-kw-apple-paywall] root.
  // Links and forms to /pricing, /checkout, /api/billing and Stripe stay hidden there too (CSS above).
  // Also only in a build with KWAppleIAP on: the app registers the StoreKit plugin only then (KeepWiseBridge.swift),
  // and Capacitor lists each registered plugin in window.Capacitor.PluginHeaders, which is all the page can see of
  // the native setting. Read when a price is checked, not at start, so the header is always in place by then.
  function appleIAPOn() {
    var headers = (window.Capacitor && window.Capacitor.PluginHeaders) || [];
    return Array.prototype.some.call(headers, function (header) { return header && header.name === "AppleStore"; });
  }

  function applePaywall(element) {
    var agent = (window.navigator && window.navigator.userAgent) || "";
    return location.pathname === "/app/membership" && agent.indexOf("KeepWiseApp/") !== -1 &&
      agent.indexOf("(ios)") !== -1 && appleIAPOn() && typeof element.closest === "function" &&
      element.closest("[data-kw-apple-paywall]") !== null;
  }

  // Remove only our own marker, never a site's buy marker or inline styles.
  function checkPrice(element) {
    if (!element || element.nodeType !== 1) return;
    // Roll-122 store Q03 J01-2: the iPhone app may show what a member already pays on Account and the receipt; the
    // Android app shows no membership amount anywhere.
    var agent = (window.navigator && window.navigator.userAgent) || "";
    var commitment = agent.indexOf("(android)") === -1 && /^\/account(?:\/receipt)?\/?$/.test(location.pathname) &&
      element.hasAttribute("data-kw-commitment");
    // The same plan box can instead hold a member link or payment status.
    var upsell = element.hasAttribute("data-member-box") && /^\/plan\/?$/.test(location.pathname) &&
      Array.prototype.some.call(element.childNodes, function (child) {
        return child.nodeType === 1 && child.hasAttribute("data-kw-buy");
      });
    element.toggleAttribute("data-kw-store-price",
      !applePaywall(element) && (upsell || (!commitment && commercial(element) && hasPrice(element))));
  }

  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    checkPrice(node);
    var walker = document.createTreeWalker(node, 1 /* NodeFilter.SHOW_ELEMENT */);
    var element;
    while ((element = walker.nextNode())) checkPrice(element);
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
      var cardChanged = m.attributeName === "class" && CARD.test(m.oldValue || "") !==
        CARD.test((m.target.getAttribute && m.target.getAttribute("class")) || (typeof m.target.className === "string" ? m.target.className : ""));
      // Class changes are watched only for the price-card class: any other is skipped at once.
      if (m.attributeName === "class" && !cardChanged) continue;
      var element = m.type === "characterData" || m.attributeName === "data-kw-buy" ? m.target.parentElement : m.target;
      checkPrice(element);
      // Marking (or unmarking) something commercial changes what inside it may be hidden (roll-92 Q02 J01-4: every
      // marker in COMMERCIAL, and the price-card class only when it comes or goes).
      if (MARKERS.indexOf(m.attributeName) >= 0 || cardChanged) scan(m.target);
      while (element && INLINE.test(element.tagName)) {
        element = element.parentElement;
        checkPrice(element);
      }
      for (var j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true, attributeOldValue: true,
    attributeFilter: ["data-kw-commitment", "class"].concat(MARKERS) });
  refresh();
})();
