// The fallback home stays usable without a native bridge or device credential.
(() => {
  "use strict";
  const rules = window.Capacitor?.Plugins?.StoreRules;
  if (!rules?.lockStatus) return;
  const button = document.getElementById("lock-settings");
  const options = document.getElementById("lock-options");
  const choice = document.getElementById("lock-choice");
  const note = document.getElementById("lock-note");
  const card = document.getElementById("family-card");
  let changing = false;
  let revision = 0;

  async function refresh() {
    const turn = ++revision;
    let status;
    try { status = await rules.lockStatus(); } catch { /* bridge unavailable */ }
    if (turn !== revision) return;
    button.disabled = !status;
    if (!status) options.hidden = true;
    button.setAttribute("aria-label", status ? "Household lock settings" : "App lock unavailable");
    choice.disabled = changing || !status?.available;
    choice.checked = status?.enabled === true;
    note.textContent = status?.available ? "" : "Set up a passcode or screen lock on your device to use this feature.";
    card.hidden = !status?.available;
    document.getElementById("family-label").textContent = card.hidden ? "" : "Your family code word card";
  }

  button.addEventListener("click", () => {
    options.hidden = !options.hidden;
    button.setAttribute("aria-expanded", String(!options.hidden));
    if (!options.hidden) options.scrollIntoView({ block: "nearest" });
  });
  choice.addEventListener("change", async () => {
    choice.checked = !choice.checked;
    changing = choice.disabled = true;
    let changed = false;
    try { changed = (await rules.changeLock()).success; } catch { /* keep the native preference */ }
    changing = false;
    await refresh();
    if (!changed) note.textContent = "Lock setting unchanged.";
  });
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh();
})();
