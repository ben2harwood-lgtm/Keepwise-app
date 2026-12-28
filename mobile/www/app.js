// Bundled screens share the same site links and offline handling.
(function () {
  "use strict";
  var site = window.KW_SITE || "https://keepwise.uk";
  var logic = window.KWLogic;

  function online() { return navigator.onLine === true; }

  var accounts = window.KW_ACCOUNTS === true;
  // A4: the site keeps the household plan for offline use, so its link may stay live with no connection.
  // Only once the website has told the app it holds a saved plan (StoreRules.planSaved); unknown means no.
  var planOffline = accounts && window.KW_PLAN_OFFLINE === true;
  var planSaved = false;
  function offlineOk(a) { return planOffline && planSaved && a.hasAttribute("data-offline-plan"); }
  document.querySelectorAll("[data-account]").forEach(function (item) { item.hidden = !accounts; });
  var siteLinks = document.querySelectorAll("[data-site]");
  function updateConnection() {
    var connected = online();
    document.getElementById("offline-note").hidden = connected;
    siteLinks.forEach(function (a) {
      var url = (connected || offlineOk(a)) && logic.siteUrl(site, a.getAttribute("data-site"));
      if (url) a.setAttribute("href", url);
      else a.removeAttribute("href");
    });
  }

  function go(url) {
    if (!url) return;
    if (!online()) { updateConnection(); return; }
    window.location.href = url;
  }

  siteLinks.forEach(function (a) {
    a.addEventListener("click", function (event) {
      if (!online() && !offlineOk(a)) { event.preventDefault(); updateConnection(); window.scrollTo(0, 0); }
    });
  });

  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);
  // On return the saved plan is asked about again (sign-out elsewhere may have removed it).
  window.addEventListener("pageshow", function () { updateConnection(); askPlanSaved(); });
  updateConnection();
  var rules = planOffline && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StoreRules;
  function askPlanSaved() {
    if (!rules || typeof rules.planSaved !== "function") return;
    Promise.resolve().then(function () { return rules.planSaved(); }).then(function (result) {
      planSaved = !!result && result.saved === true;
      updateConnection();
    }, function () { planSaved = false; updateConnection(); });
  }
  askPlanSaved();
  if (!document.getElementById("checker-soon-note")) return; // Everything below is home-only.

  // Keep the form out of the OFF document, even before scripts run.
  var template = document.getElementById("checker-template");
  if (window.KW_CHECKER_LIVE === true && template) template.replaceWith(template.content);

  // The app lands here with #offline-share when something was shared while offline.
  // ...with #share-failed when a shared picture couldn't be read, and #checker-soon before the checker is live.
  // The app can land here again while this page is open (only the #fragment changes), so listen for that too.
  var notes = { "#offline-share": "offline-share-note", "#share-failed": "share-failed-note", "#checker-soon": "checker-soon-note" };
  function showShareNote() {
    var hash = window.location.hash;
    if (!Object.prototype.hasOwnProperty.call(notes, hash)) return;
    Object.keys(notes).forEach(function (key) {
      var note = document.getElementById(notes[key]);
      if (note) note.hidden = key !== hash;
    });
    history.replaceState(null, "", window.location.pathname);
  }
  window.addEventListener("hashchange", showShareNote);
  showShareNote();

  if (!document.getElementById("check-form")) return;
  var checkerLive = window.KW_CHECKER_LIVE === true;
  if (!checkerLive) {
    document.getElementById("check-form").hidden = true;
    document.getElementById("check-intro").hidden = true;
    document.getElementById("check-card").hidden = true;
  } else {
    document.getElementById("check-card").hidden = false;
    document.getElementById("check-form").hidden = false;
    document.getElementById("check-intro").hidden = false;
  }

  document.getElementById("check-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!checkerLive) {
      document.getElementById("check-text").value = "";
      window.location.hash = "#checker-soon";
      return;
    }
    go(logic.checkUrl(site, document.getElementById("check-text").value));
  });
})();

