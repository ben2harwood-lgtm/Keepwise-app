import "./full-version";
import { describe, expect, it } from "vitest";
import { changedPhone, emptyPhone, nextPhone, parsePhone, phoneAnswered, phoneDone, type PhoneRecord } from "../../features/something-happened/logic/phone";
import {
  answerDate, changedSpending, emptySpending, newRequest, nextSpending, parseSpending, spendingDone, type SpendingRecord,
} from "../../features/something-happened/logic/spending";

const on = (day: string) => ({ on: day, ref: "" });
const today = "2027-01-11";

describe("a lost or stolen phone", () => {
  const id = (record: PhoneRecord, day = today) => nextPhone(record, day).id;
  const safe: PhoneRecord = {
    ...emptyPhone, startedOn: today, locked: "yes", open: "no", kind: "lost", card: "no", apps: "no", contacts: { network: on(today) }, accounts: ["email", "device", "banking", "warn", "messages"],
    insured: "no",
  };
  it("locks it, asks if anyone could get in, then calls the network", () => {
    expect(id(emptyPhone)).toBe("lock");
    expect(id({ ...emptyPhone, locked: "yes" })).toBe("open");
    expect(id({ ...emptyPhone, locked: "yes", open: "no" })).toBe("open");
    expect(id({ ...emptyPhone, locked: "yes", open: "no", kind: "lost" })).toBe("card");
    expect(id({ ...emptyPhone, locked: "yes", open: "no", kind: "lost", card: "no", apps: "no" })).toBe("network");
  });
  it("never finishes the money step until it knows about a bank card, and calls the bank if there was one", () => {
    expect(phoneDone({ ...safe, card: null }, "money")).toBe(false);
    expect(id({ ...safe, card: null })).toBe("card");
    expect(id({ ...safe, card: "yes" })).toBe("bank");
    expect(phoneDone({ ...safe, card: "yes" }, "money")).toBe(false);
    const called: PhoneRecord = { ...safe, card: "yes", contacts: { ...safe.contacts, bank: on(today) } };
    expect(phoneDone(called, "money") && !phoneAnswered(called, "money")).toBe(true);
    // Answers alone finish it, so the page doesn't say the adult marked it.
    expect(phoneDone(safe, "money") && phoneAnswered(safe, "money")).toBe(true);
    // The phone coming back doesn't mean the card did.
    const back: PhoneRecord = { ...safe, card: "yes", found: true, used: "no" };
    expect(id(back)).toBe("bank");
    expect(phoneDone(back, "after")).toBe(false);
    expect(id({ ...called, found: true, used: "no", told: true })).toBe("finished");
    expect(phoneDone({ ...called, found: true, used: "no", told: true }, "after")).toBe(true);
    expect(id({ ...called, card: null, accounts: [] })).toBe("accounts");
    // A lost, locked phone that comes back needs nothing more, once they've said there was no card with it.
    expect(id({ ...safe, card: null, found: true, used: "no" })).toBe("card");
    expect(phoneDone({ ...safe, card: null, checkIns: [], found: true }, "after")).toBe(false);
    expect(id({ ...safe, found: true, used: "no", told: true })).toBe("finished");
  });
  it("puts the bank first as soon as someone could be inside the phone", () => {
    expect(id({ ...emptyPhone, open: "yes" })).toBe("lock");
    expect(id({ ...emptyPhone, locked: "yes", open: "yes" })).toBe("bank");
    expect(phoneDone({ ...safe, open: "yes" }, "money")).toBe(false);
    // A theft is a call to the bank before the network, locked or not.
    expect(id({ ...emptyPhone, locked: "yes", open: "no", kind: "stolen" })).toBe("bank");
    expect(id({ ...emptyPhone, locked: "yes", kind: "stolen" })).toBe("bank");
  });
  it("goes on to accounts, the police only if stolen, and the insurer", () => {
    expect(id({ ...safe, accounts: [] })).toBe("accounts");
    expect(id({ ...safe, kind: "stolen" })).toBe("bank");
    expect(id({ ...safe, kind: "stolen", contacts: { ...safe.contacts, bank: on(today) } })).toBe("police");
    expect(id({ ...safe, insured: null })).toBe("insured");
    expect(id({ ...safe, insured: "yes" })).toBe("insurer");
  });
  it("looks again in a week and a month, and ends at once if the phone is back", () => {
    expect(nextPhone(safe, today)).toEqual({ id: "check-in", step: "after", on: "2027-01-18" });
    expect(id({ ...safe, checkIns: ["week", "month"] })).toBe("finished");
  });
  it("asks who could have used it before it finishes for a phone that's back", () => {
    for (const record of [{ found: true }, { found: true, kind: "lost" }, { found: true, open: "no" }] as const) {
      expect(id({ ...emptyPhone, ...record })).toBe("back");
      expect(phoneDone({ ...emptyPhone, ...record }, "after")).toBe(false);
    }
    // Someone may have used it, however it was lost: bank, accounts, police if stolen, then whoever was told.
    const usedIt: PhoneRecord = { ...safe, found: true, used: "yes", accounts: [] };
    expect(id(usedIt)).toBe("bank");
    const called: PhoneRecord = { ...usedIt, contacts: { ...safe.contacts, bank: on(today) } };
    expect(id(called)).toBe("accounts");
    expect(id({ ...called, accounts: ["email", "device", "banking", "warn"] })).toBe("tell-back");
    expect(id({ ...called, accounts: ["email", "device", "banking", "warn"], kind: "stolen" })).toBe("police");
    expect(id({ ...emptyPhone, found: true, used: "no", kind: "lost", open: "no", card: "no" })).toBe("finished");
    expect(phoneDone({ ...emptyPhone, found: true, used: "no", kind: "lost", open: "no", card: "no" }, "after")).toBe(true);
    // Lost again: the old answers don't carry over.
    expect(changedPhone({ ...called, told: true }, { found: false })).toMatchObject({ used: null, told: false });
  });
  it("calls the bank before locking when a card was with it, and goes on when the phone can't be locked", () => {
    expect(id({ ...emptyPhone, card: "yes" })).toBe("bank");
    expect(id({ ...safe, locked: "cant", accounts: [] })).toBe("accounts");
    expect(phoneDone({ ...safe, locked: "cant" }, "lock")).toBe(true);
  });
  it("lets the rest go on while a code or SIM is on its way, without calling the accounts done", () => {
    const held: PhoneRecord = { ...safe, kind: "stolen", accounts: [], waiting: true, contacts: { network: on(today), bank: on(today) } };
    expect(id(held)).toBe("police");
    expect(phoneDone(held, "accounts")).toBe(false);
    expect(id({ ...held, insured: "no", contacts: { ...held.contacts, police: on(today) } })).toBe("sim");
  });
  it("calls the bank about a locked, lost phone with banking apps on it, but not once it's back unused", () => {
    expect(id({ ...safe, apps: null })).toBe("card");
    expect(id({ ...safe, apps: "yes" })).toBe("bank");
    expect(phoneDone({ ...safe, apps: "yes" }, "money")).toBe(false);
    expect(id({ ...safe, apps: "yes", found: true, used: "no", told: true })).toBe("finished");
    expect(id({ ...safe, apps: "yes", found: true, used: "yes" })).toBe("bank");
    // Locking is quick, so apps alone don't jump ahead of it.
    expect(id({ ...emptyPhone, apps: "yes" })).toBe("lock");
  });
  it("starts the check-ins again when it's about someone else's phone", () => {
    const mine: PhoneRecord = { ...safe, who: "me", checkIns: ["week"] };
    const theirs = changedPhone(mine, { who: "child" });
    expect(theirs).toEqual({ ...emptyPhone, who: "child", before: [mine] });
    expect(changedPhone(theirs, { who: "me" })).toEqual(mine);
  });
  it("never lets a SIM that hasn't come hold up the police, the insurer or a check-in", () => {
    const noSim: PhoneRecord = { ...safe, kind: "stolen", insured: null, accounts: ["email", "device", "banking", "warn"], contacts: { network: on(today), bank: on(today) } };
    expect(id(noSim)).toBe("police");
    const told: PhoneRecord = { ...noSim, contacts: { ...noSim.contacts, police: on(today) } };
    expect(id(told)).toBe("insured");
    expect(id({ ...told, insured: "yes" })).toBe("insurer");
    expect(nextPhone({ ...told, insured: "no" }, today)).toEqual({ id: "sim", step: "accounts", on: null });
    expect(id({ ...told, insured: "no" }, "2027-01-18")).toBe("check-in");
    expect(id({ ...told, insured: "no", checkIns: ["week", "month"] }, "2027-02-20")).toBe("sim");
    expect(phoneDone(told, "accounts")).toBe(false);
    // Accounts still to do never hide the police call after a theft.
    expect(nextPhone({ ...noSim, accounts: ["email"] }, today)).toMatchObject({ id: "accounts", then: [{ id: "police" }] });
    // Having the phone back says nothing about who has its number, or about cover for the theft.
    expect(id({ ...told, found: true, used: "yes", told: true })).toBe("insured");
    expect(id({ ...told, insured: "yes", found: true, used: "yes", told: true })).toBe("insurer");
    expect(id({ ...told, insured: "no", found: true, used: "yes", told: true })).toBe("sim");
  });
  it("still asks for the bank and accounts when a stolen or open phone comes back", () => {
    const back: PhoneRecord = { ...emptyPhone, open: "yes", kind: "stolen", found: true, used: "yes", insured: "no" };
    expect(id(back)).toBe("bank");
    expect(phoneDone(back, "after")).toBe(false);
    expect(id({ ...back, contacts: { bank: on(today) } })).toBe("network");
    // It could have been used, so whether it was stolen still matters.
    expect(id({ ...back, kind: null, contacts: { bank: on(today) } })).toBe("open");
    expect(id({ ...back, contacts: { bank: on(today), network: on(today) } })).toBe("accounts");
    expect(id({ ...back, contacts: { bank: on(today), network: on(today) }, accounts: safe.accounts })).toBe("police");
    expect(id({ ...back, contacts: { bank: on(today), network: on(today), police: on(today) }, accounts: safe.accounts })).toBe("tell-back");
    expect(id({ ...back, contacts: { bank: on(today), network: on(today), police: on(today) }, accounts: safe.accounts, told: true })).toBe("finished");
  });
  it("refuses a record with a phone number in it", () => {
    expect(parsePhone(safe)).toEqual(safe);
    expect(parsePhone({ ...safe, number: "07700 900000" })).toBeNull();
  });
});

