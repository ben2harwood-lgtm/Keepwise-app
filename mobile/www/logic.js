// Pure helpers for the KeepWise app home screen. No network, no storage.
// Loaded in the app as a plain script, and by node:test through module.exports.
(function (root) {
  "use strict";

  var MAX_SHARE = 4000;
  // J01-4: one id per month over three years, so a new date never reuses the id of a reminder still showing (the
  // plugin dismisses a notification when its id is scheduled again). Quarterly dates span two years.
  var REMINDER_IDS = { first: 1001, count: 36 };
  var EVERY = { monthly: 1, quarterly: 3 };

  /**
   * Text to check, cleaned and cut to MAX_SHARE: { text, cut }, or null if there is nothing to check. A share longer
   * than MAX_SHARE is cut, and says so (agreed with Team 5), so the checker never reads a cut message as "nothing
   * matched". Q03 J01-9: a lone half of a surrogate pair becomes U+FFFD, so encoding (encodeURIComponent, or the
   * app's JSON bridge) never throws on it.
   */
  function shareText(text) {
    var whole = String(text || "").replace(/\u0000/g, "").trim();
    var cut = whole.length > MAX_SHARE;
    var clean = whole.slice(0, MAX_SHARE);
    // Don't cut an emoji (a surrogate pair) in half at the limit: its first half is dropped whole.
    var last = clean.charCodeAt(clean.length - 1);
    if (cut && last >= 0xd800 && last <= 0xdbff) clean = clean.slice(0, -1);
    clean = wellFormed(clean);
    if (!clean.trim()) return null;
    return { text: clean, cut: cut };
  }

  /** Every lone half of a surrogate pair becomes U+FFFD; whole pairs (emoji) are kept. Q03 J01-9. */
  function wellFormed(text) {
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        var next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) { out += text.charAt(i) + text.charAt(i + 1); i++; continue; }
        out += "\ufffd";
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        out += "\ufffd";
      } else {
        out += text.charAt(i);
      }
    }
    return out;
  }

  /** The scam checker URL for some shared text. The text goes in the fragment, so it never reaches the server. */
  // The bundled Home doesn't use this any more (Q03 J01-6: it hands typed text over in memory, as shares are).
  function checkUrl(site, text) {
    var share = shareText(text);
    if (!share) return null;
    return site + "/library/check#share=" + encodeURIComponent(share.text) + (share.cut ? "&cut=1" : "");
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

  var api = { checkUrl, shareText, siteUrl, reminderDates, reminderProgress, reminderIds, reminderId, MAX_SHARE };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KWLogic = api;
})(this);
