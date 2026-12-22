import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { manifest } from "../../features/something-happened/manifest";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { addMonths, addWorkingDays } from "../../features/something-happened/logic/days";
import { bankDate, checkInDate, lastBankDate, nextAction, ombudsmanDate, stepDone } from "../../features/something-happened/logic/path";
import { emptyRecord, makeContact, refProblem, type PathRecord } from "../../features/something-happened/logic/record";
import { APPROVED, NEW } from "../../features/something-happened/words";

const called = { on: "2027-01-11", ref: "AB 123" };
const firstDay: PathRecord = {
  ...emptyRecord, contacts: { bank: called, report: called }, secure: ["password", "code", "card"], keep: ["messages", "numbers", "payment"],
};
const waiting: PathRecord = { ...firstDay, payment: "transfer", who: "child", checkIns: ["today"] };

describe("working days", () => {
  it("skips weekends and a holiday in any UK nation", () => {
    expect(addWorkingDays("2027-01-11", 5)).toBe("2027-01-18");
    // 29, 30 and 31 December, then 5 and 6 January: 4 January is a holiday in Scotland.
    expect(addWorkingDays("2026-12-24", 5)).toBe("2027-01-06");
    // 12 July is a holiday in Northern Ireland only.
    expect(addWorkingDays("2027-07-09", 1)).toBe("2027-07-13");
  });
  it("gives no date outside the years it holds holidays for", () => {
    expect(addWorkingDays("2028-12-28", 5)).toBeNull();
    expect(addWorkingDays("2025-01-02", 5)).toBeNull();
    expect(addWorkingDays("", 5)).toBeNull();
  });
  it("counts months to the last day of a shorter month", () => {
    expect(addMonths("2027-08-31", 6)).toBe("2028-02-29");
    expect(addMonths("2027-01-15", 6)).toBe("2027-07-15");
  });
});

describe("what to do next", () => {
  const id = (record: PathRecord, today: string) => nextAction(record, today).id;

  it("always starts with the bank, whatever else is ticked", () => {
    expect(id(emptyRecord, "2027-01-11")).toBe("bank");
    expect(id({ ...waiting, contacts: { report: called } }, "2027-01-11")).toBe("bank");
    // The date is unknown until the browser has loaded.
    expect(id(emptyRecord, "")).toBe("bank");
  });
  it("waits up to and including the bank's date, then chases", () => {
    expect(bankDate(waiting)).toEqual({ on: "2027-01-18", from: "rules" });
    expect(lastBankDate(waiting)).toBe("2027-03-01");
    const seen: PathRecord = { ...waiting, checkIns: ["today", "week"] };
    expect(id(seen, "2027-01-18")).toBe("wait-bank");
    expect(id(seen, "2027-01-19")).toBe("chase-bank");
  });
  it("uses the bank's own date instead of a counted one", () => {
    const promised: PathRecord = { ...waiting, promisedOn: "2027-01-29", checkIns: ["today", "week"] };
    expect(bankDate(promised)).toEqual({ on: "2027-01-29", from: "bank" });
    expect(id(promised, "2027-01-19")).toBe("wait-bank");
  });
  it("invents no date for a payment without a fixed limit", () => {
    for (const payment of ["card", "other"] as const) {
      expect(bankDate({ ...waiting, payment })).toBeNull();
      expect(id({ ...waiting, payment }, "2027-01-12")).toBe("ask-date");
    }
    expect(bankDate({ ...waiting, payment: "not-agreed" })?.on).toBe("2027-01-12");
  });
  it("goes from a refusal to a complaint, the ombudsman and the late case", () => {
    const refused: PathRecord = { ...waiting, outcome: "refused", checkIns: ["today", "week", "month"] };
    expect(id(refused, "2027-01-20")).toBe("complain");
    const complained: PathRecord = { ...refused, contacts: { ...refused.contacts, complaint: { on: "2027-01-20", ref: "" } } };
    expect(nextAction(complained, "2027-01-21")).toEqual({ id: "wait-complaint", step: "chase", on: "2027-02-10" });
    expect(id(complained, "2027-02-11")).toBe("chase-complaint");
    const answered: PathRecord = { ...complained, finalOn: "2027-02-09" };
    expect(ombudsmanDate(answered)).toBe("2027-08-09");
    expect(id(answered, "2027-02-11")).toBe("ombudsman");
    expect(id(answered, "2027-08-10")).toBe("ombudsman-late");
    expect(id({ ...answered, settled: true }, "2027-02-11")).toBe("finished");
  });
  it("puts a check-in that is due ahead of waiting, and is not finished until all are done", () => {
    expect(checkInDate(waiting, "week")).toBe("2027-01-18");
    expect(id({ ...waiting, checkIns: [] }, "2027-01-11")).toBe("check-in");
    const refunded: PathRecord = { ...waiting, outcome: "refunded" };
    expect(nextAction(refunded, "2027-01-15")).toEqual({ id: "check-in", step: "after", on: "2027-01-18" });
    expect(id({ ...refunded, checkIns: ["today", "week", "month"] }, "2027-01-15")).toBe("finished");
    expect(stepDone(refunded, "chase")).toBe(true);
    expect(stepDone({ ...waiting, outcome: "refused" }, "chase")).toBe(false);
  });
});