describe("a child has spent money without asking", () => {
  const id = (record: SpendingRecord, day = today) => nextSpending(record, day).id;
  const asked: SpendingRecord = {
    ...emptySpending, startedOn: today, stop: ["card", "approval"], shop: "apple", askedShop: "apple", contacts: { refund: on(today) }, talk: ["listened", "agreed"],
  };
  it("stops more being spent before anything else, then finds the shop", () => {
    expect(id(emptySpending)).toBe("stop");
    expect(id({ ...asked, shop: null, contacts: {} })).toBe("shop");
    expect(id({ ...asked, contacts: {} })).toBe("refund");
  });
  it("uses the shop's own day, then a published one, then a week that it says is ours", () => {
    expect(answerDate(asked)).toEqual({ on: "2027-01-13", from: "published" });
    expect(answerDate({ ...asked, askedShop: "google" })?.on).toBe("2027-01-15");
    expect(answerDate({ ...asked, askedShop: "xbox" })).toEqual({ on: "2027-01-18", from: "us" });
    expect(answerDate({ ...asked, answerOn: "2027-01-20" })).toEqual({ on: "2027-01-20", from: "shop" });
  });
  it("waits, chases, and offers a second try after a no", () => {
    expect(id(asked, "2027-01-13")).toBe("wait-answer");
    expect(id(asked, "2027-01-14")).toBe("chase-answer");
    const no: SpendingRecord = { ...asked, outcome: "refused" };
    expect(id(no)).toBe("again");
    const again = changedSpending(no, { contacts: { ...no.contacts, again: on("2027-01-14") } });
    expect(again).toMatchObject({ outcome: null, answerOn: null });
    expect(answerDate(again)).toEqual({ on: "2027-01-21", from: "us" });
    expect(id({ ...again, checkIns: ["week"] }, "2027-01-20")).toBe("wait-answer");
    expect(id({ ...again, outcome: "refused" })).toBe("decide");
    // A second no doesn't trap them: they can end it.
    expect(id({ ...again, outcome: "refused", settled: true })).toBe("check-in");
  });
  it("keeps the first shop's dates and references until the adult says what changed", () => {
    const first: SpendingRecord = { ...asked, contacts: { refund: { on: today, ref: "A1" }, again: on("2027-01-14") }, outcome: "refused", answerOn: "2027-01-20" };
    const picked = changedSpending(first, { shop: "google" });
    expect(picked).toEqual({ ...first, shop: "google" });
    // The wrong company was picked, but it's the same request.
    expect(changedSpending(picked, { askedShop: "google" })).toMatchObject({ contacts: first.contacts, outcome: "refused", answerOn: null });
    // A new request to the other company starts again.
    const fresh = changedSpending({ ...picked, settled: true }, newRequest);
    expect(fresh).toMatchObject({ shop: "google", askedShop: null, contacts: {}, outcome: null, answerOn: null, arrivesOn: null, settled: false });
    // Even one made on the same day, with no reference.
    expect(changedSpending(fresh, { contacts: { refund: on(today) } })).toMatchObject({ askedShop: "google", contacts: { refund: on(today) }, outcome: null });
    // Correcting a date for the same shop loses nothing.
    expect(changedSpending(first, { contacts: { ...first.contacts, refund: on("2027-01-10") } })).toMatchObject({ outcome: "refused", answerOn: "2027-01-20" });
  });
  it("isn't finished until an agreed refund arrives, or the adult ends it", () => {
    const agreed: SpendingRecord = { ...asked, outcome: "agreed", checkIns: ["week", "month"] };
    expect(id(agreed)).toBe("ask-refund");
    expect(spendingDone(agreed, "answer")).toBe(false);
    expect(id({ ...agreed, arrivesOn: "2027-02-01" }, "2027-02-01")).toBe("wait-refund");
    expect(nextSpending({ ...agreed, arrivesOn: "2027-02-01" }, "2027-02-02")).toMatchObject({ id: "chase-refund", on: "2027-02-01" });
    expect(id({ ...agreed, outcome: "all" })).toBe("finished");
    expect(id({ ...agreed, settled: true })).toBe("finished");
  });
  it("opens the money part again for a new request, and shows a passed day beside an unticked box", () => {
    expect(changedSpending({ ...asked, settled: true }, { contacts: { ...asked.contacts, again: on("2027-01-14") } }).settled).toBe(false);
    expect(changedSpending({ ...asked, contacts: {}, settled: true }, { contacts: asked.contacts }).settled).toBe(false);
    expect(nextSpending({ ...asked, stop: [] }, "2027-01-20")).toMatchObject({ id: "stop", then: [{ id: "chase-answer", on: "2027-01-13" }, { id: "check-in", on: "2027-01-18" }] });
    expect(nextSpending({ ...asked, talk: [], outcome: "all" }, "2027-01-20")).toMatchObject({ id: "child", then: [{ id: "check-in" }] });
  });
  it("lets an adult leave the money and still talk with the child", () => {
    const left: SpendingRecord = { ...asked, contacts: {}, settled: true, talk: [] };
    expect(id(left)).toBe("child");
    expect(spendingDone(left, "answer")).toBe(true);
    expect(id({ ...left, talk: ["listened", "agreed"], checkIns: ["week", "month"] })).toBe("finished");
  });
  it("refuses a record with an amount in it", () => {
    expect(parseSpending(asked)).toEqual(asked);
    expect(parseSpending({ ...asked, amount: 180 })).toBeNull();
  });
});
