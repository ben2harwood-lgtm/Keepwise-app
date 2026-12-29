import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { changedAccount, emptyAccount, nextAccount, type AccountRecord } from "../../features/something-happened/logic/account";
import { changedBullying, emptyBullying, nextBullying, type BullyingRecord } from "../../features/something-happened/logic/bullying";
import { nextAction } from "../../features/something-happened/logic/path";
import { changedPhone, emptyPhone, nextPhone, type PhoneRecord } from "../../features/something-happened/logic/phone";
import { changedPicture, emptyPicture, nextPicture, sameSchool, type PictureRecord } from "../../features/something-happened/logic/picture";
import { changed, emptyRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { refProblem, type Next } from "../../features/something-happened/logic/shared";
import { changedSpending, emptySpending, newRequest } from "../../features/something-happened/logic/spending";
import { Path } from "../../features/something-happened/ui/frame";
import { account } from "../../features/something-happened/ui/account";
import { bullying } from "../../features/something-happened/ui/bullying";
import { money } from "../../features/something-happened/ui/money";
import { phone } from "../../features/something-happened/ui/phone";
import { picture } from "../../features/something-happened/ui/picture";
import { spending } from "../../features/something-happened/ui/spending";
import { ACCOUNT } from "../../features/something-happened/words-account";
import { BULLYING, COMPLAIN } from "../../features/something-happened/words-bullying";
import { SHARED } from "../../features/something-happened/words-shared";
import { START } from "../../features/something-happened/words";

const today = "2027-01-11", call = { on: "2027-01-05", ref: "" };
const ids = (step: Next<string, string>) => [step.id, ...(step.then ?? []).map(({ id }) => id)];
const shown = (plan: unknown, record: object = {}) => renderToStaticMarkup(createElement(Path as never, { plan, day: today, initial: { ...(plan as { empty: object }).empty, ...record } } as never));
const text = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const step = (html: string, id: string) => { const from = html.indexOf(`<div id="${id}"`); return html.slice(from, html.indexOf("<h3>", from)); };
const inOrder = (page: string, ...lines: string[]) => { const at = lines.map((line) => page.indexOf(line)); expect(at).not.toContain(-1); expect(at).toEqual([...at].sort((a, b) => a - b)); };

const paid: PathRecord = { ...emptyRecord, startedOn: call.on, who: "me", payment: "transfer", contacts: { bank: call, report: call }, secure: ["password", "code", "card", "device"], keep: ["details", "papers"] };
const hacked: AccountRecord = { ...emptyAccount, startedOn: call.on, who: "me", money: "yes", email: "done", access: "out", others: ["details", "same", "twostep", "devices"], warned: true, contacts: { bank: call, recovery: call } };
const lost: PhoneRecord = { ...emptyPhone, startedOn: call.on, who: "me" };
const shared: PictureRecord = { ...emptyPicture, startedOn: call.on, talk: ["listened", "told"], kind: "sexual", pressure: "no", advice: "yes", covered: "yes", school: "yes", schoolKnows: "yes", contacts: { police: { on: call.on, ref: "CAD 1" }, school: call } };
const bullied: BullyingRecord = { ...emptyBullying, startedOn: call.on, talk: ["listened", "together"], keep: ["written", "messages"], app: ["reply", "report", "block"], crime: "yes", covered: "yes", school: "yes", nation: "wales", contacts: { police: { on: call.on, ref: "CAD 2" }, school: call } };

describe("a new danger asks again", () => {
  it("about a picture, even when the police already knew about something else", () => {
    const next = changedPicture(shared, { pressure: "yes" });
    expect([next.covered, next.schoolKnows]).toEqual([null, null]);
    expect(nextPicture(next, today).id).toBe("police-again");
    // The old reference stays until the adult answers, and then moves to the earlier calls.
    expect(next.contacts.police?.ref).toBe("CAD 1");
    expect(changedPicture(next, { covered: "no" }).earlierPolice).toEqual([{ on: call.on, ref: "CAD 1" }]);
    expect(changedPicture(next, { schoolKnows: "no" }).earlierSchool).toEqual([{ ...call, reviewOn: null }]);
    expect(nextPicture(changedPicture(next, { covered: "yes" }), today)).toMatchObject({ then: expect.arrayContaining([expect.objectContaining({ id: "school-knows" })]) });
  });
  it("about a picture that turns out to be sexual, or comes back", () => {
    expect(changedPicture({ ...shared, kind: "other", pressure: "yes", advice: null }, { kind: "sexual" }).covered).toBeNull();
    expect(changedPicture({ ...shared, down: "yes" }, { down: "no" })).toMatchObject({ covered: null, schoolKnows: null });
  });
  it("about bullying that starts again", () => {
    const again = changedBullying({ ...bullied, stopped: "yes" }, { stopped: "no" });
    expect(again.covered).toBeNull();
    expect(nextBullying(again, today).id).toBe("police-again");
    expect(changedBullying(bullied, { stopped: "yes" }).covered).toBe("yes");
  });
  it("whatever is answered in between", () => {
    const unsure = changedPicture({ ...shared, down: "yes" }, { down: null });
    expect(changedPicture(unsure, { down: "no" })).toMatchObject({ covered: null, schoolKnows: null });
    expect(changedBullying(changedBullying({ ...bullied, stopped: "yes" }, { stopped: null }), { stopped: "no" }).covered).toBeNull();
    const left: PictureRecord = { ...shared, left: true, contacts: { ...shared.contacts, removal: call } };
    expect(changedPicture(left, { left: false, down: "no" })).toMatchObject({ covered: null, schoolKnows: null, contacts: { police: { ref: "CAD 1" } } });
  });
  it("about a phone, when a card, a way in or a theft comes up after the bank was called", () => {
    const told: PhoneRecord = changedPhone({ ...lost, locked: "yes", kind: "lost", open: "no", card: "yes", apps: "no" }, { contacts: { bank: { ...call, ref: "BANK 1" }, network: call } });
    expect(told.bankKnows).toBe("yes");
    for (const next of [{ open: "yes" }, { apps: "yes" }, { kind: "stolen" }, { found: true, used: "yes" }] as Partial<PhoneRecord>[]) {
      const now = changedPhone(told, next);
      expect(nextPhone(now, today).id).toBe("bank-again");
      expect(nextPhone(changedPhone(now, { bankKnows: "yes" }), today).id).not.toMatch(/^bank/);
      const again = changedPhone(now, { bankKnows: "no" });
      expect(again.earlierBank).toEqual([{ ...call, ref: "BANK 1" }]);
      expect(nextPhone(again, today).id).toBe("bank");
    }
  });
  it("keeps the day agreed with the school with the talk it belongs to, and gives it back", () => {
    const agreed: PictureRecord = { ...shared, reviewOn: "2027-01-20", schoolKnows: null };
    const no = changedPicture(agreed, { schoolKnows: "no" });
    expect(no).toMatchObject({ reviewOn: null, earlierSchool: [{ ...call, reviewOn: "2027-01-20" }] });
    expect(changedPicture(no, sameSchool(no))).toMatchObject({ reviewOn: "2027-01-20", earlierSchool: [], schoolKnows: "yes", contacts: { school: call } });
  });
  it("never drops an earlier reference", () => {
    const calls = Array.from({ length: 12 }, (_, index) => ({ on: call.on, ref: `CAD ${index}` }));
    expect(changedPicture({ ...shared, covered: null, earlierPolice: calls }, { covered: "no" }).earlierPolice).toHaveLength(13);
  });
});

describe("a bank transfer refund, claimed on 5 January", () => {
  const over: PathRecord = { ...paid, checkIns: ["today", "week", "month"] };
  const complained: PathRecord = { ...over, contacts: { ...over.contacts, complaint: { on: "2027-01-15", ref: "" } } };
  it("is due by the rules' own day, whatever later day the bank gives for paying it (roll-31 Q03 J01-6)", () => {
    const agreed: PathRecord = { ...over, outcome: "agreed", arrivesOn: "2027-03-15" };
    expect(nextAction(agreed, "2027-01-12")).toMatchObject({ id: "wait-refund", on: "2027-01-12" });
    expect(nextAction(agreed, "2027-02-24")).toMatchObject({ id: "chase-refund", on: "2027-01-12" });
    // Agreeing usually ends a pause, so the outside limit may be weeks too late. Ask now, with that limit beside it (roll-61
    // Q01 J01-2): for the day if the bank gave none, or why, if its day is after the limit.
    for (const day of ["2027-01-20", "2027-02-22"]) {
      expect(nextAction({ ...agreed, arrivesOn: null, paused: true }, day)).toMatchObject({ id: "ask-refund", then: [{ id: "wait-refund", on: "2027-02-23" }] });
      expect(nextAction({ ...agreed, paused: true }, day)).toMatchObject({ id: "refund-late", on: null, then: [{ id: "wait-refund", on: "2027-02-23" }] });
    }
    const late = nextAction({ ...agreed, paused: true }, "2027-02-24");
    expect(late).toMatchObject({ id: "chase-refund", on: "2027-02-23" });
    expect(ids(late)).not.toContain("refund-late");
    expect(nextAction({ ...agreed, arrivesOn: "2027-01-29", paused: true }, "2027-01-20")).toMatchObject({ id: "wait-refund", on: "2027-01-29" });
    expect(nextAction({ ...agreed, arrivesOn: "2027-01-08" }, "2027-01-09")).toMatchObject({ id: "chase-refund", on: "2027-01-08" });
    // No day from the bank: ask for one, with the rules' day beside it.
    expect(nextAction({ ...agreed, arrivesOn: null }, today)).toMatchObject({ id: "ask-refund", then: [{ id: "wait-refund", on: "2027-01-12" }] });
    // Card refunds have no such rule.
    expect(nextAction({ ...agreed, payment: "card" }, "2027-02-24")).toMatchObject({ id: "wait-refund", on: "2027-03-15" });
  });
  it("keeps its usual day after a complaint, unless the bank paused it (roll-31 Q03 J01-6)", () => {
    expect(ids(nextAction(complained, "2027-01-20"))).toEqual(["chase-bank", "ask-complaint"]);
    expect(nextAction(complained, "2027-01-20").on).toBe("2027-01-12");
    expect(nextAction({ ...complained, paused: true }, "2027-01-20")).toMatchObject({ then: expect.arrayContaining([expect.objectContaining({ id: "wait-claim", on: "2027-02-23" })]) });
    expect(ids(nextAction({ ...complained, paused: true }, "2027-01-20"))).toContain("ask-date");
    expect(nextAction(complained, "2027-02-24")).toMatchObject({ id: "claim-late", on: "2027-02-23" });
  });
  it("never hides an earlier day behind the ombudsman's (roll-31 Q03 J01-7)", () => {
    for (const day of ["2027-01-12", "2027-02-22", "2027-02-23", "2027-02-24"]) {
      const next = nextAction({ ...complained, finalOn: "2027-01-15" }, day);
      const days = [next, ...(next.then ?? [])].map(({ on }) => on);
      expect(days).toContain(day === "2027-02-24" ? "2027-02-23" : "2027-01-12");
      expect(days).toContain("2027-07-15");
    }
  });
  it("keeps what the bank said when how it was paid is only corrected", () => {
    expect(changed({ ...over, payment: "card", promisedOn: "2027-01-20" }, { payment: "transfer" }).promisedOn).toBe("2027-01-20");
  });
});

it("keeps the shop's day when the company is only corrected", () => {
  const asked = changedSpending({ ...emptySpending, shop: "apple" }, { contacts: { refund: call } });
  const wrong = changedSpending({ ...asked, answerOn: "2027-01-15" }, { shop: "google" });
  expect(changedSpending(wrong, { askedShop: "google" }).answerOn).toBe("2027-01-15");
  expect(changedSpending(wrong, newRequest)).toMatchObject({ answerOn: null, contacts: {} });
});

describe("what must stay on show", () => {
  it("the report, beside every step of a hacked account", () => {
    expect(ids(nextAccount({ ...hacked, answerOn: "2027-01-08" }, today))).toEqual(["chase-service", "report"]);
    for (const record of [{ ...hacked, contacts: {} }, { ...hacked, email: null }, { ...hacked, access: null }, { ...hacked, contacts: { bank: call } }, { ...hacked, others: [] }, { ...hacked, warned: false }, hacked]) {
      expect(ids(nextAccount(record as AccountRecord, today))).toContain("report");
    }
    expect(ids(nextAccount({ ...hacked, answerOn: "2027-01-08", noReport: true }, today))).toEqual(["chase-service"]);
  });
  it("a missing card, even once the phone is back", () => {
    expect(nextPhone({ ...lost, found: true, card: "yes" }, today).id).toBe("bank");
    expect(ids(nextPhone({ ...lost, found: true, kind: "stolen" }, today))).toEqual(["bank", "back"]);
    expect(nextPhone({ ...lost, found: true }, today).id).toBe("back");
  });
  it("the insurer, for a phone that someone else used", () => {
    const back: PhoneRecord = { ...lost, found: true, used: "yes", kind: "lost", open: "no", card: "no", apps: "no", insured: "yes", bankKnows: "yes", contacts: { bank: call, network: call }, accounts: ["email", "device", "banking", "warn", "messages"] };
    expect(nextPhone(back, today).id).toBe("insurer");
    expect(nextPhone({ ...back, used: "no" }, today).id).toBe("tell-back");
  });
  it("a safe order on the first question, which leaves locking and the bank to the page behind it (roll-31 Q04 J01-1)", () => {
    for (const { text: words } of [START.money, START.phone, START.account]) expect(words).not.toMatch(/\block (it|the phone|this)|bank/i);
  });
  it("no bank instruction before the lines about a controlled screen and a held landline (roll-61 Q02 J01-1)", () => {
    expect(text(shown(money))).not.toContain(SHARED.threatsMoney);
  });
  it("urgent warnings before whatever they are about", () => {
    const report = text(step(shown(picture, { ...shared }), "picture-remove"));
    inOrder(report, BULLYING.police, "Report Remove");
    inOrder(text(step(shown(account, { money: "yes" }), "account-money")), SHARED.watched, SHARED.landline, ACCOUNT.bankNow);
    inOrder(text(step(shown(bullying, { ...bullied, stopped: "no" }), "bullying-school")), BULLYING.involved, COMPLAIN.wales);
    inOrder(text(step(shown(picture, shared), "picture-school")), BULLYING.involved, COMPLAIN.england);
    inOrder(text(step(shown(account), "account-report")), SHARED.ni101, ACCOUNT.close);
  });
});

it("refuses a card number run together with other digits", () => {
  for (const card of ["3782822463100051", "1378282246310005", "0424242424242424 2", "99378282246310005", "4242424242424242",
    // JCB and Diners Club, alone and with a digit more (roll-61 Q01 J01-4).
    "3566002020360505", "35660020203605051", "30569309025904", "305693090259041", "938520000023237",
    // Nineteen digits, alone and joined to an expiry date (roll-106 Q12 J01-3).
    "4000000000000000006", "4000 0000 0000 0000 00612/30", "12/30 4000 0000 0000 0000 006",
    // Maestro and JCB, of any length, with the expiry date after or before (roll-113 Q05 J01-1).
    "5018 0000 0000 0000 00712/30", "3528 0000 0000 0000 712/30", "12/305018 0000 0000 0000 007", "12/2030 3528 0000 0000 0000 7", "35280000000000007 1230 123", "12/305018 0000 0000 0000 007 123"]) expect(refProblem(card), card).toBe("card");
  for (const ref of ["CAD 1234 11/01/2027", "NFRC240112345678", "PB-2027-0111-9981", "123456789012"]) expect(refProblem(ref), ref).toBeNull();
});
