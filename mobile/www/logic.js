// Pure helpers for the KeepWise app home screen. No network, no storage.
// Loaded in the app as a plain script, and by node:test through module.exports.
(function (root) {
  "use strict";

  var MAX_SHARE = 4000;
  // J01-4: one id per month over three years, so a new date never reuses the id of a reminder still showing (the
  // plugin dismisses a notification when its id is scheduled again). Quarterly dates span two years.
  var REMINDER_IDS = { first: 1001, count: 36 };
  var EVERY = { monthly: 1, quarterly: 3 };

  /** The scam checker URL for some shared text. The text goes in the fragment, so it never reaches the server. */
  // A share longer than MAX_SHARE is cut, and the link says so ("&cut=1", agreed with Team 5) so the checker never
  // reads a cut message as "nothing matched".
  function checkUrl(site, text) {
    var whole = String(text || "").replace(/\u0000/g, "").trim();
    var cut = whole.length > MAX_SHARE;
    var clean = whole.slice(0, MAX_SHARE);
    // Don't cut an emoji (a surrogate pair) in half: encodeURIComponent throws on a lone half.
    var last = clean.charCodeAt(clean.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) clean = clean.slice(0, -1);
    clean = clean.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, "$1");
    if (!clean) return null;
    return site + "/library/check#share=" + encodeURIComponent(clean) + (cut ? "&cut=1" : "");
  }

  /** A path on the KeepWise site. Only same-site paths that start with one slash. */
  function siteUrl(site, path) {
    if (typeof path !== "string" || path.charAt(0) !== "/" || path.charAt(1) === "/") return null;
    return site + path;
  }

  /**
   * The next reminder dates for a choice, at 6pm local time on the 1st of the month.
   * monthly: the next 12; quarterly: the next 8 (two years). Refreshed every time the app opens.
   */
  function reminderDates(choice, now) {
    var step = EVERY[choice];
    if (!step) return [];
    var count = choice === "monthly" ? 12 : 8;
    var dates = [];
    var d = new Date(now.getFullYear(), now.getMonth(), 1, 18, 0, 0, 0);
    if (d <= now) d = new Date(now.getFullYear(), now.getMonth() + 1, 1, 18, 0, 0, 0);
    if (step === 3) {
      // Quarterly lands on Jan, Apr, Jul and Oct, so a family that also uses the website sees the same dates.
      while (d.getMonth() % 3 !== 0) d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 18, 0, 0, 0);
    }
    for (var i = 0; i < count; i++) {
      dates.push(new Date(d.getFullYear(), d.getMonth() + i * step, 1, 18, 0, 0, 0));
    }
    return dates;
  }

  // Compare calendar dates, not elapsed hours, across daylight saving changes.
  function reminderProgress(choice, now) {
    const [due] = reminderDates(choice, now);
    if (!due) return null;
    const previous = new Date(due.getFullYear(), due.getMonth() - EVERY[choice], 1);
    const day = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    return { days: day(due) - day(now), interval: day(due) - day(previous) };
  }

  /** The reminder id for a reminder date: fixed by its month, so the same date always has the same id. */
  function reminderId(date) {
    var month = date.getFullYear() * 12 + date.getMonth();
    return REMINDER_IDS.first + (month % REMINDER_IDS.count + REMINDER_IDS.count) % REMINDER_IDS.count;
  }

  function reminderIds() {
    var ids = [];
    for (var i = 0; i < REMINDER_IDS.count; i++) ids.push(REMINDER_IDS.first + i);
    return ids;
  }

  var api = { checkUrl, siteUrl, reminderDates, reminderProgress, reminderIds, reminderId, MAX_SHARE };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KWLogic = api;
})(this);
