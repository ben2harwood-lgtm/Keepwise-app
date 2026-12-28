(() => {
  "use strict";
  const button = document.getElementById("unlock");
  const locked = document.getElementById("locked");
  const callback = document.getElementById("callback");
  const status = document.getElementById("lock-status");
  const link = document.getElementById("make-card");
  const subject = document.getElementById("subject");
  const heading = document.getElementById("heading");
  const plainSubject = subject.textContent;
  const plainLabel = heading.getAttribute?.("aria-label");
  let card = false;
  let revision = 0;
  // Worked out again on every #fragment change: a code word widget tap while this page is already open only changes
  // the fragment, and the card must still show after a successful unlock.
  function mode() {
    card = location.hash === "#card";
    subject.textContent = card ? "Your code word card" : plainSubject;
    heading.setAttribute("aria-label", card ? "Your code word card is locked." : plainLabel);
  }
  mode();

  // Dry run 28 Dec: the mark shows how this device unlocks (Face ID, Touch ID or Optic ID; a fingerprint or face on
  // Android), or a plain lock when there's none set up. lock.html starts with the plain lock, which stays until the app
  // answers, so no device flashes a face it doesn't have.
  const glyphs = {
    face: "M4 8V6q0-2 2-2h2m8 0h2q2 0 2 2v2m0 8v2q0 2-2 2h-2m-8 0H6q-2 0-2-2v-2M9 10v1m6-1v1m-3-1v3h-1m-1.5 3q2.5 2 5 0",
    touch: "M7 5.5A8 8 0 0 1 19.5 11m-15 0A8 8 0 0 1 5.5 8M8 20q2-3 2-8a2 2 0 0 1 4 0v1m-6.5 4q.5-2 .5-5a4 4 0 0 1 8 0q0 4-1.5 8M12 12q0 6-3 9m9-4q.5-2 .5-5",
    optic: "M2 12q4-7 10-7t10 7q-4 7-10 7T2 12m10-3a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
    lock: "M8 11V7a4 4 0 0 1 8 0v4m-8 0h8q3 0 3 3v4q0 3-3 3H8q-3 0-3-3v-4q0-3 3-3",
  };
  glyphs.fingerprint = glyphs.touch;
  Promise.resolve().then(() => window.Capacitor.Plugins.StoreRules.lockGlyph()).then(result => {
    const kind = Object.prototype.hasOwnProperty.call(glyphs, result?.glyph) ? result.glyph : "lock";
    document.getElementById("lock-glyph").setAttribute("d", glyphs[kind]);
  }, () => { /* keep the plain lock */ });

  function reset() {
    revision++;
    callback.hidden = true;
    locked.hidden = button.hidden = button.disabled = false;
    status.textContent = "Use your device to unlock.";
  }
  function connection() {
    link.hidden = navigator.onLine !== true;
    if (!link.hidden) link.href = window.KW_SITE + "/code-word";
  }

  button.addEventListener("click", async () => {
    const turn = ++revision;
    button.disabled = true;
    let result;
    try { result = await window.Capacitor.Plugins.StoreRules.unlock(); } catch { /* remain locked */ }
    if (turn !== revision) return;
    if (result?.success !== true) {
      status.textContent = "Still locked. Try again.";
      button.disabled = false;
    } else if (card && location.hash === "#card") {
      connection();
      locked.hidden = button.hidden = true;
      callback.hidden = false;
      callback.focus();
    }
  });
  window.addEventListener("online", connection);
  window.addEventListener("offline", connection);
  window.addEventListener("pagehide", reset);
  window.addEventListener("hashchange", () => { mode(); reset(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !callback.hidden) reset();
  });
  reset();
})();