// Serialise native changes, including refresh on home load and return from Settings.
(function () {
  "use strict";
  const notes = window.Capacitor?.Plugins?.LocalNotifications;
  const status = document.getElementById("remind-status");
  const radios = document.querySelectorAll('input[name="remind"]');
  const key = "kw.reminder";
  const ids = window.KWLogic.reminderIds();
  const retry = "Could not update reminders. Please try again.";
  const unknown = "Could not confirm reminders. They may still arrive. Please try again.";
  const denied = "Notifications are off for KeepWise. Turn them on in Settings to get the reminder.";

  function refreshHome(value) {
    const greeting = document.getElementById("greeting");
    if (!greeting) return;
    const now = new Date();
    const hour = now.getHours();
    document.getElementById("today").textContent = now.toLocaleDateString("en-GB", {
      weekday: "long", day: "numeric", month: "long",
    });
    greeting.textContent = hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";

    const progress = window.KWLogic.reminderProgress(value, now);
    document.getElementById("ring-count").textContent = progress ? String(progress.days) : "";
    document.getElementById("ring-unit").textContent = progress ? (progress.days === 1 ? "day" : "days") : "";
    if (progress) {
      const offset = 100 * progress.days / progress.interval;
      document.getElementById("ring-arc").setAttribute("stroke-dashoffset", offset);
    }
  }

  // A5: the Home Screen check-in widget counts to the same reminder as the ring above. Only the choice goes to it
  // ("off", "monthly" or "quarterly"), and only where the app has widgets; anywhere else this does nothing.
  // J09-8: with a reminder goes when the last one just scheduled is due, so the widget stops counting when the
  // schedule runs out. A failed hand-over is tried again, twice, a second apart, unless a newer one has started.
  let widgetTurn = 0;
  function tellWidgets(value) {
    const widgets = window.Capacitor?.Plugins?.Widgets;
    if (typeof widgets?.update !== "function") return;
    const last = value === "off" ? undefined : window.KWLogic.reminderDates(value, new Date()).at(-1);
    const data = last ? { checkIn: value, until: last.getTime() } : { checkIn: "off" };
    const turn = ++widgetTurn;
    const send = tries => Promise.resolve().then(() => widgets.update(data)).catch(() => {
      if (tries > 1 && turn === widgetTurn) window.setTimeout?.(() => { if (turn === widgetTurn) send(tries - 1); }, 1000);
    });
    send(3);
  }

  function show(value, message, scheduled = false) {
    refreshHome(scheduled ? value : null);
    tellWidgets(scheduled && (value === "monthly" || value === "quarterly") ? value : "off");
    radios.forEach(r => { r.checked = r.value === value; });
    if (status) status.textContent = message; // pages without the reminder card (deletion, help) have no status line
  }

  if (!notes) {
    show(null, "Reminders work in the KeepWise app.");
    radios.forEach(r => { r.disabled = true; });
    return;
  }

  // J01-4: only reminders still to come. getPending() can also return reminders that have already fired (Android
  // keeps their records), which can never be cancelled away; those are left alone in the notification shade.
  async function scheduled() {
    const { notifications } = await notes.getAll({ state: "SCHEDULED" });
    return notifications.map(n => Number(n.id)).filter(id => ids.includes(id));
  }

  function matches(value, existing) {
    const count = window.KWLogic.reminderDates(value, new Date()).length;
    return count === existing.length && ids.slice(0, count).every(id => existing.includes(id));
  }

  function describe(value) {
    if (value === "monthly") return "12 monthly reminders scheduled. Timing can vary.";
    if (value === "quarterly") return "8 quarterly reminders scheduled. Timing can vary.";
    return "Off.";
  }

  async function update(request, resume) {
    const saved = localStorage.getItem(key);
    const previous = saved === "monthly" || saved === "quarterly" ? saved : "off";
    let value = request || previous;
    let message;
    try {
      if (value !== "off") {
        const permission = request ? await notes.requestPermissions() : await notes.checkPermissions();
        if (permission.display !== "granted") {
          value = "off";
          message = denied;
        }
      }
      // J01-4: the family's choice is kept from here on, whatever happens below, so a failed or interrupted change
      // is tried again when the app next opens or comes back.
      localStorage.setItem(key, value);
      const existing = await scheduled();
      // Resume can also follow a permission dialog. Leave a complete batch undisturbed.
      if (resume && value !== "off" && matches(value, existing)) return [value, describe(value), true];
      const wanted = window.KWLogic.reminderDates(value, new Date()).map((at, i) => ({
        id: ids[i],
        title: "Family check-in",
        body: "Ten minutes together: anything new on phones, apps or messages this month?",
        // J01-7: never ask for exact alarms (the manifest removes that permission); timing can vary.
        schedule: { at, allowWhileIdle: true },
        isExactNotification: false,
      }));
      // J01-4: the new dates replace the old ones under the same ids. Only reminders the new choice doesn't use
      // are cancelled, after the new ones are scheduled, so a failure never leaves the family with none.
      if (wanted.length) await notes.schedule({ notifications: wanted });
      const extra = existing.filter(id => !wanted.some(n => n.id === id));
      if (extra.length) await notes.cancel({ notifications: extra.map(id => ({ id })) });
      if (!matches(value, await scheduled())) throw new Error("Schedule incomplete");
      return [value, message || describe(value), value !== "off"];
    } catch {
      // A rejection can happen after a partial native write. Only show a verified state.
      const remaining = await scheduled();
      if (!remaining.length) return ["off", retry];
      if (matches(previous, remaining)) return [previous, retry];
      return [null, unknown];
    }
  }

  let queue = Promise.resolve();
  let latest = 0;
  let busy = false;
  function enqueue(request, resume = false) {
    const turn = ++latest;
    busy = true;
    refreshHome(null);
    if (status) status.textContent = "Updating reminders…";
    queue = queue.then(async () => {
      if (turn !== latest) return;
      const result = await update(request, resume).catch(() => [null, unknown]);
      if (turn === latest) { busy = false; show(...result); }
    });
  }

  radios.forEach(r => r.addEventListener("change", () => { if (r.checked) enqueue(r.value); }));
  function resume() {
    if (!busy) enqueue(null, true);
  }
  function watchVisibility() {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") resume();
    });
  }
  async function watchResume() {
    const app = window.Capacitor.Plugins.App;
    if (!app) return watchVisibility();
    await app.addListener("appStateChange", ({ isActive }) => { if (isActive) resume(); });
  }
  watchResume().catch(watchVisibility);
  enqueue();
})();
