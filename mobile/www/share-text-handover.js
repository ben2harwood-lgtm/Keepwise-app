// Q02 J01-8: hands shared text to the scam checker in memory, as share-handover.js does for a screenshot, so the
// text is never in the address (where page scripts, history and redirects could carry it). iOS fills in the five
// placeholders and runs this in the page. Only the checker page on the KeepWise site the app was built for gets the
// text, once (a one-use id), and only before the deadline the app set; a newer share cancels an older one still
// waiting (the same cancel script as pictures). If the checker never gets ready, the page says so.
(function (origin, deadline, detail) {
  if (window.__kwShareImageTimer) clearTimeout(window.__kwShareImageTimer);
  if (window.__kwShareImageCancel) window.__kwShareImageCancel();
  var oldNote = document.getElementById("kw-share-failed");
  if (oldNote && oldNote.parentNode) oldNote.parentNode.removeChild(oldNote);
  var lastWall, lastMono, wallLimit, monoLimit;
  function withinWindow() {
    var wall, mono;
    try {
      wall = Date.now();
      mono = performance.now();
    } catch (error) {
      return false;
    }
    if (!Number.isSafeInteger(deadline) || !Number.isSafeInteger(wall) || wall <= 0 ||
        !Number.isFinite(mono) || mono < 0 || mono > Number.MAX_SAFE_INTEGER - 10000) return false;
    if (lastWall === undefined) {
      // Freeze the remaining budget once, even if the wall clock stalls.
      wallLimit = Math.min(deadline, wall + 10000);
      monoLimit = mono + (wallLimit - wall);
    } else if (wall < lastWall || mono < lastMono) {
      return false;
    }
    lastWall = wall;
    lastMono = mono;
    return wall <= wallLimit && mono <= monoLimit;
  }
  // Q03 J01-7 (second reading): where this hand-over is, for the app, which asks while it waits (CheckerPage.stateProbe,
  // ShareImage.STATE_PROBE): waiting, delivered, gave-up (this page shows its own note), cancelled, or lost (the page
  // stopped being the checker), which the app reports once with its "couldn't check" note.
  window.__kwShareState = "waiting";
  function ours() {
    return location.origin === origin && location.pathname === "/library/check";
  }
  function fail() {
    detail = null;
    window.__kwShareState = "gave-up";
    if (!ours() || !document.body || document.getElementById("kw-share-failed")) return;
    var note = document.createElement("p");
    note.id = "kw-share-failed";
    note.setAttribute("role", "alert");
    note.textContent = "KeepWise couldn't check the message you shared, and it wasn't kept. Please share it again.";
    note.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;margin:0;padding:14px 16px;" +
      "border-radius:12px;background:#0f3b2e;color:#fff;font:16px/1.4 system-ui,sans-serif;";
    document.body.appendChild(note);
  }
  function go() {
    window.__kwShareImageTimer = 0;
    if (!detail) return;
    if (!ours()) { detail = null; window.__kwShareState = "lost"; return; }
    if (!withinWindow()) { fail(); return; }
    if (window.__kwShareImageReady === true) {
      var d = detail;
      detail = null;
      window.__kwShareState = "delivered";
      window.dispatchEvent(new CustomEvent("kw:share-text", { detail: d }));
      return;
    }
    window.__kwShareImageTimer = setTimeout(go, 500);
  }
  window.__kwShareImageCancel = function () { detail = null; window.__kwShareState = "cancelled"; };
  // Q03 J01-7 (second reading): the app reads this script's result. Run on any page but the checker on the app's own
  // site, nothing is handed over and the result is "failed", so the app shows its "couldn't check" note.
  if (!ours()) { detail = null; window.__kwShareState = "reported"; return "failed"; }
  go();
  return "started";
})("__KW_ORIGIN__", __KW_DEADLINE__, { text: "__KW_TEXT__", cut: __KW_CUT__, id: "__KW_ID__" });
