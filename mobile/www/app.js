// Bundled screens share the same site links and offline handling.
(function () {
  "use strict";
  var site = window.KW_SITE || "https://keepwise.uk";
  var logic = window.KWLogic;

  function online() { return navigator.onLine === true; }

  // 11b: a hyphenated word ("check-in") is never split at its hyphen. Each is wrapped whole in a .nowrap span; the
  // words themselves are unchanged.
  function keepHyphenatedWhole(root) {
    if (!root || typeof document.createTreeWalker !== "function") return;
    var walker = document.createTreeWalker(root, 4);
    var nodes = [];
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      var parent = node.parentNode;
      if (/\w-\w/.test(node.nodeValue) && parent && !/^(SCRIPT|STYLE|TEXTAREA|TITLE)$/.test(parent.nodeName) &&
        !(parent.classList && parent.classList.contains("nowrap"))) nodes.push(node);
    }
    nodes.forEach(function (text) {
      var parts = text.nodeValue.split(/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)/);
      // One wrapper for the whole text, so a flex parent (a button) keeps the spaces around the word. role="text"
      // keeps it one piece for VoiceOver, which would otherwise stop on "check-in" and the full stop after it alone.
      var wrapper = document.createElement("span");
      wrapper.setAttribute("role", "text");
      parts.forEach(function (part, i) {
        if (i % 2) {
          var span = document.createElement("span");
          span.className = "nowrap";
          span.textContent = part;
          wrapper.appendChild(span);
        } else if (part) wrapper.appendChild(document.createTextNode(part));
      });
      text.parentNode.replaceChild(wrapper, text);
    });
  }
  keepHyphenatedWhole(document.body);

  var accounts = window.KW_ACCOUNTS === true;
  // A4: the site keeps the household plan for offline use, so its link may stay live with no connection.
  // Only once the website has told the app it holds a saved plan (StoreRules.planSaved); unknown means no.
  var planOffline = accounts && window.KW_PLAN_OFFLINE === true;
  var planSaved = false;
  function offlineOk(a) { return planOffline && planSaved && a.hasAttribute("data-offline-plan"); }
  document.querySelectorAll("[data-account]").forEach(function (item) { item.hidden = !accounts; });
  var siteLinks = document.querySelectorAll("[data-site]");
  // N6: the app opened Home because the site couldn't be reached (#site-unreachable). Once its own line (CLM-418-001)
  // is approved, that note shows and stays up even with a connection. Until then Home opens with no note: the offline
  // note says "You're offline", which is wrong on working wifi when only the site is down.
  var SITE_UNREACHABLE_APPROVED = false;
  var SITE_UNREACHABLE_NOTE = `KeepWise can't be reached right now. Check your connection, or try again later. If money or a child is at risk, use the routes under "Something happening now?".`;
  var unreachable = false;
  function updateConnection() {
    var connected = online();
    document.getElementById("offline-note").hidden = connected && !(unreachable && SITE_UNREACHABLE_APPROVED);
    siteLinks.forEach(function (a) {
      var url = (connected || offlineOk(a)) && logic.siteUrl(site, a.getAttribute("data-site"));
      if (url) a.setAttribute("href", url);
      else a.removeAttribute("href");
    });
  }

  siteLinks.forEach(function (a) {
    a.addEventListener("click", function (event) {
      if (!online() && !offlineOk(a)) { event.preventDefault(); updateConnection(); window.scrollTo(0, 0); }
    });
  });

  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);
  // On return the saved plan is asked about again (sign-out elsewhere may have removed it).
  var planRead = 0;
  window.addEventListener("pageshow", askPlanSaved);
  function askPlanSaved() {
    var turn = ++planRead;
    planSaved = false;
    updateConnection();
    if (!planOffline) return;
    Promise.resolve().then(function () {
      var rules = window.Capacitor?.Plugins?.StoreRules;
      return typeof rules?.planSaved === "function" ? rules.planSaved() : null;
    }).catch(function () { return null; }).then(function (result) {
      if (turn !== planRead) return;
      planSaved = !!result && result.saved === true;
      updateConnection();
    });
  }
  askPlanSaved();
  if (!document.getElementById("checker-soon-note")) return; // Everything below is home-only.

  // Keep the form out of the OFF document, even before scripts run.
  var template = document.getElementById("checker-template");
  if (window.KW_CHECKER_LIVE === true && template) template.replaceWith(template.content);

  // The app lands here with #offline-share when something was shared while offline.
  // ...with #share-failed when a shared picture couldn't be read, and #checker-soon before the checker is live.
  // The app can land here again while this page is open (only the #fragment changes), so listen for that too.
  // Q03: text (shared, or typed here) that wasn't checked lands with #share-text-failed. Its own line (CLM-418-007)
  // shows only once approved, and only with the checker live (its empty note sits in the checker template, and the
  // apps send #share-text-failed only while shares are open). Until then the existing line shows, as before.
  var SHARE_TEXT_FAILED_APPROVED = false;
  var SHARE_TEXT_FAILED_NOTE = "KeepWise couldn't check that message, and it wasn't kept. Please try again, or paste the words into the box above.";
  var textFailedNote = document.getElementById("share-text-failed-note");
  if (SHARE_TEXT_FAILED_APPROVED && textFailedNote) textFailedNote.textContent = SHARE_TEXT_FAILED_NOTE;
  // Dry run 28 Dec: a share lost because KeepWise closed before the checker had it lands with #share-lost on the next
  // start. Its line (CLM-9322) is pending: until approved nothing shows (the apps don't send it either).
  var SHARE_LOST_APPROVED = false;
  var SHARE_LOST_NOTE = "KeepWise closed before it could check what you shared, and it wasn't kept, so please share it again.";
  var lostNote = document.getElementById("share-lost-note");
  if (SHARE_LOST_APPROVED && lostNote) lostNote.textContent = SHARE_LOST_NOTE;
  var notes = {
    "#offline-share": "offline-share-note", "#share-failed": "share-failed-note",
    "#share-text-failed": SHARE_TEXT_FAILED_APPROVED ? "share-text-failed-note" : "share-failed-note"
  };
  // roll-112 Q02 J01-8: a release with the checker off never tells anyone it "opens soon" (Apple 2.5.19, 2.3.1). A
  // stray keepwise://check address lands on the plain home page instead. Only a checker-live build shows the note.
  if (window.KW_CHECKER_LIVE === true) notes["#checker-soon"] = "checker-soon-note";
  if (SHARE_LOST_APPROVED) notes["#share-lost"] = "share-lost-note";
  function showShareNote() {
    var hash = window.location.hash;
    if (hash === "#checker-soon" && !notes[hash]) { history.replaceState(null, "", window.location.pathname); return; }
    if (!Object.prototype.hasOwnProperty.call(notes, hash)) return;
    Object.keys(notes).forEach(function (key) {
      var note = document.getElementById(notes[key]);
      if (note) note.hidden = notes[key] !== notes[hash];
    });
    history.replaceState(null, "", window.location.pathname);
  }
  window.addEventListener("hashchange", showShareNote);
  showShareNote();

  function showUnreachable() {
    if (window.location.hash !== "#site-unreachable") return;
    unreachable = true;
    if (SITE_UNREACHABLE_APPROVED) document.getElementById("offline-note").textContent = SITE_UNREACHABLE_NOTE;
    updateConnection();
    history.replaceState(null, "", window.location.pathname);
    if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", showUnreachable);
  showUnreachable();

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

  // Q03 J01-6: the words go to the checker through the app, held in memory and handed over once (the same hand-over
  // as a share), never in the page address. The box is cleared once the app has them (and is never filled back in
  // by the web view: autocomplete="off"). If the app can't take them (or there is no app), they stay in the box and
  // nothing opens. Q03 J01-9: sent cleaned (logic.shareText), so a lone surrogate can't break it.
  var box = document.getElementById("check-text");
  var storeRules = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StoreRules;
  var sending = false;
  document.getElementById("check-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!checkerLive) {
      box.value = "";
      window.location.hash = "#checker-soon";
      return;
    }
    var share = logic.shareText(box.value);
    if (sending || !share || !storeRules || typeof storeRules.checkText !== "function") return;
    if (!online()) { updateConnection(); return; }
    sending = true;
    Promise.resolve().then(function () { return storeRules.checkText({ text: share.text, cut: share.cut }); })
      .then(function () { box.value = ""; }, function () {})
      .then(function () { sending = false; });
  });
})();