describe("what can be typed", () => {
  it("takes a reference and refuses a card number, a long note or a future date", () => {
    expect(makeContact("2027-01-11", " NFRC 2701-000123 ", "2027-01-11")).toEqual({ on: "2027-01-11", ref: "NFRC 2701-000123" });
    expect(refProblem("4111 1111 1111 1111")).toBe("card");
    expect(refProblem("he rang & said: pay")).toBe("characters");
    expect(refProblem("a".repeat(41))).toBe("characters");
    expect(makeContact("2027-01-12", "", "2027-01-11")).toBeNull();
    expect(makeContact("", "", "2027-01-11")).toBeNull();
  });
});

describe("closed, and saving nothing", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  const files = ["ui/path.tsx", "ui/index.tsx", "logic/record.ts", "logic/path.ts", "logic/days.ts", "words.ts"];

  it("is hidden from members", () => {
    expect(capabilityVisible(manifest, false)).toBe(false);
  });
  it("has no way to store or send what is typed", () => {
    // state.ts would join the member's saved choices and backup file.
    expect(existsSync(new URL("../../features/something-happened/state.ts", import.meta.url))).toBe(false);
    for (const file of files) {
      expect(read(`features/something-happened/${file}`), file)
        .not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\(|sendBeacon|XMLHttpRequest|useMember|updateMember|recordEvent/);
    }
  });
});

describe("wording", () => {
  const plain = (source: string) => source
    .replace(/\{"\s*"\}/g, " ").replace(/<[^<>]*>/g, "").replace(/&apos;/g, "'").replace(/\s+/g, " ");
  const pages = ["app/first-hour/page.tsx", "app/emergency/page.tsx"]
    .map((path) => plain(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"))).join(" ");

  it.each(Object.entries(APPROVED))("%s matches the live page word for word", (_, line) => {
    expect(pages).toContain(line);
  });
  it("never asks anyone to keep a picture without the under-18 warning first", () => {
    const ui = readFileSync(new URL("../../features/something-happened/ui/path.tsx", import.meta.url), "utf8");
    const keep = ui.slice(ui.indexOf("function Keep("), ui.indexOf("function Report("));
    expect(keep.indexOf("APPROVED.image")).toBeGreaterThan(-1);
    expect(keep.indexOf("APPROVED.image")).toBeLessThan(keep.indexOf("KEEP.map"));
    expect(Object.values(NEW).join(" ")).not.toMatch(/screenshot|photograph/i);
  });
});
