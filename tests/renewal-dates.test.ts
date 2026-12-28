/** Every reminder, renewal and cancellation date, against the dates worked out by hand. tests-db/renewal-dates.test.ts runs the same list on the database. */
import { expect, it } from "vitest";
import dates from "./fixtures/renewal-dates.json";
import { cancelDeadlines, commercialRefundEnds, coolingOffEnds, firstRenewal, followingRenewal, lastCancellationDay, lastReminderRenewal, missedReminderRightEnds, monthlyRenewal, reminderDays, ukDate } from "../lib/billing/subscription";

const lastDay = (end: Date | null) => end && ukDate(new Date(end.getTime() - 1));
const window = (stage: "early" | "final", at: Date) => Object.values(reminderDays(stage, at));

it.each(dates.monthly)("monthly, $name", ({ contract, renewals, legalEnd, promiseEnd }) => {
  const made = new Date(contract);
  expect(firstRenewal(made, "month")).toEqual(monthlyRenewal(made, 1));
  let at = made;
  for (const { n, day, reminder } of renewals as { n: number; day: string; reminder?: string[] }[]) {
    at = followingRenewal(at, true, made);
    expect(at).toEqual(monthlyRenewal(made, n));
    expect([n, ukDate(at)]).toEqual([n, day]);
    expect([n, lastReminderRenewal(made, at) === n]).toEqual([n, !!reminder]);
    if (reminder) expect(window("final", at)).toEqual(reminder);
  }
  expect(lastDay(coolingOffEnds(made))).toBe(legalEnd);
  expect(lastDay(commercialRefundEnds(made))).toBe(promiseEnd);
});

it.each(dates.yearly)("yearly, $name", ({ contract, renewals, legalEnd, promiseEnd }) => {
  const made = new Date(contract);
  expect([lastDay(coolingOffEnds(made)), lastDay(commercialRefundEnds(made))]).toEqual([legalEnd, promiseEnd]);
  let at = firstRenewal(made);
  for (const row of renewals) {
    expect({ day: ukDate(at), early: window("early", at), final: window("final", at), lastToCancel: lastCancellationDay(at), legalEnd: lastDay(coolingOffEnds(at)) }).toEqual(row);
    at = followingRenewal(at, false);
  }
});

it.each(dates.renewals)("a renewal on $name", ({ name: _, at: when, ...row }) => {
  const at = new Date(when);
  expect({ day: ukDate(at), early: window("early", at), final: window("final", at), lastToCancel: lastCancellationDay(at),
    legalEnd: lastDay(coolingOffEnds(at)), missedRightEnds: missedReminderRightEnds(at) }).toEqual(row);
});

it.each(dates.corrections)("a yearly renewal notice: $name", ({ renewed, dutyMet, given, legalEnd }) => {
  const at = new Date(renewed); const sent = given ? new Date(given) : null;
  const ends = cancelDeadlines({ contractMade: new Date("2027-01-05T10:00:00Z"), renewal: true, renewedAt: at, paidAt: at,
    plan: "family-year", infoDutyMet: dutyMet, correctedAt: sent, dispatchedAt: sent, cancelInfoAt: sent });
  expect(lastDay(ends.statutory)).toBe(legalEnd);
  // Our own promise never ends before the law's.
  expect(ends.promised >= ends.statutory!).toBe(true);
});

it("a chosen upgrade starts no legal period of its own, and keeps the promised 14 days", () => {
  const paidAt = new Date("2027-07-01T10:00:00Z");
  expect(cancelDeadlines({ contractMade: new Date("2027-01-05T10:00:00Z"), renewal: true, upgrade: true, paidAt, plan: "plus-year",
    dispatchedAt: paidAt, cancelInfoAt: paidAt })).toMatchObject({ statutory: null, extended: false, promised: commercialRefundEnds(paidAt) });
});
