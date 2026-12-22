(() => {
  "use strict";
  const button = document.getElementById("unlock");
  const locked = document.getElementById("locked");
  const callback = document.getElementById("callback");
  const status = document.getElementById("lock-status");
  const link = document.getElementById("make-card");
  const card = location.hash === "#card";
  let revision = 0;
  if (card) {
    document.getElementById("subject").textContent = "Your code word card";
    document.getElementById("heading").setAttribute("aria-label", "Your code word card is locked.");
  }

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
  window.addEventListener("hashchange", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !callback.hidden) reset();
  });
  reset();
})();