// Serialise native changes, including refresh on home load and return from Settings.
(function () {
  "use strict";
  const notes = window.Capacitor?.Plugins?.LocalNotifications;
  const status = document.getElementById("remind-status");
  const radios = document.querySelectorAll('input[name="remind"]');
  // Q03 J01-4: the reminder sync runs on the bundled Home only (the page with the reminder card). Other bundled
  // pages that load this file (account deletion) never touch reminders or the widgets.
  if (!radios.length) return;
  const prefs = window.Capacitor?.Plugins?.Preferences;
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

  // J01-4: KeepWise reminders still to come, by id, with what each was scheduled with (its extra: date and token).
  // getPending() can also list reminders that have fired; those are left alone in the notification shade.
  async function scheduled() {
    const { notifications } = await notes.getAll({ state: "SCHEDULED" });
    const found = new Map();
    notifications.forEach(n => { if (ids.includes(Number(n.id))) found.set(Number(n.id), n.extra || {}); });
    return found;
  }

  // Reminders that have fired and may still be showing. The plugin dismisses one if its id is scheduled again.
  // S1: the plugin keeps a fired reminder's record until it is tapped or swiped, through reboots and cancels, so a
  // record alone doesn't mean it is showing. Showing is what the phone reports as delivered, plus a record that
  // fired under 30 days ago (in case the phone's list misses it). An older record's id is free to use again.
  const RECENT_MS = 30 * 24 * 60 * 60 * 1000;
  async function delivered() {
    const shown = new Set();
    const ours = n => ids.includes(Number(n.id));
    const { notifications: showing } = await notes.getDeliveredNotifications();
    showing.filter(ours).forEach(n => shown.add(Number(n.id)));
    const { notifications: fired } = await notes.getAll({ state: "TRIGGERED" });
    const now = Date.now();
    fired.filter(ours).forEach(n => {
      const at = Number(n.extra?.at);
      if (Number.isFinite(at) && now - at < RECENT_MS) shown.add(Number(n.id));
    });
    return shown;
  }

  // J01-9: this install's reminder token (Android), carried by each reminder so a tap on it can be told from a
  // forged one. None where the app has no such token (iPhone): reminders still go out, without it.
  let token;
  async function reminderToken() {
    if (token) return token;
    const rules = window.Capacitor?.Plugins?.StoreRules;
    try {
      const result = typeof rules?.reminderToken === "function" ? await rules.reminderToken() : null;
      token = typeof result?.token === "string" && result.token ? result.token : null;
    } catch {
      token = null;
    }
    return token;
  }

  // What a choice needs now: each date under its own id (KWLogic.reminderId), never an id still showing.
  function wanted(value, shown) {
    return window.KWLogic.reminderDates(value, new Date())
      .map(at => ({ id: window.KWLogic.reminderId(at), at }))
      .filter(w => !shown.has(w.id));
  }

  // This reminder is scheduled as wanted: same date, and the current token where there is one.
  function current(w, extra, tok) {
    return extra !== undefined && Number(extra.at) === w.at.getTime() && (!tok || extra.token === tok);
  }

  // Exactly these reminders, as wanted, and no other KeepWise reminder.
  function exactly(list, found, tok) {
    return found.size === list.length && list.every(w => current(w, found.get(w.id), tok));
  }

  function reminder({ id, at }, tok) {
    return {
      id,
      title: "Family check-in",
      body: "Ten minutes together: anything new on phones, apps or messages this month?",
      // J01-7: never ask for exact alarms (the manifest removes that permission); timing can vary.
      schedule: { at, allowWhileIdle: true },
      isExactNotification: false,
      extra: tok ? { at: at.getTime(), token: tok } : { at: at.getTime() },
    };
  }

  // J01-8: on Android the reminders' channel can be switched off in the phone's settings while notifications are
  // still allowed. Unknown counts as off, so reminders are never reported as set when they may not show.
  async function channelBlocked() {
    if (window.Capacitor?.getPlatform?.() !== "android") return false;
    try {
      const { channels } = await notes.listChannels();
      const channel = channels.find(c => c.id === "default");
      return !channel || !(channel.importance > 0);
    } catch {
      return true;
    }
  }

  // The approved lines name the full count. If a date had to be skipped (its id is still showing, S1), fewer are
  // scheduled and the count line would not be true, so the approved "could not confirm" line shows instead (roll-112
  // Q02 J01-13: a reviewer never sees an empty status).
  function describe(value, count) {
    if (value === "monthly") return count === 12 ? "12 monthly reminders scheduled. Timing can vary." : unknown;
    if (value === "quarterly") return count === 8 ? "8 quarterly reminders scheduled. Timing can vary." : unknown;
    return "Off.";
  }

  // Q03 J01-4: the choice lives in native storage (Capacitor Preferences), which the system doesn't clear the way it
  // can clear a web view's storage. A choice from an older version, in localStorage, is moved over once: copied,
  // then removed only after the copy was written. Without the plugin (an older native build) localStorage is used.
  async function readChoice() {
    if (!prefs) return localStorage.getItem(key);
    const { value } = await prefs.get({ key });
    if (value !== null && value !== undefined) return value;
    const old = localStorage.getItem(key);
    if (old === "off" || old === "monthly" || old === "quarterly") {
      await prefs.set({ key, value: old });
      localStorage.removeItem(key);
      return old;
    }
    return null;
  }

  async function saveChoice(value) {
    if (!prefs) return localStorage.setItem(key, value);
    await prefs.set({ key, value });
    localStorage.removeItem(key);
  }

  // Q03 J01-4 (audit: "preserve verified schedules"): no choice stored anywhere (native storage and localStorage both
  // empty, as after the system cleared the web view's storage) is not a choice of "off". KeepWise reminders still
  // scheduled stay as they are: shown as their choice when they are exactly one complete batch, otherwise as unknown.
  async function unknownChoice(found) {
    const shown = await delivered();
    const tok = await reminderToken();
    for (const value of ["monthly", "quarterly"]) {
      const list = wanted(value, shown);
      if (!exactly(list, found, tok)) continue;
      // Roll-86 Q03 J01-8: a complete schedule found without a saved choice is reported as set only with the same
      // checks as any other: notifications allowed, and the Android channel on. The schedule itself is left alone.
      const permission = await notes.checkPermissions().catch(() => null);
      if (permission?.display !== "granted") return [value, denied, false];
      if (await channelBlocked()) return [value, denied, false];
      return [value, describe(value, list.length), true];
    }
    return [null, unknown];
  }

  async function update(request, resume) {
    const saved = await readChoice();
    if (!request && saved === null) {
      const found = await scheduled();
      if (found.size) return unknownChoice(found);
    }
    const previous = saved === "monthly" || saved === "quarterly" ? saved : "off";
    const value = request || previous;
    let message;
    try {
      // Q03 J01-3: the family's choice (how often) is kept apart from notification permission. With permission off
      // the choice is still saved and shown, nothing is scheduled, and the reminders are scheduled when permission
      // comes back (checked every time the app opens or comes back).
      let allowed = true;
      if (value !== "off") {
        const permission = request ? await notes.requestPermissions() : await notes.checkPermissions();
        allowed = permission.display === "granted";
        if (!allowed) message = denied;
      }
      // J01-4: the family's choice is kept from here on, whatever happens below, so a failed or interrupted change
      // is tried again when the app next opens or comes back.
      await saveChoice(value);
      if (value === "off" || !allowed) {
        // J01-4: every KeepWise reminder id, whatever the plugin lists as scheduled.
        await notes.cancel({ notifications: ids.map(id => ({ id })) });
        if ((await scheduled()).size) throw new Error("Cancellation incomplete");
        return [value, message || describe("off"), false];
      }
      const tok = await reminderToken();
      const found = await scheduled();
      const list = wanted(value, await delivered());
      // Resume can also follow a permission dialog. A complete batch is left undisturbed.
      if (!(resume && exactly(list, found, tok))) {
        // J01-4: only ids that are missing or whose date (or token) changed are scheduled. The new schedule is
        // checked (ids and dates) before any reminder the choice no longer uses is retired.
        const missing = list.filter(w => !current(w, found.get(w.id), tok));
        if (missing.length) await notes.schedule({ notifications: missing.map(w => reminder(w, tok)) });
        const now = await scheduled();
        if (!list.every(w => current(w, now.get(w.id), tok))) throw new Error("Schedule incomplete");
        const old = [...now.keys()].filter(id => !list.some(w => w.id === id));
        if (old.length) await notes.cancel({ notifications: old.map(id => ({ id })) });
        if (!exactly(list, await scheduled(), tok)) throw new Error("Schedule incomplete");
      }
      // J01-8: the channel is switched off: the reminders stay scheduled but aren't reported as set (no count), and the
      // approved "Notifications are off" line says how to turn them back on (roll-112 Q02 J01-13).
      if (await channelBlocked()) return [value, denied, false];
      return [value, message || describe(value, list.length), true];
    } catch {
      // A rejection can happen after a partial native write. Only show a verified state.
      const remaining = await scheduled();
      if (!remaining.size) return ["off", retry];
      const shown = await delivered().catch(() => new Set());
      if (previous !== "off" && exactly(wanted(previous, shown), remaining, token)) return [previous, retry];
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
