/** Real sales stay closed until Ben has approved every line a required membership email can use. This finds a line left off that list. */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({ approved: false }));
vi.mock("../../lib/trust/claims", async original => ({ ...await original<typeof import("../../lib/trust/claims")>(), claimSignedOff: () => f.approved }));
import { acknowledgement, coolingOffNotice, purchaseConfirmation, renewalReminder, START_NOW_WORDINGS, type Rendered } from "../../lib/notices/templates";
import { GIFT, GIFT_SALE, PAYMENT_FAILED_CLAIMS, REQUIRED_EMAIL_CLAIMS } from "../../lib/notices/wording";
import { expectedPence } from "../../lib/pricing";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

type Claim = { id: string; wording: string; status: string; sources: string[] };
const claims = (JSON.parse(readFileSync("content/claims/register.json", "utf8")).claims as Claim[]);
const open = claims.filter(c => c.status !== "approved" && c.status !== "withdrawn");
const flat = (text: string) => text.replace(/\s+/g, " ");

/** Every required membership email, over the facts that change its words. */
function everyEmail(): Rendered[] {
  const origin = "https://keepwise.test"; const all: Rendered[] = [];
  const day = (d: string) => new Date(`${d}T12:00:00Z`);
  for (f.approved of [false, true]) {
    for (const plan of ["family-year", "family-month", "plus-year"] as const) for (const made of [day("2026-12-20"), day("2027-01-05")]) {
      const pence = expectedPence(plan);
      for (const stage of ["early", "late", "monthly"] as const) for (const previousRenewal of [null, { pence }, { pence: 5000 }, { pence: 90000 }])
        all.push(renewalReminder({ origin, plan, renewsAt: day("2028-01-05"), pence, stage, contractMade: made, previousRenewal, anchor: made }));
      for (const infoDutyMet of [null, false]) for (const late of ["2028-01-05", "2028-01-09", "2028-03-09", "2029-03-09"]) for (const paidAt of [null, day("2028-01-05")])
        all.push(coolingOffNotice({ origin, plan, renewedAt: day("2028-01-05"), paidAt, pence, periodEnd: day("2029-01-04"), contractMade: made, deliveredAt: day(late), infoDutyMet }));
      const bought = (over: object, late = 0) => all.push(purchaseConfirmation({ origin, plan, paidAt: made, pence, renewsAt: day("2028-01-05"), renewalPence: pence,
        startRequest: null, deliveredAt: new Date(made.getTime() + late * 86_400_000), ...over }));
      for (const wording of [...Object.keys(START_NOW_WORDINGS), "gone"]) bought({ startRequest: { wording, at: made } });
      for (const late of [0, 3, 60, 500]) for (const refunded of [false, true]) for (const upgradeFamilyEnd of [undefined, day("2027-12-20")])
        for (const state of ["renews", "ending", "ended", "collecting", "family_restored"] as const) bought({ refunded, upgradeFamilyEnd, membership: { state, until: day("2027-12-20") } }, late);
    }
    const ack = { endsAt: day("2028-02-03"), pastDue: false, amountPence: 9900 };
    for (const pastDue of [false, true]) all.push(acknowledgement({ ...ack, action: "cancel", pastDue }), acknowledgement({ ...ack, action: "end-now", pastDue }));
    for (const endedOn of [day("2028-02-01")]) for (const kept of [null, true, false]) for (const familyEnd of [null, day("2028-06-01")])
      for (const upgrade of [null, { familyEnd, kept }]) all.push(acknowledgement({ ...ack, action: "refund", endedOn, laterPayments: true, upgrade }));
  }
  return all;
}

it("lists every line not yet approved that a required membership email can show", () => {
  const text = [...new Set(everyEmail().flatMap(r => [r.subject, ...r.text.split("\n")]).map(flat))].join("\n");
  const used = open.filter(c => c.wording.length > 12 && text.includes(flat(c.wording))).map(c => c.id);
  // Each of these lines is in a required email either way. Still waiting, it is on the list; approved, by a named
  // approver on a real date, it no longer needs to be.
  for (const id of ["CLM-160", "CLM-400-130", "CLM-400-219", "CLM-400-233"]) {
    const claim = claims.filter(c => c.id === id);
    expect(claim, id).toHaveLength(1);
    expect(text.includes(flat(claim[0].wording)), id).toBe(true);
    if (claim[0].status === "approved") expect(waitingUntouchedOrApproved(claim[0] as never), id).toBe(true);
    else expect(used, id).toContain(id);
  }
  expect(used.filter(id => !REQUIRED_EMAIL_CLAIMS.includes(id))).toEqual([]);
});

it("gives every open line in the email templates to one list, so a branch the test above misses is still caught", () => {
  // These two are in the earlier gift emails, and go once the new gift words are approved. No gift is sold before then.
  const earlierGift = ["CLM-400-046", "CLM-400-062"];
  const listed = new Set([...REQUIRED_EMAIL_CLAIMS, ...PAYMENT_FAILED_CLAIMS, ...GIFT, ...GIFT_SALE, ...earlierGift]);
  expect(open.filter(c => c.sources.includes("lib/notices/templates.ts") && c.status !== "withdrawn" && !listed.has(c.id)).map(c => c.id)).toEqual([]);
  // A withdrawn line can never be approved, so one left here would keep the shop shut for good.
  for (const id of [...REQUIRED_EMAIL_CLAIMS, ...PAYMENT_FAILED_CLAIMS]) expect(claims.find(c => c.id === id)?.status ?? "missing", id).not.toMatch(/withdrawn|missing/);
});
