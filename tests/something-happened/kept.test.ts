import "./full-version";
import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { deleteRecords, deleteSeen, exclusive, inIncidentTurn, keepRecord, keptProblems, openRecord, sweepRecords } from "../../features/something-happened/browser";
import { INCIDENT_KEYS, incidentKey, PROBLEMS } from "../../features/something-happened/key";
import { emptyAccount, parseAccount } from "../../features/something-happened/logic/account";
import { emptyBullying, parseBullying } from "../../features/something-happened/logic/bullying";
import { changedPicture, emptyPicture, keepablePicture, parsePicture } from "../../features/something-happened/logic/picture";
import { emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { openProblem } from "../../features/something-happened/open";
import { beginSignOut, openBrowser } from "../../lib/household/browser-privacy";
import { readBackup, restoreBackup } from "../../lib/member/browser";
import { emptyBackup } from "../../lib/member/state";

const schema = { lessonKeys: [], practice: [], tools: [], phoneStepKeys: [], sliceReaders };
const attach = async () => "attach" as const;
const signIn = (id: string) => openBrowser(async () => ({ owner: id, backup: btoa(id.repeat(32)), expires: Date.now() + 60_000 }), attach);
const signOut = () => { beginSignOut(); return openBrowser(async () => null, attach, true); };
const slot = { problem: "money", parse: parseRecord } as const;
const stored = () => window.localStorage.getItem(incidentKey("money"));

const record: PathRecord = {
  startedOn: null, who: "child", nation: "scotland", payment: "transfer", contacts: { bank: { on: "2027-01-11", ref: "AB 123" } }, noBank: false,
  promisedOn: "2027-01-15", arrivesOn: null, paused: false, outcome: null, replyOn: null, finalOn: null, settled: false, secure: ["password"], keep: [], checkIns: ["today"], noReport: false, before: [],
};
function keep(value = record, today = "2027-01-11", finished = false) {
  const written = keepRecord(slot, value, stored(), finished, today);
  if (written.state !== "kept") throw new Error(written.state);
  return written;
}

beforeEach(async () => {
  const storage = () => { const map = new Map<string, string>(); return {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  }; };
  vi.stubGlobal("window", { dispatchEvent: () => true, localStorage: storage(), sessionStorage: storage() });
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("navigator", { locks: { request: async (_name: string, ...rest: unknown[]) => (rest.at(-1) as () => unknown)() } });
  await signIn("a");
});
afterEach(() => vi.unstubAllGlobals());

describe("keeping a record on the device", () => {
  it("keeps nothing until asked, then gives the same record back", () => {
    expect(openRecord(slot, "2027-01-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
    keep();
    expect(openRecord(slot, "2027-01-12")).toMatchObject({ state: "kept", record, endsOn: "2028-01-11" });
  });
  it("doesn't restart the 12 months by opening it or writing it back unchanged", () => {
    const raw = keep().raw;
    expect(keep(record, "2027-06-01").raw).toBe(raw);
    openRecord(slot, "2027-06-02");
    expect(stored()).toBe(raw);
    expect(keep({ ...record, nation: "ni" }, "2027-06-01").endsOn).toBe("2028-06-01");
  });
  it("never brings back a record another tab deleted, or writes over one it hasn't seen", () => {
    const { raw } = keep();
    window.localStorage.removeItem(incidentKey("money"));
    expect(keepRecord(slot, { ...record, nation: "ni" }, raw, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(stored()).toBeNull();
    const other = keep({ ...record, who: "me" }).raw;
    expect(keepRecord(slot, record, null, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(keepRecord(slot, record, raw, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(stored()).toBe(other);
  });
  it("never gives a record that ran out while its page was open another year", () => {
    const { raw } = keep();
    expect(keepRecord(slot, { ...record, nation: "ni" }, raw, false, "2028-01-11")).toEqual({ state: "conflict" });
    expect(stored()).toBeNull();
  });
  it("keeps nothing in a browser that can't make its tabs take turns", () => {
    vi.stubGlobal("navigator", {});
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    expect(stored()).toBeNull();
  });
  it("says so when the browser won't keep or delete it", () => {
    window.localStorage.setItem = () => { throw new Error("full"); };
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    window.localStorage.setItem = () => undefined;
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    window.localStorage.getItem = () => "still here";
    expect(deleteRecords()).toBe(false);
  });
});

describe("deleting it", () => {
  it("goes at once when asked", () => {
    keep();
    expect(deleteRecords()).toBe(true);
    expect(stored()).toBeNull();
  });
  it("never deletes a newer copy than the one the adult was asked about", () => {
    const { raw } = keep();
    const newer = keep({ ...record, nation: "ni" }).raw;
    expect(deleteSeen("money", raw)).toBe("changed");
    expect(stored()).toBe(newer);
    expect(deleteSeen("money", newer)).toBe("deleted");
    expect(stored()).toBeNull();
    expect(deleteSeen("money", newer)).toBe("deleted");
  });
  it("goes at sign-out, and can't be written while signed out", async () => {
    keep();
    beginSignOut();
    expect(openRecord(slot, "2027-01-11").state).toBe("unavailable");
    await signOut();
    expect(stored()).toBeNull();
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    expect(stored()).toBeNull();
  });
  it("goes when another adult signs in", async () => {
    keep();
    await signIn("b");
    expect(stored()).toBeNull();
    expect(openRecord(slot, "2027-01-11")).toEqual({ state: "none" });
  });
  it("stays for the same adult whose session only ended, but can't be opened until they sign in", async () => {
    keep();
    expect(await openBrowser(async () => null, attach)).toBe("expired");
    expect(openRecord(slot, "2027-01-11").state).toBe("unavailable");
    await signIn("a");
    expect(openRecord(slot, "2027-01-11").state).toBe("kept");
  });
  it("goes 12 months after the last change", () => {
    keep();
    sweepRecords("2028-01-10");
    expect(stored()).not.toBeNull();
    sweepRecords("2028-01-11");
    expect(stored()).toBeNull();
  });
  it("goes 30 days after the last step, counted from the day it was finished", () => {
    expect(keep(record, "2027-03-01", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, nation: "ni" }, "2027-03-10", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, checkIns: [] }, "2027-03-11").endsOn).toBe("2028-03-11");
    keep(record, "2027-03-12", true);
    expect(openRecord(slot, "2027-04-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
  });
  it("isn't put off by a clock that was once wrong", () => {
    keep(record, "2031-01-01");
    expect(openRecord(slot, "2027-01-11")).toMatchObject({ state: "kept", endsOn: "2028-01-11" });
    // The wrong clock may be today's instead, so the record's own dates are left as they were.
    expect(JSON.parse(stored()!).changedOn).toBe("2031-01-01");
    expect(openRecord(slot, "2031-01-02")).toMatchObject({ state: "kept", endsOn: "2032-01-01" });
    sweepRecords("2028-01-10");
    expect(stored()).not.toBeNull();
    sweepRecords("2028-01-11");
    expect(stored()).toBeNull();
    keep();
    // A clock that is briefly slow must not bring the deletion forward either.
    const { raw } = keep({ ...record, nation: "ni" }, "2027-03-01", true);
    expect(openRecord(slot, "2027-01-20")).toMatchObject({ endsOn: "2027-03-31" });
    expect(stored()).toBe(raw);
  });
  it("is swept when any signed-in part of the site opens, and by Household's clear everything", () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    const gate = read("components/household/BrowserBoundary.tsx");
    // Loading it only when a record exists would show the server that one does.
    expect(gate).not.toMatch(/INCIDENT_KEYS|member:incident/);
    expect(gate).toContain("void dropOldRecord();");
    // Signed out, only this device's clock could say what day it is, and a wrong one would delete a good record.
    expect(gate).toContain("if (serverTimeKnown()) exclusive(() => sweepRecords(), () => undefined)");
    // It waits for the account check, which brings the server's date.
    expect(gate).toMatch(/trustServerTime\(account\?\.now, asked\);[\s\S]*\}\)\.finally\(\(\) => \{ if \(!gone\) void dropOldRecord\(\); \}\);/);
    // Clear everything tries the records whatever happened to course progress, and when the check can't read them
    // (Astra B03 J03-2): tests/household/astra-26-dec.test.tsx.
    // Only records the dialog listed when it opened are deleted (Astra R40 J01-5).
    expect(read("components/MemberHousehold.tsx")).toContain('return scope === "all" ? clearRest(forgetCourseProgress, hasIncidents, () => deleteRecords(), incidents !== null) : [];');
    expect(read("components/MemberHousehold.tsx")).toContain("else if (!deleteIncidents()) left.push(INCIDENTS_LEFT);");
    expect(read("components/MemberHousehold.tsx")).toContain("inTurn(() => inIncidentTurn(() => {");
  });
  it("tries every record, even when one won't go", () => {
    window.localStorage.setItem(incidentKey("money"), "x");
    window.localStorage.setItem(incidentKey("phone"), "x");
    const remove = window.localStorage.removeItem;
    window.localStorage.removeItem = (key: string) => { if (key === incidentKey("money")) throw new Error("stuck"); remove(key); };
    expect(deleteRecords()).toBe(false);
    expect(window.localStorage.getItem(incidentKey("phone"))).toBeNull();
  });
});

describe("one record for each problem", () => {
  const bullying = { problem: "bullying", parse: parseBullying } as const;
  const account = { problem: "account", parse: parseAccount } as const;
  it("keeps, opens and deletes them separately", () => {
    keep();
    expect(keptProblems()).toEqual(["money"]);
    const child = { ...emptyBullying, startedOn: "2027-01-12", crime: "no" as const };
    expect(keepRecord(bullying, child, null, false, "2027-01-12").state).toBe("kept");
    expect(openRecord(bullying, "2027-01-12")).toMatchObject({ record: child });
    expect(openRecord(slot, "2027-01-12")).toMatchObject({ record });
    expect(openRecord(account, "2027-01-12")).toEqual({ state: "none" });
    expect(deleteRecords(["money"])).toBe(true);
    expect(keptProblems()).toEqual(["bullying"]);
  });
  it("tells the dashboard only that something is open, and the soonest day", () => {
    expect(openProblem("2027-01-12")).toBeNull();
    keepRecord(account, { ...emptyAccount, startedOn: "2027-01-11", money: "no", email: "done", access: "in", lock: ["password", "signout"],
      others: ["details", "same", "twostep", "devices"], warned: true, noReport: true }, null, false, "2027-01-11");
    expect(openProblem("2027-01-12")).toEqual({ on: "2027-01-18" });
    expect(openProblem("2027-01-19")).toEqual({ on: null });
    keepRecord(bullying, emptyBullying, null, false, "2027-01-12");
    expect(openProblem("2027-01-12")).toEqual({ on: null });
  });
  it("sweeps each on its own date, and clears them all at sign-out or from Household", async () => {
    const keepAll = () => {
      keep(record, "2027-01-11");
      keepRecord(bullying, emptyBullying, null, false, "2027-02-11");
      keepRecord(account, emptyAccount, null, false, "2027-03-11");
    };
    keepAll();
    sweepRecords("2028-01-11");
    expect(keptProblems()).toEqual(["account", "bullying"]);
    keepAll();
    expect(deleteRecords()).toBe(true);
    expect(keptProblems()).toEqual([]);
    keepAll();
    await signOut();
    for (const problem of PROBLEMS) expect(window.localStorage.getItem(incidentKey(problem))).toBeNull();
  });
});

describe("a damaged or altered record", () => {
  const good = { version: 1, changedOn: "2027-01-11", finishedOn: null, record };
  it.each<[string, unknown]>([
    ["another version", { ...good, version: 2 }],
    ["an extra field", { ...good, record: { ...record, name: "Sam" } }],
    ["an unknown choice", { ...good, record: { ...record, payment: "cheque" } }],
    ["a card number", { ...good, record: { ...record, contacts: { bank: { on: "2027-01-11", ref: "4111 1111 1111 1111" } } } }],
    ["a message as a reference", { ...good, record: { ...record, contacts: { bank: { on: "2027-01-11", ref: "he said: <b>pay</b>" } } } }],
    ["a repeated tick", { ...good, record: { ...record, secure: ["code", "code"] } }],
    ["far too long", `${JSON.stringify(good)}${" ".repeat(17_000)}`],
  ])("isn't opened, overwritten or quietly deleted: %s", (_, value) => {
    const raw = typeof value === "string" ? value : JSON.stringify(value);
    window.localStorage.setItem(incidentKey("money"), raw);
    expect(openRecord(slot, "2027-01-11")).toEqual({ state: "unreadable", raw });
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "conflict" });
    expect(stored()).toBe(raw);
    expect(deleteRecords()).toBe(true);
  });
  it.each<[string, string]>([
    ["not JSON", "{AB 123"], ["no date", JSON.stringify({ ...good, changedOn: "soon" })], ["not a record", "7"],
    ["a damaged finish date", JSON.stringify({ ...good, finishedOn: 5 })],
  ])("empties one that nothing can open or date, says so, and lets it go after 30 days: %s", (_, raw) => {
    window.localStorage.setItem(incidentKey("money"), raw);
    expect(openRecord(slot, "2027-01-11")).toMatchObject({ state: "unreadable" });
    expect(stored()).not.toMatch(/AB 123|scotland/);
    // The notice that something was lost isn't a record to carry on with.
    expect(keptProblems()).toEqual([]);
    sweepRecords("2027-02-09");
    expect(stored()).not.toBeNull();
    sweepRecords("2027-02-10");
    expect(stored()).toBeNull();
  });
  it("goes on time in every slot, even if it's another version or far too long", () => {
    for (const key of INCIDENT_KEYS) window.localStorage.setItem(key, JSON.stringify({ ...good, version: 9, more: "x".repeat(9_000) }));
    sweepRecords("2028-01-10");
    expect(INCIDENT_KEYS.every((key) => window.localStorage.getItem(key))).toBe(true);
    sweepRecords("2028-01-11");
    expect(INCIDENT_KEYS.some((key) => window.localStorage.getItem(key))).toBe(false);
  });
  it("still goes on time, because the clean-up reads only its dates", () => {
    window.localStorage.setItem(incidentKey("money"), JSON.stringify({ ...good, record: { ...record, payment: "cheque" } }));
    sweepRecords("2028-01-10");
    expect(stored()).not.toBeNull();
    sweepRecords("2028-01-11");
    expect(stored()).toBeNull();
  });
  it("reads every record the page can make", () => {
    expect(parseAccount(emptyAccount)).toEqual(emptyAccount);
    expect(parseBullying(emptyBullying)).toEqual(emptyBullying);
    expect(parseRecord(emptyRecord)).toEqual(emptyRecord);
    expect(parseRecord(record)).toEqual(record);
  });
});

it("tells the dashboard about the soonest step in anyone's plan", () => {
  const over: PathRecord = { ...record, who: "me", contacts: { ...record.contacts, report: record.contacts.bank }, outcome: "refunded", secure: ["password", "code", "card", "device"], keep: ["messages", "numbers", "payment"], checkIns: ["today", "week", "month"] };
  keep(over, "2027-01-11", true);
  expect(openProblem("2027-01-12")).toBeNull();
  keep({ ...over, before: [record] }, "2027-01-11", false);
  expect(openProblem("2027-01-12")).toEqual({ on: null });
});

describe("a picture of a child", () => {
  const picture = { problem: "picture", parse: parsePicture, keepable: keepablePicture } as const;
  const answered = { ...emptyPicture, startedOn: "2027-01-11", kind: "sexual" as const, pressure: "yes" as const, advice: "yes" as const, contacts: { police: { on: "2027-01-11", ref: "P 1" } }, covered: "yes" as const };
  it("never stores what it shows or whether there were threats, and asks again", () => {
    keepRecord(picture, answered, null, false, "2027-01-11");
    expect(window.localStorage.getItem(incidentKey("picture"))).not.toMatch(/sexual|"(pressure|advice|kind)":"/);
    const found = openRecord(picture, "2027-01-12");
    expect(found).toMatchObject({ state: "kept", record: { kind: null, pressure: null, advice: null, contacts: answered.contacts } });
    // Answering again never loses the call already made, or decides for the adult whether it covers this.
    if (found.state === "kept") expect(changedPicture(found.record, { pressure: "yes" })).toMatchObject({ contacts: answered.contacts, covered: null, earlierPolice: [] });
  });
  it("follows whether it's finished, even though the answers that decide it aren't kept", () => {
    const raw = () => window.localStorage.getItem(incidentKey("picture"));
    const dates = () => JSON.parse(raw()!).finishedOn;
    const write = (finished: boolean | null, day: string) => keepRecord(picture, answered, raw(), finished, day);
    write(false, "2027-01-11");
    // Finished by an answer that isn't stored: due in 30 days, not 12 months.
    expect(write(true, "2027-02-11")).toMatchObject({ endsOn: "2027-03-13" });
    // Opening it again, before the questions are answered, changes nothing.
    const before = raw();
    write(null, "2027-02-12");
    expect(raw()).toBe(before);
    // A change opens it again, even while the page is still asking.
    keepRecord(picture, { ...answered, school: "no" }, before, null, "2027-02-12");
    expect(dates()).toBeNull();
    window.localStorage.setItem(incidentKey("picture"), before!);
    // So does a new threat.
    write(false, "2027-02-13");
    expect(dates()).toBeNull();
    expect(openProblem("2027-02-13")).not.toBeNull();
  });
  it("doesn't tell the dashboard that a finished one is open", () => {
    keepRecord(picture, answered, null, true, "2027-01-11");
    expect(openProblem("2027-01-12")).toBeNull();
  });
});

describe("taking turns", () => {
  it("never makes a change out of turn", async () => {
    const run = vi.fn(), busy = vi.fn();
    vi.stubGlobal("navigator", { locks: { request: async () => { throw new Error("denied"); } } });
    exclusive(run, busy);
    await Promise.resolve(); await Promise.resolve();
    expect(run).not.toHaveBeenCalled();
    expect(busy).toHaveBeenCalledTimes(1);
    // Clear everything fails instead of clearing under another tab.
    await expect(inIncidentTurn(run)).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it("can still tidy up in a browser without locks, which never keeps a record", () => {
    const run = vi.fn();
    vi.stubGlobal("navigator", {});
    exclusive(run, () => undefined);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("tells this page about every change, even one that fails part way", () => {
    const told = vi.fn();
    window.dispatchEvent = told;
    keep();
    vi.stubGlobal("navigator", {});
    expect(() => exclusive(() => { window.localStorage.removeItem(incidentKey("money")); throw new Error("stuck"); }, () => undefined)).toThrow("stuck");
    expect(told).toHaveBeenCalled();
  });
});

describe("who else can see it", () => {
  it("is in no backup, and restoring one leaves it alone", () => {
    keep();
    const backup = readBackup(schema);
    expect(JSON.stringify(backup)).not.toMatch(/AB 123|scotland|incident/);
    const raw = stored();
    restoreBackup(emptyBackup(schema), schema);
    expect(stored()).toBe(raw);
  });
  it("is named by nothing except its own page, the clean-up and Household's clear", () => {
    expect(INCIDENT_KEYS.every((key) => key.startsWith("member:"))).toBe(true);
    for (const file of ["lib/sync/client.ts", "lib/member/browser.ts", "lib/household/backup.ts", "lib/household/browser-records.ts"]) {
      expect(readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"), file).not.toMatch(/something-happened|member:incident/);
    }
  });
});
