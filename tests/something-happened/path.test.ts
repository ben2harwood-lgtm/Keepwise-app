import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import { manifest } from "../../features/something-happened/manifest";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { addMonths, addWorkingDays } from "../../features/something-happened/logic/days";
import { bankDate, canComplain, checkInDate, lastBankDate, nextAction, ombudsmanDate, stepDone } from "../../features/something-happened/logic/path";
import { changed, bankSaid, emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { account } from "../../features/something-happened/ui/account";
import { bullying } from "../../features/something-happened/ui/bullying";
import { money } from "../../features/something-happened/ui/money";
import { phone } from "../../features/something-happened/ui/phone";
import { picture } from "../../features/something-happened/ui/picture";
import { spending } from "../../features/something-happened/ui/spending";
import { Path } from "../../features/something-happened/ui/frame";
import { opened } from "../../features/something-happened/logic/book";
import { makeContact, refProblem } from "../../features/something-happened/logic/shared";
import { FirstHourHelp } from "../../app/first-hour/FirstHourHelp";
import { FIRST_HOUR_LINES } from "../../lib/safety/help-page-lines";
import { EMERGENCY_CARDS, plain } from "../../lib/safety/help-pages";
import { isLaunchPath } from "../../lib/launch";
import { pendingOpen } from "../helpers/switch-state";
import { BULLYING_HELP, PICTURE_HELP, pictureHelpHeld } from "../../lib/safety/picture-help";
import { START, APPROVED } from "../../features/something-happened/words";
import * as sharedWords from "../../features/something-happened/words-shared";
import * as accountWords from "../../features/something-happened/words-account";
import * as phoneWords from "../../features/something-happened/words-phone";
import * as pictureWords from "../../features/something-happened/words-picture";
import * as bullyingWords from "../../features/something-happened/words-bullying";

const { CRIMES, SHARED } = sharedWords;
const called = { on: "2027-01-11", ref: "AB 123" };
const firstDay: PathRecord = {
  ...emptyRecord, contacts: { bank: called, report: called }, secure: ["password", "code", "card", "device"], keep: ["details", "papers"],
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
    // Five working days is the rule, so a later day counts only once the bank has said why it needs longer.
    expect(bankDate(promised)).toEqual({ on: "2027-01-18", from: "rules" });
    expect(id(promised, "2027-01-19")).toBe("chase-bank");
    expect(bankDate({ ...promised, promisedOn: "2027-01-15" })).toEqual({ on: "2027-01-15", from: "bank" });
    expect(bankDate({ ...promised, paused: true })).toEqual({ on: "2027-01-29", from: "bank" });
    expect(id({ ...promised, paused: true }, "2027-01-19")).toBe("wait-bank");
    // Waiting for information doesn't hand the bank all 35 days. There is a day to ask for.
    expect(bankDate({ ...waiting, paused: true })).toEqual({ on: "2027-01-18", from: "rules" });
    expect(id({ ...waiting, paused: true, checkIns: ["today", "week"] }, "2027-01-19")).toBe("ask-date");
  });
  it("never lets the bank's date run past the published limit", () => {
    const late: PathRecord = { ...waiting, promisedOn: "2027-05-28", paused: true };
    // A day the rules don't allow is no day at all, so there is one to ask for until the outside limit.
    expect(bankDate(late)).toEqual({ on: "2027-01-18", from: "rules" });
    expect(id({ ...late, checkIns: ["today", "week", "month"] }, "2027-03-01")).toBe("ask-date");
    expect(id(late, "2027-03-10")).toBe("claim-late");
    // The bank's own business days decide this one, so only its own date is used.
    expect(bankDate({ ...late, payment: "not-agreed", promisedOn: null })).toBeNull();
    expect(bankDate({ ...late, payment: "card" })).toEqual({ on: "2027-05-28", from: "bank" });
  });
  it("never hides a passed date or an ombudsman deadline behind an unticked box", () => {
    const loose: PathRecord = { ...waiting, secure: [], keep: [], contacts: { bank: called } };
    expect(id(loose, "2027-01-18")).toBe("secure");
    // Reporting is never hidden either, because some scams in Northern Ireland need the police straight away.
    expect(nextAction(loose, "2027-01-18").then).toMatchObject([{ id: "report" }, { id: "wait-bank", on: "2027-01-18" }, { id: "check-in", on: "2027-01-18" }]);
    // A way in for the scammer comes first, with the passed date shown beside it.
    expect(nextAction(loose, "2027-01-19")).toMatchObject({ id: "secure", then: [{ id: "chase-bank", on: "2027-01-18" }, { id: "report" }, { id: "check-in" }] });
    const secured: PathRecord = { ...loose, secure: waiting.secure };
    expect(id(secured, "2027-01-19")).toBe("chase-bank");
    expect(nextAction(secured, "2027-01-19").then).toMatchObject([{ id: "report" }, { id: "check-in", on: "2027-01-18" }]);
    expect(nextAction({ ...emptyRecord }, "2027-01-19").then).toEqual([{ id: "report", step: "report", on: null }]);
    expect(id({ ...secured, outcome: "refused", finalOn: "2027-01-20", contacts: { bank: called, complaint: called } }, "2027-07-19")).toBe("ombudsman");
  });
  it("drops a date that a corrected call has overtaken", () => {
    const moved = changed({ ...waiting, promisedOn: "2027-01-15" }, { contacts: { bank: { on: "2027-02-01", ref: "" } } });
    expect(moved.promisedOn).toBeNull();
  });
  it("lets someone with no bank to call go on, and counts check-ins from the first day", () => {
    const cash: PathRecord = { ...waiting, noBank: true, startedOn: "2027-01-11", payment: null, contacts: { report: called }, checkIns: ["today"] };
    expect(id({ ...cash, secure: [] }, "2027-01-11")).toBe("secure");
    expect(nextAction(cash, "2027-01-12")).toEqual({ id: "check-in", step: "after", on: "2027-01-18" });
    expect(stepDone(cash, "chase")).toBe(true);
    expect(changed(cash, { contacts: { ...cash.contacts, bank: called } }).noBank).toBe(false);
  });
  it("waits for money the bank has agreed to pay back", () => {
    const agreed: PathRecord = { ...waiting, outcome: "agreed", checkIns: ["today", "week", "month"] };
    // Agreed isn't arrived, and with no day there is one to ask for.
    expect(id(agreed, "2027-01-18")).toBe("ask-refund");
    expect(canComplain(agreed, "2027-01-18")).toBe(true);
    expect(nextAction({ ...agreed, arrivesOn: "2027-01-15" }, "2027-01-15")).toMatchObject({ id: "wait-refund", on: "2027-01-15" });
    expect(id({ ...agreed, arrivesOn: "2027-01-15" }, "2027-01-16")).toBe("chase-refund");
    // A wrong tap on "agreed", taken back, loses no date.
    const promised: PathRecord = { ...waiting, promisedOn: "2027-01-15" };
    expect(changed(changed(promised, { outcome: "agreed" }), { outcome: null })).toEqual(promised);
    expect(id({ ...agreed, outcome: "refunded" }, "2027-01-20")).toBe("finished");
  });
  it("never loses the bank's final response date to another answer", () => {
    const final: PathRecord = { ...waiting, outcome: "refused", finalOn: "2027-02-09", contacts: { ...waiting.contacts, complaint: called } };
    expect(changed(final, { outcome: "part" }).finalOn).toBe("2027-02-09");
    expect(changed(final, { payment: "card" }).finalOn).toBe("2027-02-09");
  });
  it("refuses a contact dated before the one it follows", () => {
    expect(makeContact("2027-01-10", "", "2027-01-20", "2027-01-11")).toBeNull();
    expect(makeContact("2027-01-11", "", "2027-01-20", "2027-01-11")).not.toBeNull();
  });
  it("reopens the money part when the answer is taken back", () => {
    expect(changed({ ...waiting, outcome: "refused", settled: true }, { outcome: null }).settled).toBe(false);
  });
  it("invents no date for a payment without a fixed limit", () => {
    for (const payment of ["card", "not-agreed", "other", "transfer-outside", "unsure"] as const) {
      expect(bankDate({ ...waiting, payment })).toBeNull();
      expect(id({ ...waiting, payment }, "2027-01-12")).toBe("ask-date");
    }
  });
  it("goes from a refusal to a complaint, the ombudsman and the late case", () => {
    const refused: PathRecord = { ...waiting, outcome: "refused", checkIns: ["today", "week", "month"] };
    expect(id(refused, "2027-01-20")).toBe("complain");
    const complained: PathRecord = { ...refused, contacts: { ...refused.contacts, complaint: { on: "2027-01-20", ref: "" } } };
    // The time limit depends on what the complaint is about, so the bank's own day is used and none is invented.
    expect(nextAction(complained, "2027-01-21")).toEqual({ id: "ask-complaint", step: "chase", on: null });
    const dated: PathRecord = { ...complained, replyOn: "2027-02-10" };
    expect(nextAction(dated, "2027-02-10")).toEqual({ id: "wait-complaint", step: "chase", on: "2027-02-10" });
    expect(id(dated, "2027-02-11")).toBe("chase-complaint");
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
    // A bank that won't name a day can be complained about too.
    expect(canComplain({ ...quiet, payment: "card" }, "2027-01-12")).toBe(true);
    expect(canComplain({ ...quiet, payment: null }, "2027-01-12")).toBe(false);
    const complained = changed(quiet, { contacts: { ...quiet.contacts, complaint: { on: "2027-01-20", ref: "" } } });
    expect(nextAction(complained, "2027-01-21")).toMatchObject({ id: "chase-bank", on: "2027-01-18", then: [{ id: "ask-complaint" }] });
    expect(nextAction({ ...complained, contacts: { ...complained.contacts, ombudsman: called } }, "2027-02-11")).toMatchObject({ id: "chase-bank" });
    // They can end it without an answer too, with or without a complaint, and take that back.
    const left = changed(quiet, { settled: true });
    expect(id(left, "2027-06-14")).toBe("finished");
    expect(canComplain(left, "2027-06-14")).toBe(true);
    expect(parseRecord(left)).toEqual(left);
    expect(id(changed(left, { settled: false }), "2027-06-14")).toBe("claim-late");
    expect(changed(complained, { settled: true }).settled).toBe(true);
    expect(id({ ...complained, settled: true }, "2027-02-11")).toBe("finished");
  });
  it("still chases the first claim's last day once a delay complaint is made", () => {
    const quiet: PathRecord = { ...waiting, checkIns: ["today", "week", "month"], replyOn: "2027-03-15", contacts: { ...waiting.contacts, complaint: { on: "2027-02-22", ref: "" } } };
    // The nearer day is shown first, before it has passed and while it still helps.
    expect(nextAction(quiet, "2027-03-01")).toMatchObject({ id: "chase-bank", on: "2027-01-18", then: [{ id: "wait-complaint", on: "2027-03-15" }] });
    expect(nextAction(quiet, "2027-03-02")).toMatchObject({ id: "claim-late", on: "2027-03-01", then: [{ id: "wait-complaint" }] });
    expect(nextAction(quiet, "2027-03-20")).toMatchObject({ id: "claim-late", then: [{ id: "chase-complaint" }] });
    expect(nextAction({ ...quiet, secure: [] }, "2027-03-02")).toMatchObject({ id: "secure", then: [{ id: "claim-late" }, { id: "wait-complaint" }] });
    expect(id({ ...quiet, outcome: "refused" }, "2027-03-02")).toBe("wait-complaint");
  });
  it("still chases an agreed refund that hasn't come once there is a complaint", () => {
    const agreed: PathRecord = { ...waiting, outcome: "agreed", arrivesOn: "2027-02-12", replyOn: "2027-02-22", checkIns: ["today", "week", "month"], contacts: { ...waiting.contacts, complaint: { on: "2027-02-01", ref: "" } } };
    // The bank's later day never replaces the rules' own.
    expect(nextAction(agreed, "2027-02-12")).toMatchObject({ id: "chase-refund", on: "2027-01-18", then: [{ id: "wait-complaint" }] });
    expect(id({ ...agreed, paused: true }, "2027-02-12")).toBe("wait-refund");
    expect(id({ ...agreed, settled: true }, "2027-02-20")).toBe("finished");
  });
  it("never waits without a date when it holds no holidays for that year", () => {
    const old: PathRecord = { ...waiting, contacts: { bank: { on: "2026-08-03", ref: "" }, report: called } };
    expect(nextAction(old, "2027-01-11")).toMatchObject({ id: "claim-undated", step: "chase", on: null });
    // However late a day the bank gives, it can't stand in for one we can't check.
    expect(nextAction({ ...old, paused: true, promisedOn: "2028-01-11" }, "2027-01-11").id).toBe("claim-undated");
  });
  it("asks again for what one payment or one person says nothing about in another", () => {
    const cash: PathRecord = { ...waiting, noBank: true, payment: "other", contacts: { report: called } };
    expect(changed(cash, { payment: "transfer" }).noBank).toBe(false);
    const back: PathRecord = { ...waiting, outcome: "refunded", settled: true, paused: true, promisedOn: "2027-01-15" };
    // Correcting how it was paid keeps what the bank said, and a different payment gets a plan of its own. The page asks which it is.
    expect(changed(back, { payment: "card" })).toMatchObject({ outcome: "refunded", settled: true, paused: false, promisedOn: "2027-01-15", contacts: back.contacts });
    expect([bankSaid(waiting), bankSaid(back), bankSaid({ ...waiting, contacts: { ...waiting.contacts, complaint: called } }), bankSaid({ ...waiting, finalOn: "2027-01-15" })]).toEqual([false, true, true, true]);
    // The same rules hold for a copy that was kept before.
    expect(parseRecord({ ...cash, payment: "transfer" })?.noBank).toBe(false);
  });
  it("never hides the question that sets the bank's deadline, or a check-in, behind ordinary steps", () => {
    const fresh: PathRecord = { ...emptyRecord, contacts: { bank: called } };
    const beside = (record: PathRecord, day = "2027-01-11") => nextAction(record, day).then?.map((step) => step.id);
    expect(beside(fresh)).toContain("payment");
    expect(beside({ ...fresh, secure: firstDay.secure })).toContain("payment");
    expect(id({ ...fresh, secure: firstDay.secure, keep: firstDay.keep }, "2027-01-11")).toBe("report");
    expect(beside({ ...fresh, secure: firstDay.secure, keep: firstDay.keep })).toEqual(["payment", "check-in"]);
    expect(beside({ ...fresh, payment: "card", outcome: "refused" })).toContain("complain");
    // Someone who isn't recording a report isn't left on that step.
    expect(id({ ...fresh, secure: firstDay.secure, keep: firstDay.keep, noReport: true }, "2027-01-11")).toBe("payment");
    expect(stepDone({ ...emptyRecord, noReport: true }, "report")).toBe(true);
  });
  it("opens later check-ins, and the money part, when something they rest on changes", () => {
    const done: PathRecord = { ...waiting, checkIns: ["today", "week", "month"], settled: true };
    expect(changed(done, { contacts: { ...done.contacts, bank: { on: "2027-02-01", ref: "" } } }).checkIns).toEqual(["today"]);
    expect(changed(done, { contacts: { ...done.contacts, bank: { on: "2027-01-08", ref: "" } } }).checkIns).toHaveLength(3);
    expect(changed(done, { contacts: { ...done.contacts, complaint: called } }).settled).toBe(false);
    expect(parseRecord({ ...done, contacts: { ...done.contacts, complaint: called } })?.settled).toBe(true);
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
    for (const card of ["4111.1111.1111.1111", "4111/1111/1111/1111", "Card 4111-1111-1111-1111", "4111 1111 1111 1111 VISA", "4111111111111111 12/29", "12 4111111111111111", "4111 1111 1111 1111 12/29 123", "41111111111111111230", "3782 822463 10005"]) expect(refProblem(card), card).toBe("card");
    expect(refProblem("Ref 12/345678/26")).toBeNull();
    expect(refProblem("NFRC270100012345")).toBeNull();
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

  it("is shown to members exactly when its launch line is on, and hidden otherwise", () => {
    // Closed: hidden. Open: its manifest is published and enabled and /library/x/something-happened is on the launch list.
    expect(capabilityVisible(manifest, false)).toBe(pendingOpen("/library/x/something-happened"));
    if (pendingOpen("/library/x/something-happened")) expect(isLaunchPath("/library/x/something-happened")).toBe(true);
  });
  it("opens only once the emergency page's own picture and bullying cards are open, because the two must agree", () => {
    expect(capabilityVisible(manifest, false) && pictureHelpHeld()).toBe(false);
  });
  it("tells readers what it keeps in the privacy notice", () => {
    expect(read("app/privacy/page.tsx")).toMatch(/capabilityVisible\(somethingHappened, false\) && <p>If you choose to keep a record in Something’s happened/);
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
  it("never loads a linked page before it is pressed, because that would tell the site which problem was chosen (H06 J01-1)", () => {
    const linked = files.filter((file) => /\bnext\/(link|router)\b/.test(read(`features/something-happened/${file}`)));
    expect(linked.length).toBeGreaterThan(3);
    for (const file of linked) {
      const code = read(`features/something-happened/${file}`);
      // One name for it, so every use can be found.
      expect(code.match(/^.*\bnext\/(link|router)\b.*$/gm), file).toEqual(['import Link from "next/link";']);
      expect(code.match(/\bLink\b(?! from)/g)!.length, file).toBe(code.match(/<Link prefetch=\{false\} |<\/Link>/g)!.length);
    }
    // Shared parts can hold links of their own. Check a new one for links that load early before adding it here.
    const shared = files.flatMap((file) => [...read(`features/something-happened/${file}`).matchAll(/from "(\.\.?\/[^"]*|next\/[^"]*)"/g)]
      .map(([, path]) => path.startsWith("next/") ? path : new URL(path, `file:///features/something-happened/${file}`).pathname.slice(1)))
      .filter((path) => path.startsWith("next/") || (!path.startsWith("features/something-happened/") && [`${path}.tsx`, `${path}/index.tsx`].some((name) => existsSync(new URL(`../../${name}`, import.meta.url)))));
    expect([...new Set(shared)].sort()).toEqual(["components/free-tools/EarlyLeave", "components/free-tools/LeavePage", "components/safety/WatchedDevice",
      "features/calendar-reminders/ui/button", "next/link", "next/navigation"]);
    for (const file of files) expect(read(`features/something-happened/${file}`), file).not.toMatch(/from "@\/|useRouter|rel="(prefetch|preload|prerender)"|speculationrules/);
  });
});

describe("wording", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  // What a reader sees, so a number that becomes a link doesn't count as a change of words.
  const page = (Page: () => ReactElement) => renderToStaticMarkup(createElement(Page)).replace(/<[^<>]*>/g, "")
    .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const guideText = (slug: string) => read(`content/guides/${slug}.mdx`).replace(/\*\*/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ");
  const emergency = page(EmergencyPage);
  // The rebuilt pages, whether or not they are switched on yet: this feature opens in the same release as them.
  const rebuilt = `${page(FirstHourHelp)} ${EMERGENCY_CARDS().flatMap(({ blocks }) => blocks.map(plain)).join(" ")}`;
  it("carries the shared landline line settled on 29 December (item A), and says who the bank's protection is for", () => {
    expect(SHARED.landline).toBe("Hang up. Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.");
    // The emergency pages only ask people to tell the bank, so this line is ours alone (CLM-9882).
    expect(SHARED.vulnerable).toContain("if a vulnerability made it significantly harder to protect yourself");
  });
  const urgent = `${rebuilt} ${emergency}`;
  const guide = guideText("cyberbullying");

  it.each(Object.entries({ ...APPROVED, ...accountWords.ACCOUNT_COPIED }))("%s matches the live page word for word", (id, line) => {
    // The bank is step 2 on /first-hour and step 1 here.
    expect(urgent).toContain(id === "second" ? line.replace("advice in step 1 ", "advice in step 2 ") : line);
  });
  it("sends a second scam's reader to the step that holds the safe calling advice", () => {
    expect(APPROVED.second).toContain("safe calling advice in step 1 before");
    expect(money.steps.indexOf("bank")).toBe(0);
    inOrder(text(step(shown(money), "money-bank")), SHARED.landline, APPROVED.callBank);
  });
  it.each(["landline", "watched", "stillHappening", "courier", "scotland", "ongoing", "englandScam", "niScam", "ni101", "theftLater"] as const)("scams and phones: %s matches the rebuilt pages word for word", (id) => {
    expect(rebuilt).toContain(SHARED[id]);
  });
  it("says a theft that is over is a 999 call only in England and Wales, in both places (roll-157 E511)", () => {
    // The shared line S2, 1 January 2027. The emergency pages' copy changes in their own commit, so it is held here as sent.
    expect(SHARED.theft).toBe("Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.");
    expect(START.phone.text).toBe(`${SHARED.theft} If it isn't an emergency, choose this now to see what to do first.`);
  });
  it.each(Object.entries(bullyingWords.BULLYING_COPIED))("%s matches the live page or guide word for word", (_, line) => {
    expect(`${urgent} ${guide}`).toContain(line);
  });
  it.each(Object.entries(pictureWords.PICTURE_COPIED))("picture: %s matches the live page or guide word for word", (_, line) => {
    expect(`${emergency} ${guideText("picture-help")}`).toContain(line);
  });
  it.each(Object.entries(phoneWords.PHONE_COPIED))("phone: %s matches the live page or guide word for word", (_, line) => {
    // The rebuilt /first-hour says "your own phone", and a plan here may be for a child's, so two lines keep the fuller words.
    expect(`${urgent} ${FIRST_HOUR_LINES.LOCK} ${FIRST_HOUR_LINES.SIM} ${guideText("hacked-account-or-lost-phone")}`).toContain(line);
  });
  const shown = <R,>(plan: { empty: R }, record: Partial<R> = {}) =>
    renderToStaticMarkup(createElement(Path as never, { plan, day: "2027-01-11", initial: { ...plan.empty, ...record } } as never))
      .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const text = (html: string) => html.replace(/<[^<>]*>/g, "").replace(/\s+/g, " ");
  const step = (html: string, id: string) => html.slice(html.indexOf(`id="${id}"`)).split("<li id=")[0];
  /** `first` is there, and everything in `then` comes after it. */
  const inOrder = (page: string, ...lines: string[]) => {
    const places = lines.map((line) => page.indexOf(line));
    expect(places.includes(-1), `missing: ${lines[places.indexOf(-1)]}`).toBe(false);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  };
  const every = { money, phone, account, bullying, picture, spending };

  it.each(Object.entries(every))("%s opens with the signed 999 line and a direct link to the blackmail help", (_, plan) => {
    const html = shown(plan as { empty: object });
    inOrder(text(html), SHARED.urgent, SHARED.threats);
    expect(html).toContain('href="/emergency#child-threatened"');
    expect(read("app/emergency/page.tsx")).toContain('id="child-threatened"');
    expect(read("app/emergency/page.tsx")).toContain('id="grooming"');
  });
  it.each(Object.entries(every))("%s never turns 159 into a link", (_, plan) => {
    expect(shown(plan as { empty: object }, { money: "yes", open: "yes", kind: "stolen" } as object)).not.toContain("tel:159");
  });
  it("never asks anyone to look for, open or keep a child's picture without the warning first", () => {
    const html = shown(picture, { talk: ["listened"], kind: "sexual", pressure: "no", advice: "no" });
    expect(text(html).split(SHARED.warning).length).toBeGreaterThan(3);
    expect(JSON.stringify(pictureWords)).not.toMatch(/screenshot|download|take a photo/i);
    for (const [plan, first] of [[money, APPROVED.details], [bullying, bullyingWords.KEEP_WORDS.messages]] as const) {
      const page = text(shown(plan as { empty: object }));
      inOrder(page, SHARED.warning, SHARED.alreadyHave, first);
    }
  });
  it("shows nothing about taking a picture down until every question is answered", () => {
    const early = shown(picture, { kind: "sexual", pressure: "no" });
    expect(text(early)).toContain(pictureWords.PICTURE.assess);
    expect(early).not.toMatch(/takeitdown|iwf\.org/);
    const ready = shown(picture, { kind: "sexual", pressure: "no", advice: "no" });
    expect(ready).toMatch(/takeitdown/);
    inOrder(text(ready), SHARED.iwf, SHARED.noAddress);
    expect(shown(picture, { kind: "other", pressure: "no" })).not.toMatch(/takeitdown|iwf\.org/);
  });
  it("counts a finished picture record as open again as soon as a threat is answered", () => {
    const again = { ...picture.empty, pressure: "yes" as const };
    expect(picture.asking?.(picture.empty)).toBe(true);
    // The question about under-13s is still unanswered here.
    expect(picture.asking?.({ ...again, kind: "sexual" })).toBe(false);
  });
  it("sends threats with any picture to the police and CEOP", () => {
    for (const kind of ["sexual", "other"] as const) {
      const html = shown(picture, { kind, pressure: "yes" });
      expect(html).toContain('href="tel:999"');
      expect(html).toContain('href="tel:101"');
      inOrder(text(html), SHARED.meeting, SHARED.police999, "Call 101", SHARED.beforeCeop, SHARED.notTwice);
    }
  });
  it("warns about a partner before the bank and before anything is changed, wherever money may be watched", () => {
    const page = text(shown(account, { money: "yes" }));
    inOrder(page, SHARED.watched, SHARED.device, SHARED.landline);
    inOrder(page, SHARED.watched, "Do this next");
    inOrder(page, SHARED.watched, SHARED.landline, accountWords.ACCOUNT.bankNow, APPROVED.callBank);
    inOrder(text(shown(money)), SHARED.urgent, SHARED.stillHappening, SHARED.ongoing, "Do this next", SHARED.watched, APPROVED.stop, APPROVED.screen, SHARED.landline, APPROVED.callBank);
    const secure = text(shown(money, { contacts: { bank: called } }));
    inOrder(secure, "Do this next", SHARED.watched, APPROVED.password);
  });
  it("puts the urgent step straight after the answer that calls for it, before the next question or form", () => {
    const at = (html: string, id: string) => text(step(html, id));
    inOrder(at(shown(picture, { pressure: "yes" }), "picture-what"), SHARED.meeting, SHARED.ni101, "Is any of this happening?", SHARED.police999, SHARED.policeShort, "What kind of picture");
    inOrder(at(shown(picture, { pressure: "no", kind: "sexual", advice: "yes" }), "picture-what"), SHARED.ni101, "Is any of this true?", SHARED.police999, SHARED.policeShort, "I've told the police");
    inOrder(at(shown(bullying, { crime: "yes" }), "bullying-crime"), SHARED.meeting, SHARED.ni101, "Is any of this happening?", SHARED.police999, SHARED.policeShort, "I've told the police");
    inOrder(at(shown(account, { money: "yes" }), "account-money"), "Could the person who got into", SHARED.watched, APPROVED.callBank, "I've called the bank");
    inOrder(at(shown(phone), "phone-money"), SHARED.phoneBank, "Was a physical bank card");
    inOrder(at(shown(phone, { kind: "stolen" }), "phone-report"), SHARED.theft, SHARED.theftLater, "Is it insured?");
  });
  it("never says a call or a report was made when it wasn't", () => {
    const html = text(shown(money, { noBank: true, noReport: true }));
    expect(html).not.toMatch(/You reported it|You called the bank/);
    expect(html).toContain("Answered by you");
    expect(html).toContain("(answered by you)");
  });
  it("isn't finished while anyone else's plan is open, on screen or on paper", () => {
    const over: PathRecord = { ...firstDay, who: "child", payment: "transfer", outcome: "refunded", checkIns: ["today", "week", "month"] };
    const refused: PathRecord = { ...firstDay, who: "me", payment: "transfer", outcome: "refused", contacts: { ...firstDay.contacts, complaint: called }, finalOn: "2027-01-11" };
    expect(text(shown(money, over))).toContain("Nothing left to do");
    const both = text(renderToStaticMarkup(createElement(Path as never, { plan: money, day: "2027-01-11", initial: opened([{ id: "a", done: true, record: over }, { id: "b", done: false, record: { ...emptyRecord, ...refused } }], "a") } as never)));
    expect(both).not.toContain("Nothing left to do");
    inOrder(both, "This plan is finished", "Me", "Decide whether to go to the ombudsman");
    // The other plan's own dates aren't on this one's paper.
    expect(both).not.toContain("Send your complaint to the ombudsman by");
  });
  it("keeps help for a child who may hurt themselves in sight before the first question", () => {
    for (const html of [shown(bullying, {}), shown(picture, {})]) inOrder(text(html), SHARED.urgent, bullyingWords.BULLYING.hurting, APPROVED.lifeAtRisk, APPROVED.crisis, "Do this next");
  });
  it("asks about danger first in both paths about a child, and opens at that question", () => {
    for (const [plan, id] of [[picture, "picture-what"], [bullying, "bullying-crime"]] as const) {
      const html = shown(plan as { empty: object });
      inOrder(text(html), SHARED.urgent, SHARED.ni101, SHARED.meeting, bullyingWords.BULLYING.hurting, "Do this next");
      // A child already on their way to meet someone comes before every step, including listening.
      expect(text(step(html, id))).toContain(SHARED.meeting);
      expect(html).toMatch(new RegExp(`aria-expanded="true" aria-controls="${id}"`));
    }
  });
  it("won't call the school part finished while a danger question is unanswered", () => {
    const tick = "The school part is finished.";
    expect(text(shown(picture, { school: "yes" }))).not.toContain(tick);
    expect(text(shown(picture, { school: "yes" }))).toContain(pictureWords.PICTURE.unsafeFirst);
    expect(text(shown(picture, { school: "yes", pressure: "yes" }))).not.toContain(tick);
    expect(text(shown(picture, { school: "yes", kind: "other", pressure: "no" }))).toContain(tick);
  });
  it("puts the police exceptions before Report Fraud, and says when it is for you (roll-61 Q05 J01-1)", () => {
    const OTHERWISE = "If you live outside Scotland and the scam happened outside Scotland, and none of the police warnings above applies, use Report Fraud online or call 0300 123 2040.";
    for (const plan of [money, account]) {
      const report = (nation: string) => text(step(shown(plan as { empty: object }, { nation } as object), `${plan.problem}-report`));
      const ni = report("ni"), england = report("england-wales");
      if (plan === money) inOrder(ni, SHARED.stillHappening, SHARED.landline, SHARED.scotland);
      inOrder(ni, SHARED.scotland, SHARED.ongoing, SHARED.niScam, OTHERWISE);
      inOrder(england, SHARED.scotland, SHARED.ongoing, SHARED.englandScam, OTHERWISE);
    }
  });
  it("mentions Report Remove only for a sexual picture", () => {
    const again = { pressure: "no" as const, advice: "no" as const, down: "no" as const, contacts: { removal: called } };
    expect(text(shown(picture, { ...again, kind: "sexual" }))).toContain(pictureWords.PICTURE.againRemove);
    expect(text(shown(picture, { ...again, kind: "other" }))).not.toContain(pictureWords.PICTURE.againRemove);
  });
  it("puts 999, theft and a missing child at the top of the phone path", () => {
    inOrder(text(shown(phone)), SHARED.urgent, SHARED.theft, SHARED.missing, SHARED.watched, "Do this next");
  });
  it("puts what may be a crime above the question, and who to tell in order of danger", () => {
    const page = text(shown(bullying, { crime: "no", school: "yes" }));
    inOrder(page, CRIMES[0], SHARED.notSure, "Is any of this happening?", SHARED.notCrime, bullyingWords.BULLYING.writeFirst);
    expect(text(shown(bullying))).not.toContain(SHARED.notCrime);
    inOrder(page, SHARED.staff, SHARED.frightened, SHARED.tellLead, SHARED.askChild, SHARED.closed);
  });
  it("shows every step that's due beside the first, each with its own way in", () => {
    const html = shown(picture, {
      startedOn: "2027-01-01", talk: ["listened", "told"], kind: "sexual", pressure: "no", advice: "no", down: "no", school: "yes",
      contacts: { removal: { on: "2027-01-01", ref: "" }, school: { on: "2027-01-01", ref: "" } },
    });
    expect(text(html).match(/Then: /g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("says the same as the emergency page's bullying and picture cards", () => {
    expect(SHARED.adult).toBe(BULLYING_HELP.ADULT);
    expect(SHARED.staff).toBe(PICTURE_HELP.SCHOOL_STAFF);
    expect(SHARED.staffPicture).toBe(PICTURE_HELP.STAFF);
    expect(BULLYING_HELP.CEOP_SCOPE).toContain(SHARED.notTwice);
    expect(text(shown(bullying, { crime: "yes" }))).toContain(BULLYING_HELP.BLACKMAIL.ask);
    expect(text(shown(picture, { kind: "other", pressure: "yes" }))).toContain(PICTURE_HELP.BLACKMAIL.ask);
  });
  it("uses the helpline numbers checked at source, and never the wrong Wales number", () => {
    const all = JSON.stringify([sharedWords, accountWords, bullyingWords]);
    expect(all).toContain("0808 80 10 800");
    expect(all).not.toContain("0808 80 10 100");
  });
});
