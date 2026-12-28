import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const logic = require("../www/logic.js");
const SITE = "https://keepwise.uk";

test("shared text goes in the fragment, never the query or path", () => {
  const url = logic.checkUrl(SITE, "Hi Mum, my phone broke. Text me on 07700 900123 & send £200?");
  assert.ok(url.startsWith(`${SITE}/library/check#share=`));
  const parsed = new URL(url);
  assert.equal(parsed.search, "");
  assert.equal(parsed.pathname, "/library/check");
  assert.equal(decodeURIComponent(parsed.hash.slice("#share=".length)), "Hi Mum, my phone broke. Text me on 07700 900123 & send £200?");
});

test("empty or blank shares open nothing", () => {
  assert.equal(logic.checkUrl(SITE, ""), null);
  assert.equal(logic.checkUrl(SITE, "   \n "), null);
  assert.equal(logic.checkUrl(SITE, null), null);
});

test("long shares are cut at the agreed 4,000 characters", () => {
  const url = logic.checkUrl(SITE, "a".repeat(5000));
  assert.ok(url.endsWith("&cut=1"), "a cut share says so (agreed with Team 5)");
  assert.equal(decodeURIComponent(url.split("#share=")[1].replace(/&cut=1$/, "")).length, 4000);
  assert.ok(!logic.checkUrl(SITE, "a".repeat(4000)).includes("&cut"), "exactly 4,000 is not cut");
  assert.ok(!logic.checkUrl(SITE, "  " + "a".repeat(4000) + "  ").includes("&cut"), "surrounding spaces don't count");
  // Text with its own "&" stays inside the encoded share.
  assert.equal(logic.checkUrl(SITE, "a&cut=1"), `${SITE}/library/check#share=a%26cut%3D1`);
});

test("site links only allow same-site paths", () => {
  assert.equal(logic.siteUrl(SITE, "/guides"), `${SITE}/guides`);
  assert.equal(logic.siteUrl(SITE, "//evil.example"), null);
  assert.equal(logic.siteUrl(SITE, "https://evil.example"), null);
  assert.equal(logic.siteUrl(SITE, undefined), null);
});

test("monthly reminders: next 12 firsts of the month at 6pm, always in the future", () => {
  const now = new Date(2026, 11, 7, 21, 0);
  const dates = logic.reminderDates("monthly", now);
  assert.equal(dates.length, 12);
  assert.deepEqual([dates[0].getFullYear(), dates[0].getMonth(), dates[0].getDate(), dates[0].getHours()], [2027, 0, 1, 18]);
  assert.deepEqual([dates[11].getFullYear(), dates[11].getMonth()], [2027, 11]);
  for (const d of dates) assert.ok(d > now);
});

test("on the 1st before 6pm, today's reminder still counts", () => {
  const dates = logic.reminderDates("monthly", new Date(2027, 2, 1, 9, 0));
  assert.deepEqual([dates[0].getMonth(), dates[0].getDate()], [2, 1]);
});

test("quarterly reminders land on January, April, July and October", () => {
  const dates = logic.reminderDates("quarterly", new Date(2026, 11, 7));
  assert.equal(dates.length, 8);
  assert.deepEqual(dates.slice(0, 4).map((d) => d.getMonth()), [0, 3, 6, 9]);
  assert.equal(dates[0].getFullYear(), 2027);
});

test("off means no reminders, and every reminder has a fixed id to cancel", () => {
  assert.deepEqual(logic.reminderDates("off", new Date()), []);
  assert.equal(logic.reminderIds().length, 36);
  assert.ok(logic.reminderDates("monthly", new Date()).length <= logic.reminderIds().length);
});

test("J01-4: each reminder date has its own id, fixed by its month, never reused within three years", () => {
  const ids = logic.reminderIds();
  for (const choice of ["monthly", "quarterly"]) {
    const dates = logic.reminderDates(choice, new Date(2026, 11, 28));
    const own = dates.map(logic.reminderId);
    assert.equal(new Set(own).size, dates.length, choice);
    assert.ok(own.every(id => ids.includes(id)), choice);
  }
  assert.equal(logic.reminderId(new Date(2027, 0, 1, 18)), logic.reminderId(new Date(2027, 0, 1, 18)));
  assert.notEqual(logic.reminderId(new Date(2027, 0, 1, 18)), logic.reminderId(new Date(2028, 0, 1, 18)));
  assert.notEqual(logic.reminderId(new Date(2027, 0, 1, 18)), logic.reminderId(new Date(2029, 0, 1, 18)));
  assert.equal(logic.reminderId(new Date(2027, 0, 1, 18)), logic.reminderId(new Date(2030, 0, 1, 18)));
});

test("an emoji at the 4,000 cut is dropped whole, never split", () => {
  const url = logic.checkUrl(SITE, "a".repeat(3999) + "\u{1F600}");
  assert.equal(decodeURIComponent(url.split("#share=")[1].replace(/&cut=1$/, "")), "a".repeat(3999));
  assert.ok(url.endsWith("&cut=1"));
  const lone = logic.checkUrl(SITE, "x\ud83d y");
  // Q03 J01-9: a lone half is shown as U+FFFD rather than dropped silently.
  assert.equal(decodeURIComponent(lone.split("#share=")[1]), "x\ufffd y");
});

test("Q03 J01-9: lone surrogates never throw; each becomes U+FFFD and whole emoji are kept", () => {
  assert.doesNotThrow(() => logic.checkUrl(SITE, "a\udc00\udc00b"));
  assert.equal(logic.checkUrl(SITE, "a\udc00\udc00b"), `${SITE}/library/check#share=a%EF%BF%BD%EF%BF%BDb`);
  assert.deepEqual(logic.shareText("a\udc00\udc00b"), { text: "a\ufffd\ufffdb", cut: false });
  assert.deepEqual(logic.shareText("\ud83d\ud83d\ude00\udc00"), { text: "\ufffd\u{1F600}\ufffd", cut: false });
  assert.deepEqual(logic.shareText("x\ud83d"), { text: "x\ufffd", cut: false });
  for (const odd of ["\udc00", "\ud800", "\udc00\ud800", "a\ud800\ud800b", "\ud800".repeat(4001)]) {
    const share = logic.shareText(odd);
    assert.doesNotThrow(() => encodeURIComponent(share.text), JSON.stringify(odd));
  }
  assert.equal(logic.shareText(" \u0000 "), null);
});

test("the countdown uses local days, the selected interval and the 6pm cut-off", () => {
  assert.equal(logic.reminderProgress("off", new Date()), null);
  const evening = new Date(2026, 11, 20, 19);
  assert.deepEqual(logic.reminderProgress("monthly", evening), { days: 12, interval: 31 });
  assert.deepEqual(logic.reminderProgress("quarterly", evening), { days: 12, interval: 92 });
  assert.equal(logic.reminderProgress("monthly", new Date(2027, 2, 1, 17, 59)).days, 0);
  assert.equal(logic.reminderProgress("monthly", new Date(2027, 2, 1, 18)).days, 31);
  assert.equal(logic.reminderProgress("monthly", new Date(2027, 2, 31, 23)).days, 1);
});
