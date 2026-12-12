// Hands a shared screenshot to the scam checker in memory (contract with Team 5, docs/mobile/README.md).
// Each delivery carries a one-use id (new for every share), so the page offers a picture once and ignores re-sends.
// The app fills in the four placeholders, then runs this in the page. Only the checker page on the KeepWise site the
// app was built for gets the image, and only before the deadline the app set when the picture was shared; a newer
// share cancels an older one still waiting. Waiting is measured in real time, so a phone that was asleep or a web
// view that was paused never delivers an old picture late. If the checker never gets ready (or isn't there), the
// page says the picture wasn't checked instead of failing silently.
(function (origin, deadline, detail) {
  if (window.__kwShareImageTimer) clearTimeout(window.__kwShareImageTimer);
  if (window.__kwShareImageCancel) window.__kwShareImageCancel();
  // A new hand-over: an earlier "couldn't check" note no longer applies.
  var oldNote = document.getElementById("kw-share-failed");
  if (oldNote && oldNote.parentNode) oldNote.parentNode.removeChild(oldNote);
  var giveUpAt = Math.min(deadline, Date.now() + 10000);
  function ours() {
    return location.origin === origin && location.pathname === "/library/check";
  }
  function fail() {
    detail = null;
    if (!ours() || !document.body || document.getElementById("kw-share-failed")) return;
    var note = document.createElement("p");
    note.id = "kw-share-failed";
    note.setAttribute("role", "alert");
    note.textContent = "KeepWise couldn't check the picture you shared, and it wasn't kept. Please share it again.";
    note.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;margin:0;padding:14px 16px;" +
      "border-radius:12px;background:#0f3b2e;color:#fff;font:16px/1.4 system-ui,sans-serif;";
    document.body.appendChild(note);
  }
  function go() {
    window.__kwShareImageTimer = 0;
    if (!detail) return;
    if (!ours()) { detail = null; return; }
    if (Date.now() > giveUpAt) { fail(); return; }
    if (window.__kwShareImageReady === true) {
      var d = detail;
      detail = null;
      window.dispatchEvent(new CustomEvent("kw:share-image", { detail: d }));
      return;
    }
    window.__kwShareImageTimer = setTimeout(go, 500);
  }
  window.__kwShareImageCancel = function () { detail = null; };
  go();
})("__KW_ORIGIN__", __KW_DEADLINE__, { type: "image/jpeg", dataUrl: "data:image/jpeg;base64,__KW_JPEG__", id: "__KW_ID__" });
