// "Continue where you left off" for the family course on the app home (A6).
// The website keeps course progress in its own storage, which this bundled page can't read. When the website's Home
// tab opens this page, it gives the app only the number of the session to resume, and the app keeps that one number
// natively (StoreRules.courseResume). Forgetting progress on the website clears it at once (StoreRules.forgetCourse).
// Loaded before app.js, so the card's website link is handled like every other one (no link while offline).
(function (root) {
  "use strict";

  // Session pages, in order (lib/course/sessions.ts; mobile/tests/course-resume.test.mjs keeps them in step).
  var SESSIONS = [
    "the-voice-and-the-ask", "ai-writes-it-doesnt-know", "a-source-can-exist", "what-never-goes-in", "ai-and-schoolwork",
    "real-changed-or-cant-tell-yet", "who-posted-it-first", "the-code-on-your-phone", "when-you-cant-tell", "our-family-plan",
  ];
  var PRODUCTION = "https://keepwise.uk";
  // The card's wording is pending Ben's approval (CLM-9611, CLM-9612). Until then it shows only in test builds that
  // point at the preview site. Set to true only once both claims are approved (the mobile test checks this).
  var APPROVED = false;

  /** Whether the card may show at all in this build. */
  function allowed(site) {
    return APPROVED || (typeof site === "string" && site !== PRODUCTION);
  }

  /** The card for a saved number, or null when there is nothing to resume. */
  function resumeCard(saved) {
    if (typeof saved !== "number" || !(saved >= 1 && saved <= SESSIONS.length) || saved % 1 !== 0) return null;
    return { path: "/course/" + SESSIONS[saved - 1], label: "Session N of 10".replace("N", String(saved)) };
  }

  var api = { allowed: allowed, resumeCard: resumeCard, SESSIONS: SESSIONS, APPROVED: APPROVED };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }

  var template = root.document.getElementById("course-template");
  var rules = root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.StoreRules;
  if (!template || !rules || typeof rules.courseResume !== "function" || !allowed(root.KW_SITE)) return;
  // Put the card in place now, with no destination, so it stays hidden until the app answers.
  var content = template.content.cloneNode(true);
  var link = content.querySelector("[data-site]");
  var small = content.querySelector("small");
  link.setAttribute("data-site", "");
  template.replaceWith(content);
  Promise.resolve(rules.courseResume()).then(function (result) {
    var card = resumeCard(result && result.course);
    if (!card) return;
    small.textContent = card.label;
    link.setAttribute("data-site", card.path);
    var url = root.navigator.onLine === true && root.KWLogic.siteUrl(root.KW_SITE, card.path);
    if (url) link.setAttribute("href", url);
  }).catch(function () { /* No card if the app can't say. */ });
})(this);
