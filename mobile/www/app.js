// Bundled screens share the same site links and offline handling.
(function () {
  "use strict";
  var site = window.KW_SITE || "https://keepwise.uk";
  var logic = window.KWLogic;
  var Plugins = (window.Capacitor && window.Capacitor.Plugins) || {};
  var Notes = Plugins.LocalNotifications;

  function online() { return navigator.onLine === true; }

  var accounts = window.KW_ACCOUNTS === true;
  document.querySelectorAll("[data-account]").forEach(function (item) { item.hidden = !accounts; });
  var siteLinks = document.querySelectorAll("[data-site]");
  function updateConnection() {
    var connected = online();
    document.getElementById("offline-note").hidden = connected;
    siteLinks.forEach(function (a) {
      var url = connected && logic.siteUrl(site, a.getAttribute("data-site"));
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
      if (!online()) { event.preventDefault(); updateConnection(); window.scrollTo(0, 0); }
    });
  });

  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);
  window.addEventListener("pageshow", updateConnection);
  updateConnection();
  if (!document.getElementById("check-form")) return; // Everything below is home-only.

  // Until the checker is live on the site this build points at, the check box isn't offered at all, so nobody pastes
  // a private message into a box that can't check it.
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

  // The app lands here with #offline-share when something was shared while offline.
  // ...with #share-failed when a shared picture couldn't be read, and #checker-soon before the checker is live.
  // The app can land here again while this page is open (only the #fragment changes), so listen for that too.
  var notes = { "#offline-share": "offline-share-note", "#share-failed": "share-failed-note", "#checker-soon": "checker-soon-note" };
  function showShareNote() {
    var hash = window.location.hash;
    if (!Object.prototype.hasOwnProperty.call(notes, hash)) return;
    Object.keys(notes).forEach(function (key) { document.getElementById(notes[key]).hidden = key !== hash; });
    history.replaceState(null, "", window.location.pathname);
  }
  window.addEventListener("hashchange", showShareNote);
  showShareNote();

  if (!accounts) return;
  // Family check-in reminder: the choice lives on this phone only.
  var KEY = "kw.reminder";
  var status = document.getElementById("remind-status");
  var choice = localStorage.getItem(KEY) || "off";
  var radios = document.querySelectorAll('input[name="remind"]');
  Array.prototype.forEach.call(radios, function (r) {
    r.checked = r.value === choice;
    r.addEventListener("change", function () { if (r.checked) setReminder(r.value, true); });
  });

  function describe(value) {
    if (value === "monthly") return "On: 6pm on the 1st of each month.";
    if (value === "quarterly") return "On: 6pm on the 1st of January, April, July and October.";
    return "Off.";
  }

  function setReminder(value, ask) {
    if (!Notes) { status.textContent = "Reminders work in the KeepWise app."; return Promise.resolve(); }
    var cancel = Notes.cancel({ notifications: logic.reminderIds().map(function (id) { return { id: id }; }) }).catch(function () {});
    return cancel.then(function () {
      if (value === "off") { localStorage.setItem(KEY, "off"); status.textContent = describe("off"); return; }
      var permission = ask ? Notes.requestPermissions() : Notes.checkPermissions();
      return permission.then(function (p) {
        if (p.display !== "granted") {
          status.textContent = "Notifications are off for KeepWise. Turn them on in Settings to get the reminder.";
          return;
        }
        var ids = logic.reminderIds();
        var notifications = logic.reminderDates(value, new Date()).map(function (at, i) {
          return {
            id: ids[i],
            title: "Family check-in",
            body: "Ten minutes together: anything new on phones, apps or messages this month?",
            schedule: { at: at, allowWhileIdle: true },
            extra: { path: "/library/household" }
          };
        });
        return Notes.schedule({ notifications: notifications }).then(function () {
          localStorage.setItem(KEY, value);
          status.textContent = describe(value);
        });
      });
    });
  }

  // Tapping the reminder opens the household plan.
  if (Notes) {
    Notes.addListener("localNotificationActionPerformed", function (event) {
      var path = event && event.notification && event.notification.extra && event.notification.extra.path;
      go(logic.siteUrl(site, path));
    });
  }

  // Keep the next dates topped up each time the app opens, without asking again.
  if (choice !== "off") setReminder(choice, false);
  else status.textContent = describe("off");
})();
