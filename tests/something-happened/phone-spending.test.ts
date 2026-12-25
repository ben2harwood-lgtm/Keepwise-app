import { describe, expect, it } from "vitest";
import { emptyPhone, nextPhone, parsePhone, phoneAnswered, phoneDone, type PhoneRecord } from "../../features/something-happened/logic/phone";
import {
  answerDate, changedSpending, emptySpending, nextSpending, parseSpending, spendingDone, type SpendingRecord,
} from "../../features/something-happened/logic/spending";

const on = (day: string) => ({ on: day, ref: "" });
const today = "2027-01-11";

describe("a lost or stolen phone", () => {
  const id = (record: PhoneRecord, day = today) => nextPhone(record, day).id;
  const safe: PhoneRecord = {
    ...emptyPhone, startedOn: today, locked: true, open: "no", kind: "lost", card: "no", contacts: { network: on(today) }, accounts: ["email", "device", "banking", "messages"],
    insured: "no",
  };
  it("locks it, asks if anyone could get in, then calls the network", () => {
    expect(id(emptyPhone)).toBe("lock");
    expect(id({ ...emptyPhone, locked: true })).toBe("open");
    expect(id({ ...emptyPhone, locked: true, open: "no" })).toBe("open");
    expect(id({ ...emptyPhone, locked: true, open: "no", kind: "lost" })).toBe("card");
    expect(id({ ...emptyPhone, locked: true, open: "no", kind: "lost", card: "no" })).toBe("network");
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
    const back: PhoneRecord = { ...safe, card: "yes", found: true };
    expect(id(back)).toBe("bank");
    expect(phoneDone(back, "after")).toBe(false);
    expect(id({ ...called, found: true })).toBe("finished");
    expect(phoneDone({ ...called, found: true }, "after")).toBe(true);
    expect(id({ ...called, card: null, accounts: [] })).toBe("accounts");
    // A lost, locked phone that comes back needs nothing more, once they've said there was no card with it.
    expect(id({ ...safe, card: null, found: true })).toBe("card");
    expect(phoneDone({ ...safe, card: null, checkIns: [], found: true }, "after")).toBe(false);
    expect(id({ ...safe, found: true })).toBe("finished");
  });
  it("puts the bank first as soon as someone could be inside the phone", () => {
    expect(id({ ...emptyPhone, open: "yes" })).toBe("lock");
    expect(id({ ...emptyPhone, locked: true, open: "yes" })).toBe("bank");
    expect(phoneDone({ ...safe, open: "yes" }, "money")).toBe(false);
    // A theft is a call to the bank before the network, locked or not.
    expect(id({ ...emptyPhone, locked: true, open: "no", kind: "stolen" })).toBe("bank");
    expect(id({ ...emptyPhone, locked: true, kind: "stolen" })).toBe("bank");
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
      expect(id({ ...emptyPhone, ...record })).toBe("open");
      expect(phoneDone({ ...emptyPhone, ...record }, "after")).toBe(false);
    }
    expect(id({ ...emptyPhone, found: true, kind: "stolen" })).toBe("bank");
    expect(id({ ...emptyPhone, found: true, kind: "lost", open: "no", card: "no" })).toBe("finished");
    expect(phoneDone({ ...emptyPhone, found: true, kind: "lost", open: "no", card: "no" }, "after")).toBe(true);
  });
  it("never lets a SIM that hasn't come hold up the police, the insurer or a check-in", () => {
    const noSim: PhoneRecord = { ...safe, kind: "stolen", insured: null, accounts: ["email", "device", "banking"], contacts: { network: on(today), bank: on(today) } };
    expect(id(noSim)).toBe("police");
    const told: PhoneRecord = { ...noSim, contacts: { ...noSim.contacts, police: on(today) } };
    expect(id(told)).toBe("insured");
    expect(id({ ...told, insured: "yes" })).toBe("insurer");
    expect(nextPhone({ ...told, insured: "no" }, today)).toEqual({ id: "sim", step: "accounts", on: null });
    expect(id({ ...told, insured: "no" }, "2027-01-18")).toBe("check-in");
    expect(id({ ...told, insured: "no", checkIns: ["week", "month"] }, "2027-02-20")).toBe("sim");
    expect(phoneDone(told, "accounts")).toBe(false);
    expect(id({ ...noSim, accounts: ["email"] })).toBe("accounts");
    // Someone else had this one, so all four checks come before it's finished.
    expect(id({ ...told, found: true })).toBe("accounts");
  });
  it("still asks for the bank and accounts when a stolen or open phone comes back", () => {
    const back: PhoneRecord = { ...emptyPhone, open: "yes", kind: "stolen", found: true };
    expect(id(back)).toBe("bank");
    expect(phoneDone(back, "after")).toBe(false);
    expect(id({ ...back, contacts: { bank: on(today) } })).toBe("accounts");
    expect(id({ ...back, contacts: { bank: on(today) }, accounts: safe.accounts })).toBe("finished");
  });
  it("refuses a record with a phone number in it", () => {
    expect(parsePhone(safe)).toEqual(safe);
    expect(parsePhone({ ...safe, number: "07700 900000" })).toBeNull();
  });
});

describe("a child has spent money without asking", () => {
  const id = (record: SpendingRecord, day = today) => nextSpending(record, day).id;
  const asked: SpendingRecord = {
    ...emptySpending, startedOn: today, stop: ["card", "approval"], shop: "apple", contacts: { refund: on(today) }, talk: ["listened", "agreed"],
  };
  it("stops more being spent before anything else, then finds the shop", () => {
    expect(id(emptySpending)).toBe("stop");
    expect(id({ ...asked, shop: null, contacts: {} })).toBe("shop");
    expect(id({ ...asked, contacts: {} })).toBe("refund");
  });
  it("uses the shop's own day, then a published one, then a week that it says is ours", () => {
    expect(answerDate(asked)).toEqual({ on: "2027-01-13", from: "published" });
    expect(answerDate({ ...asked, shop: "google" })?.on).toBe("2027-01-15");
    expect(answerDate({ ...asked, shop: "xbox" })).toEqual({ on: "2027-01-18", from: "us" });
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
