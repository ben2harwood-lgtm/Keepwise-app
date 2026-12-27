import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { deleteRecords, keepRecord, keptProblems, openRecord, sweepRecords } from "../../features/something-happened/browser";
import { INCIDENT_KEYS, incidentKey, PROBLEMS } from "../../features/something-happened/key";
import { emptyAccount, parseAccount } from "../../features/something-happened/logic/account";
import { emptyBullying, parseBullying } from "../../features/something-happened/logic/bullying";
import { emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { openProblem } from "../../features/something-happened/open";
import { beginSignOut, openBrowser } from "../../lib/household/browser-privacy";
import { readBackup, restoreBackup } from "../../lib/member/browser";
import { emptyBackup } from "../../lib/member/state";

const schema = { lessonKeys: [], practice: [], tools: [], phoneStepKeys: [], sliceReaders };
const attach = async () => "attach" as const;
const signIn = (id: string) => openBrowser(async () => ({ owner: id, backup: btoa(id.repeat(32)), expires: Date.now() + 60_000 }), attach);
const signOut = () => { beginSignOut(); return openBrowser(async () => null, attach); };
const slot = { problem: "money", parse: parseRecord } as const;
const stored = () => window.localStorage.getItem(incidentKey("money"));

const record: PathRecord = {
  who: "child", nation: "scotland", payment: "transfer", contacts: { bank: { on: "2027-01-11", ref: "AB 123" } }, promisedOn: "2027-01-15",
  outcome: null, finalOn: null, settled: false, secure: ["password"], keep: [], checkIns: ["today"],
};
function keep(value = record, today = "2027-01-11", finished = false) {
  const written = keepRecord(slot, value, stored(), finished, today);
  if (written.state !== "kept") throw new Error(written.state);
  return written;
}

beforeEach(async () => {
  const map = new Map<string, string>();
  vi.stubGlobal("window", { dispatchEvent: () => true, localStorage: {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  } });
  vi.stubGlobal("indexedDB", new IDBFactory());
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
    // A clock that is briefly slow must not bring the deletion forward either.
    const { raw } = keep({ ...record, nation: "ni" }, "2027-03-01", true);
    expect(openRecord(slot, "2027-01-20")).toMatchObject({ endsOn: "2027-03-31" });
    expect(stored()).toBe(raw);
  });
  it("is swept when any signed-in part of the site opens, and by Household's clear everything", () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    const gate = read("components/household/BrowserBoundary.tsx");
    expect(gate).toContain("void dropOldRecord();");
    expect(gate).toContain(".sweepRecords()");
    // Clear everything tries the records whatever happened to course progress, and when the check can't read them
    // (Astra B03 J03-2): tests/household/astra-26-dec.test.tsx.
    // Only records the dialog listed when it opened are deleted (Astra R40 J01-5).
    expect(read("components/MemberHousehold.tsx")).toContain('const left = scope === "all" ? clearRest(forgetCourseProgress, hasIncidents, () => deleteRecords(), incidents !== null) : [];');
    expect(read("components/MemberHousehold.tsx")).toContain("if (found !== false && shown && !deleteIncidents())");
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
    ["not JSON", "{"],
    ["another version", { ...good, version: 2 }],
    ["no date", { ...good, changedOn: "soon" }],
    ["an extra field", { ...good, record: { ...record, name: "Sam" } }],
    ["an unknown choice", { ...good, record: { ...record, payment: "cheque" } }],
    ["a card number", { ...good, record: { ...record, contacts: { bank: { on: "2027-01-11", ref: "4111 1111 1111 1111" } } } }],
    ["a message as a reference", { ...good, record: { ...record, contacts: { bank: { on: "2027-01-11", ref: "he said: <b>pay</b>" } } } }],
    ["a repeated tick", { ...good, record: { ...record, secure: ["code", "code"] } }],
    ["far too long", `${JSON.stringify(good)}${" ".repeat(5_000)}`],
  ])("isn't opened, overwritten or quietly deleted: %s", (_, value) => {
    const raw = typeof value === "string" ? value : JSON.stringify(value);
    window.localStorage.setItem(incidentKey("money"), raw);
    expect(openRecord(slot, "2027-01-11")).toEqual({ state: "unreadable" });
    expect(keepRecord(slot, record, null, false, "2027-01-11")).toEqual({ state: "conflict" });
    expect(stored()).toBe(raw);
    expect(deleteRecords()).toBe(true);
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
