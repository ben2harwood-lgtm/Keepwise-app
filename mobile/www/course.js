// "Continue where you left off" for the family course on the app home (A6).
// The website keeps course progress in its own storage, which this bundled page can't read. When the website's Home
// tab opens this page, the app adds only the number of the session to resume (#course=3, or #course=0 for none).
// This page keeps that one number on the phone and shows the card from it. Loaded before app.js, so the card's
// website link is handled like every other one (no link while offline).
(function (root) {
  "use strict";

  // Session pages, in order (lib/course/sessions.ts; mobile/tests/course-resume.test.mjs keeps them in step).
  var SESSIONS = [
    "the-voice-and-the-ask", "ai-writes-it-doesnt-know", "a-source-can-exist", "what-never-goes-in", "ai-and-schoolwork",
    "real-changed-or-cant-tell-yet", "who-posted-it-first", "the-code-on-your-phone", "when-you-cant-tell", "our-family-plan",
  ];
  var KEY = "kw.course";
  var PRODUCTION = "https://keepwise.uk";
  // The card's wording is pending Ben's approval (CLM-9611, CLM-9612). Until then it shows only in test builds that
  // point at the preview site. Set to true only once both claims are approved (the mobile test checks this).
  var APPROVED = false;

  /** The session number a #course= fragment carries: 0 to 10, or null for anything else. */
  function fromHash(hash) {
    var match = /^#course=(\d{1,2})$/.exec(String(hash || ""));
    var number = match ? Number(match[1]) : NaN;
    return number >= 0 && number <= SESSIONS.length ? number : null;
  }

  /** The card for a saved number, or null when there is nothing to resume or it may not show yet. */
  function resumeCard(saved, site) {
    var number = Number(saved);
    if (!(APPROVED || (typeof site === "string" && site !== PRODUCTION))) return null;
    if (!/^\d{1,2}$/.test(String(saved)) || number < 1 || number > SESSIONS.length) return null;
    return { path: "/course/" + SESSIONS[number - 1], label: "Session N of 10".replace("N", String(number)) };
  }

  var api = { fromHash: fromHash, resumeCard: resumeCard, SESSIONS: SESSIONS, APPROVED: APPROVED };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }

  var template = root.document.getElementById("course-template");
  if (!template) return;
  var number = fromHash(root.location.hash);
  try {
    if (number === 0) root.localStorage.removeItem(KEY);
    else if (number !== null) root.localStorage.setItem(KEY, String(number));
  } catch (error) { /* The card simply doesn't show if the phone refuses storage. */ }
  if (number !== null) root.history.replaceState(null, "", root.location.pathname);
  var saved = null;
  try { saved = root.localStorage.getItem(KEY); } catch (error) { saved = null; }
  var card = resumeCard(saved, root.KW_SITE);
  if (!card) return;
  var content = template.content.cloneNode(true);
  content.querySelector("[data-site]").setAttribute("data-site", card.path);
  content.querySelector("small").textContent = card.label;
  template.replaceWith(content);
})(this);
