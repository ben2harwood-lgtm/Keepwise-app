import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import { manifest } from "../../features/something-happened/manifest";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { addMonths, addWorkingDays } from "../../features/something-happened/logic/days";
import { bankDate, canComplain, checkInDate, lastBankDate, nextAction, ombudsmanDate, stepDone } from "../../features/something-happened/logic/path";
import { changed, emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { emptyAccount, type AccountRecord } from "../../features/something-happened/logic/account";
import { account } from "../../features/something-happened/ui/account";
import { Path } from "../../features/something-happened/ui/frame";
import { makeContact, refProblem } from "../../features/something-happened/logic/shared";
import { BULLYING_HELP, pictureHelpHeld } from "../../lib/safety/picture-help";
import { APPROVED, NEW } from "../../features/something-happened/words";
import * as accountWords from "../../features/something-happened/words-account";
import * as phoneWords from "../../features/something-happened/words-phone";
import * as pictureWords from "../../features/something-happened/words-picture";
import * as bullyingWords from "../../features/something-happened/words-bullying";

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
    // 30 November is a holiday in Scotland.
    expect(addWorkingDays("2026-11-27", 1)).toBe("2026-12-01");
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
  it("never lets the bank's date run past the published limit", () => {
    const late: PathRecord = { ...waiting, promisedOn: "2027-05-28" };
    expect(bankDate(late)).toEqual({ on: "2027-03-01", from: "rules" });
    expect(id(late, "2027-03-10")).toBe("chase-bank");
    expect(bankDate({ ...late, payment: "not-agreed" })).toEqual({ on: "2027-01-12", from: "rules" });
    expect(bankDate({ ...late, payment: "card" })).toEqual({ on: "2027-05-28", from: "bank" });
  });
  it("never hides a passed date or an ombudsman deadline behind an unticked box", () => {
    const loose: PathRecord = { ...waiting, secure: [], keep: [], contacts: { bank: called } };
    expect(id(loose, "2027-01-18")).toBe("secure");
    expect(nextAction(loose, "2027-01-18").then).toBeUndefined();
    // A way in for the scammer comes first, with the passed date shown beside it.
    expect(nextAction(loose, "2027-01-19")).toMatchObject({ id: "secure", then: { id: "chase-bank", on: "2027-01-18" } });
    const secured: PathRecord = { ...loose, secure: waiting.secure };
    expect(id(secured, "2027-01-19")).toBe("chase-bank");
    expect(id({ ...secured, outcome: "refused", finalOn: "2027-01-20" }, "2027-07-19")).toBe("ombudsman");
  });
  it("drops a date that a corrected call has overtaken", () => {
    const moved = changed({ ...waiting, promisedOn: "2027-01-15" }, { contacts: { bank: { on: "2027-02-01", ref: "" } } });
    expect(moved.promisedOn).toBeNull();
  });
  it("reopens the money part when the answer is taken back", () => {
    expect(changed({ ...waiting, outcome: "refused", settled: true }, { outcome: null }).settled).toBe(false);
  });
  it("invents no date for a payment without a fixed limit", () => {
    for (const payment of ["card", "other", "transfer-outside"] as const) {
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
  it("lets an adult complain about a bank that never answers, and follows that complaint up", () => {
    const quiet: PathRecord = { ...waiting, checkIns: ["today", "week", "month"] };
    expect(canComplain(quiet, "2027-01-18")).toBe(false);
    expect(canComplain(quiet, "2027-01-19")).toBe(true);
    expect(canComplain({ ...quiet, outcome: "refunded" }, "2027-01-19")).toBe(false);
    expect(canComplain({ ...quiet, payment: "card" }, "2027-06-14")).toBe(false);
    const complained = changed(quiet, { contacts: { ...quiet.contacts, complaint: { on: "2027-01-20", ref: "" } } });
    expect(nextAction(complained, "2027-01-21")).toMatchObject({ id: "wait-complaint", on: "2027-02-10" });
    expect(id(complained, "2027-02-11")).toBe("chase-complaint");
    expect(id({ ...complained, contacts: { ...complained.contacts, ombudsman: called } }, "2027-02-11")).toBe("wait-ombudsman");
    // They can end it without an answer too, with or without a complaint, and take that back.
    const left = changed(quiet, { settled: true });
    expect(id(left, "2027-06-14")).toBe("finished");
    expect(canComplain(left, "2027-06-14")).toBe(true);
    expect(parseRecord(left)).toEqual(left);
    expect(id(changed(left, { settled: false }), "2027-06-14")).toBe("chase-bank");
    expect(changed(complained, { settled: true }).settled).toBe(true);
    expect(id({ ...complained, settled: true }, "2027-02-11")).toBe("finished");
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

describe("closed, and sending nothing", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  const folder = new URL("../../features/something-happened/", import.meta.url);
  const files = readdirSync(folder, { recursive: true }).map(String).filter((file) => /\.tsx?$/.test(file) && file !== "browser.ts");

  it("is hidden from members", () => {
    expect(capabilityVisible(manifest, false)).toBe(false);
  });
  it("opens only once the emergency page's own picture and bullying cards are open, because the two must agree", () => {
    expect(capabilityVisible(manifest, false) && pictureHelpHeld()).toBe(false);
  });
  it("tells readers what it keeps in the privacy notice", () => {
    expect(read("app/privacy/page.tsx")).toMatch(/const incidentNotice = \(\) => capabilityVisible\(somethingHappened, false\);[\s\S]*\{incidentNotice\(\) && <>\s*<p>In “Something’s happened”, if you choose to save a problem, this browser keeps/);
  });
  it("stores what is typed in one file only, and has no way to send it", () => {
    // state.ts would join the member's saved choices and backup file.
    expect(existsSync(new URL("../../features/something-happened/state.ts", import.meta.url))).toBe(false);
    expect(files.length).toBeGreaterThan(15);
    for (const file of files) {
      expect(read(`features/something-happened/${file}`), file)
        .not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\(|sendBeacon|XMLHttpRequest|useMember|updateMember|recordEvent/);
    }
    // Only this file may use the device's storage, and it may do nothing else. What it keeps is tested in kept.test.ts.
    expect(read("features/something-happened/browser.ts"))
      .not.toMatch(/sessionStorage|indexedDB|document\.cookie|\bfetch\(|sendBeacon|XMLHttpRequest|useMember|updateMember|recordEvent|postMessage/);
  });
});

describe("wording", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  // What a reader sees, so a number that becomes a link doesn't count as a change of words.
  const page = (Page: () => ReactElement) => renderToStaticMarkup(createElement(Page)).replace(/<[^<>]*>/g, "")
    .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const guideText = (slug: string) => read(`content/guides/${slug}.mdx`).replace(/\*\*/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ");
  const emergency = page(EmergencyPage);
  const urgent = `${page(FirstHourPage)} ${emergency}`;
  const guide = guideText("cyberbullying");

  it.each(Object.entries({ ...APPROVED, ...accountWords.ACCOUNT_COPIED }))("%s matches the live page word for word", (_, line) => {
    expect(urgent).toContain(line);
  });
  it.each(Object.entries(bullyingWords.BULLYING_COPIED))("%s matches the live page or guide word for word", (_, line) => {
    expect(`${urgent} ${guide}`).toContain(line);
  });
  it.each(Object.entries(pictureWords.PICTURE_COPIED))("picture: %s matches the live page or guide word for word", (_, line) => {
    expect(`${emergency} ${guideText("deepfake-of-your-child")}`).toContain(line);
  });
  it.each(Object.entries(phoneWords.PHONE_COPIED))("phone: %s matches the live page or guide word for word", (_, line) => {
    expect(`${urgent} ${guideText("hacked-account-or-lost-phone")}`).toContain(line);
  });
  it("never asks anyone to look for, open or keep the picture in that path", () => {
    expect(JSON.stringify(pictureWords).replace(pictureWords.PICTURE_COPIED.warning, "")).not.toMatch(/screenshot|download|take a photo/i);
    const ui = read("features/something-happened/ui/picture.tsx");
    for (const step of ["function Child(", "function Remove("]) expect(ui.slice(ui.indexOf(step), ui.indexOf("\n}", ui.indexOf(step)))).toContain("warning}");
  });
  it("says to leave a sexual picture alone whatever else is happening, and never to confront someone making threats", () => {
    const ui = read("features/something-happened/ui/picture.tsx");
    expect(ui).toMatch(/record\.kind === "sexual" && <>\s*<P>\{COPIED\.alone\}/);
    expect(ui).toMatch(/kind === "sexual" && <><P><strong>\{PICTURE\.dontOpen\}/);
    for (const id of ["week", "month"] as const) expect(pictureWords.PICTURE_CHECK_INS[id]).toContain("the school");
    expect(ui).toContain('record.pressure === "no" ? PICTURE.ask : PICTURE.dontContact');
  });
  it("never asks anyone to keep a picture without the under-18 warning first", () => {
    for (const file of ["money", "bullying"]) {
      const ui = read(`features/something-happened/ui/${file}.tsx`);
      const keep = ui.slice(ui.indexOf("function Keep("));
      expect(keep.indexOf("APPROVED.image"), file).toBeGreaterThan(-1);
      expect(keep.indexOf("APPROVED.image"), file).toBeLessThan(keep.indexOf("KEEP.map"));
    }
    const all = JSON.stringify([NEW, accountWords, bullyingWords]).replace(APPROVED.keepMessages, "").replace(bullyingWords.BULLYING_COPIED.dontReply, "");
    expect(all).not.toMatch(/screenshot|photograph/i);
  });
  it("shows the partner or ex warning before the bank, wherever a hacked account asks about money", () => {
    const shown = (record: Partial<AccountRecord>) => renderToStaticMarkup(createElement(Path as never, { plan: account, day: "2027-01-11", initial: { ...emptyAccount, ...record } } as never));
    const warning = "Read the warning in step 2 before you do anything else, even calling the bank.";
    const start = shown({});
    expect(start.indexOf(warning)).toBeGreaterThan(-1);
    expect(start.indexOf(warning)).toBeLessThan(start.indexOf("Could they have taken money"));
    const taken = shown({ money: "yes" });
    expect(taken.indexOf("afraid of someone close to you")).toBeGreaterThan(-1);
    expect(taken.indexOf("afraid of someone close to you")).toBeLessThan(taken.indexOf('href="tel:159"'));
    const step = taken.slice(taken.indexOf('id="account-money"'));
    expect(step.indexOf(warning)).toBeGreaterThan(-1);
    expect(step.indexOf(warning)).toBeLessThan(step.indexOf('href="tel:159"'));
  });
  it("puts 999 before the bank after a robbery, and the police step before the school when things get worse", () => {
    expect(phoneWords.PHONE_NEXT.bank.text).toMatch(/call 999 first\. Then call the bank/);
    for (const words of [bullyingWords.BULLYING_NEXT.finished.text, pictureWords.PICTURE_NEXT.finished.text]) expect(words).toMatch(/threats.*go back to step 2/);
    expect(bullyingWords.BULLYING.staff.indexOf("101")).toBeLessThan(bullyingWords.BULLYING.staff.indexOf("head teacher"));
  });
  it("says the same as the emergency page's bullying card about money, pictures and the school", () => {
    expect(bullyingWords.BULLYING.dontPay).toBe(BULLYING_HELP.BLACKMAIL.ask);
    expect(bullyingWords.BULLYING.who).toBe(BULLYING_HELP.SCHOOL);
    expect(read("app/emergency/page.tsx")).toContain('id="child-threatened"');
  });
  it("uses the helpline numbers checked at source, and never the wrong Wales number", () => {
    const all = JSON.stringify([accountWords, bullyingWords]);
    expect(all).toContain("0808 80 10 800");
    expect(all).not.toContain("0808 80 10 100");
  });
});
