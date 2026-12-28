import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { openProblem } from "../../features/something-happened/open";
import { SWITCHES } from "../../features/something-happened/switches";
import { changedAccount, emptyAccount, nextAccount, type AccountRecord } from "../../features/something-happened/logic/account";
import { changedBullying, emptyBullying, nextBullying, type BullyingRecord } from "../../features/something-happened/logic/bullying";
import { nextAction, bankDate, lastBankDate, ombudsmanDate } from "../../features/something-happened/logic/path";
import { changedPhone, emptyPhone, nextPhone, type PhoneRecord } from "../../features/something-happened/logic/phone";
import { changedPicture, emptyPicture, nextPicture, type PictureRecord } from "../../features/something-happened/logic/picture";
import { changed, emptyRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { refProblem, type Next } from "../../features/something-happened/logic/shared";
import { emptySpending, nextSpending, type SpendingRecord } from "../../features/something-happened/logic/spending";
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

/** The version members get first: nothing kept, one plan at a time, no day worked out (switches.ts). */
const today = "2027-01-11", call = { on: "2027-01-05", ref: "" };
const ids = (step: Next<string, string>) => [step.id, ...(step.then ?? []).map(({ id }) => id)];
const shown = (plan: unknown, record: object = {}) => renderToStaticMarkup(createElement(Path as never, { plan, day: today, initial: { ...(plan as { empty: object }).empty, ...record } } as never));
const text = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const step = (html: string, id: string) => { const from = html.indexOf(`<div id="${id}"`); return html.slice(from, html.indexOf("</li><li", from)); };
const inOrder = (page: string, ...lines: string[]) => { const at = lines.map((line) => page.indexOf(line)); expect(at).not.toContain(-1); expect(at).toEqual([...at].sort((a, b) => a - b)); };

const paid: PathRecord = { ...emptyRecord, startedOn: call.on, who: "me", payment: "transfer", contacts: { bank: call, report: call }, secure: ["password", "code", "card", "device"], keep: ["messages", "numbers", "payment"] };
const hacked: AccountRecord = { ...emptyAccount, startedOn: call.on, who: "me", money: "yes", email: "done", access: "out", others: ["details", "same", "twostep", "devices"], warned: true, contacts: { bank: call, recovery: call } };
const lost: PhoneRecord = { ...emptyPhone, startedOn: call.on, who: "me" };
const shared: PictureRecord = { ...emptyPicture, startedOn: call.on, talk: ["listened", "told"], kind: "sexual", pressure: "no", advice: "yes", covered: "yes", school: "yes", schoolKnows: "yes", contacts: { police: { on: call.on, ref: "CAD 1" }, school: call } };
const bullied: BullyingRecord = { ...emptyBullying, startedOn: call.on, talk: ["listened", "together"], keep: ["written", "messages"], app: ["reply", "report", "block"], crime: "yes", covered: "yes", school: "yes", nation: "wales", contacts: { police: { on: call.on, ref: "CAD 2" }, school: call } };

describe("the opening version", () => {
  it("has all three switches off", () => expect(SWITCHES).toEqual({ keep: false, people: false, dates: false }));

  it("never puts anything on the dashboard, whatever is stored", () => expect(openProblem(today)).toBeNull());

  it("shows no day except one the adult was given or gave", () => {
    const pages: [unknown, object][] = [
      [money, paid], [money, { ...paid, outcome: "refused", contacts: { ...paid.contacts, complaint: call }, finalOn: call.on }], [money, { ...paid, noBank: true, contacts: {} }],
      [phone, { ...lost, kind: "stolen" }], [account, hacked], [picture, { ...shared, contacts: { ...shared.contacts, removal: call } }], [bullying, bullied], [bullying, { ...bullied, school: "no" }],
      [spending, { startedOn: call.on, shop: "apple", askedShop: "apple", contacts: { refund: call } }],
    ];
    for (const [plan, record] of pages) {
      const html = shown(plan, record);
      const days = [...html.matchAll(/<time dateTime="([^"]*)"|\b(\d{1,2} (?:January|February|March|July) 2027)/g)].map((found) => found[1] ?? found[2]);
      expect([...new Set(days)].filter((day) => !["2027-01-05", "5 January 2027", "11 January 2027"].includes(day))).toEqual([]);
      // Later check-ins are words to read, never a box that can't be ticked.
      expect(html).not.toMatch(/type="checkbox"[^>]*disabled/);
      expect(text(html)).not.toMatch(/We suggest(ed)? three days|we've suggested a week|We estimate/);
    }
    expect([bankDate(paid), lastBankDate(paid), ombudsmanDate({ ...paid, finalOn: call.on })]).toEqual([null, null, null]);
  });
  it("gives each rule in words instead", () => {
    const bank = text(shown(money, paid));
    expect(bank).toContain("within 5 working days of your claim");
    expect(bank).toContain("within 35 working days");
    expect(text(shown(money, { ...paid, outcome: "refused", contacts: { ...paid.contacts, complaint: call }, finalOn: call.on }))).toContain("Send your complaint within 6 months of the date on the bank's final response.");
    expect(text(shown(money, { ...paid, checkIns: ["today"], promisedOn: "2027-03-15" }))).toContain("the rules may mean it has to be sooner");
    expect(text(shown(money, { ...paid, checkIns: ["today"], outcome: "agreed", arrivesOn: "2027-03-15" }))).toContain("the rules may mean it has to be sooner");
  });
  it("shows the day the adult was given, and chases it once it has passed", () => {
    expect(nextAction({ ...paid, checkIns: ["today"], promisedOn: "2027-01-12" }, today)).toMatchObject({ id: "wait-bank", on: "2027-01-12" });
    expect(nextAction({ ...paid, promisedOn: "2027-01-08" }, today)).toMatchObject({ id: "chase-bank", on: "2027-01-08" });
    expect(nextAction({ ...paid, checkIns: ["today"] }, today).id).toBe("ask-date");
    expect(nextBullying({ ...bullied, reviewOn: "2027-01-11" }, today).id).toBe("review-school");
    expect(nextBullying(bullied, today).id).toBe("ask-school");
    expect(nextPicture({ ...shared, reviewOn: "2027-01-11", contacts: { ...shared.contacts, removal: call }, down: "yes" }, today).id).toBe("review-school");
  });
  it("reaches an end in one sitting, and says what comes later", () => {
    const ends: [unknown, object, Next<string, string>][] = [
      [money, { ...paid, outcome: "refunded", checkIns: ["today"] }, nextAction({ ...paid, outcome: "refunded", checkIns: ["today"] }, today)],
      [spending, { ...emptySpending, startedOn: call.on, stop: ["card", "approval"], talk: ["listened", "agreed"], outcome: "all", contacts: { refund: call } }, nextSpending({ ...emptySpending, startedOn: call.on, stop: ["card", "approval"], talk: ["listened", "agreed"], outcome: "all", contacts: { refund: call } } as SpendingRecord, today)],
      [account, { ...hacked, access: "back", lock: ["password", "signout"], noReport: true }, nextAccount({ ...hacked, access: "back", lock: ["password", "signout"], noReport: true }, today)],
    ];
    for (const [plan, record, next] of ends) {
      expect(next.id).toBe("finished");
      const page = text(shown(plan, record));
      expect(page).toContain("That's everything for now");
      expect(page).not.toContain("Nothing left to do");
    }
    expect(text(shown(picture, { ...shared, advice: "no", contacts: { removal: call }, down: "yes", school: "no", checkIns: ["today"] }))).toContain("That's everything for now");
    // Nothing later is ever marked done from the start.
    for (const plan of [phone, account, spending]) expect(text(shown(plan))).not.toContain("Marked complete by you");
  });
  it("starts blank for a different person", () => {
    const { who: _, startedOn: __, ...rest } = changed(paid, { who: "child" });
    expect(rest).toEqual((({ who: _w, startedOn: _s, ...empty }) => empty)(emptyRecord));
    expect(changedPhone({ ...lost, kind: "stolen" }, { who: "child" })).toEqual({ ...emptyPhone, who: "child" });
    expect(changedAccount(hacked, { who: "child" })).toEqual({ ...emptyAccount, who: "child" });
  });
  it("says nothing here is kept, and offers no way to keep it", () => {
    for (const plan of [money, phone, account, bullying, picture, spending]) {
      const page = text(shown(plan, { startedOn: call.on }));
      expect(page).toContain("This page clears if you close, reload or leave it");
      expect(page).not.toMatch(/Keep this on this device|Open the kept record|unless you choose to keep it|Delete this record/);
      expect(page).toContain("Clear everything on this page");
    }
  });
});

describe("a new danger asks again", () => {
  it("about a picture, even when the police already knew about something else", () => {
    const next = changedPicture(shared, { pressure: "yes" });
    expect([next.covered, next.schoolKnows]).toEqual([null, null]);
    expect(nextPicture(next, today).id).toBe("police-again");
    // The old reference stays until the adult answers, and then moves to the earlier calls.
    expect(next.contacts.police?.ref).toBe("CAD 1");
    expect(changedPicture(next, { covered: "no" }).earlierPolice).toEqual([{ on: call.on, ref: "CAD 1" }]);
    expect(changedPicture(next, { schoolKnows: "no" }).earlierSchool).toEqual([call]);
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
  it("never drops an earlier reference", () => {
    const calls = Array.from({ length: 12 }, (_, index) => ({ on: call.on, ref: `CAD ${index}` }));
    expect(changedPicture({ ...shared, covered: null, earlierPolice: calls }, { covered: "no" }).earlierPolice).toHaveLength(13);
  });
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
    const back: PhoneRecord = { ...lost, found: true, used: "yes", kind: "lost", open: "no", card: "no", apps: "no", insured: "yes", contacts: { bank: call, network: call }, accounts: ["email", "device", "banking", "warn", "messages"] };
    expect(nextPhone(back, today).id).toBe("insurer");
    expect(nextPhone({ ...back, used: "no" }, today).id).toBe("tell-back");
  });
  it("urgent warnings before whatever they are about", () => {
    const report = text(step(shown(picture, { ...shared }), "picture-remove"));
    inOrder(report, BULLYING.police, "Report Remove");
    inOrder(text(step(shown(account, { money: "yes" }), "account-money")), SHARED.watched, SHARED.landline, SHARED.thenBank);
    inOrder(text(step(shown(bullying, { ...bullied, stopped: "no" }), "bullying-school")), BULLYING.involved, COMPLAIN.wales);
    inOrder(text(step(shown(picture, shared), "picture-school")), BULLYING.involved, COMPLAIN.england);
    inOrder(text(step(shown(account), "account-report")), SHARED.ni101, ACCOUNT.close);
  });
});

it("refuses a card number run together with other digits", () => {
  for (const card of ["3782822463100051", "1378282246310005", "0424242424242424 2", "99378282246310005", "4242424242424242"]) expect(refProblem(card), card).toBe("card");
  for (const ref of ["CAD 1234 11/01/2027", "NFRC240112345678", "PB-2027-0111-9981", "123456789012"]) expect(refProblem(ref), ref).toBeNull();
});
