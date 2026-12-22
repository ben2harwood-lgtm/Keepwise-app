import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { deleteRecord, keepRecord, openRecord, sweepRecord } from "../../features/something-happened/browser";
import { INCIDENT_KEY } from "../../features/something-happened/key";
import { emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { beginSignOut, openBrowser } from "../../lib/household/browser-privacy";
import { readBackup, restoreBackup } from "../../lib/member/browser";
import { emptyBackup } from "../../lib/member/state";

const schema = { lessonKeys: [], practice: [], tools: [], phoneStepKeys: [], sliceReaders };
const attach = async () => "attach" as const;
const signIn = (id: string) => openBrowser(async () => ({ owner: id, backup: btoa(id.repeat(32)), expires: Date.now() + 60_000 }), attach);
const signOut = () => openBrowser(async () => null, attach, true);
const stored = () => window.localStorage.getItem(INCIDENT_KEY);

const record: PathRecord = {
  who: "child", nation: "scotland", payment: "transfer", contacts: { bank: { on: "2027-01-11", ref: "AB 123" } }, promisedOn: "2027-01-15",
  outcome: null, finalOn: null, settled: false, secure: ["password"], keep: [], checkIns: ["today"],
};
function keep(value = record, today = "2027-01-11", finished = false) {
  const written = keepRecord(value, stored(), finished, today);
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
    expect(openRecord("2027-01-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
    keep();
    expect(openRecord("2027-01-12")).toMatchObject({ state: "kept", record, endsOn: "2028-01-11" });
  });
  it("doesn't restart the 12 months by opening it or writing it back unchanged", () => {
    const raw = keep().raw;
    expect(keep(record, "2027-06-01").raw).toBe(raw);
    openRecord("2027-06-02");
    expect(stored()).toBe(raw);
    expect(keep({ ...record, nation: "ni" }, "2027-06-01").endsOn).toBe("2028-06-01");
  });
  it("never brings back a record another tab deleted, or writes over one it hasn't seen", () => {
    const { raw } = keep();
    window.localStorage.removeItem(INCIDENT_KEY);
    expect(keepRecord({ ...record, nation: "ni" }, raw, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(stored()).toBeNull();
    const other = keep({ ...record, who: "me" }).raw;
    expect(keepRecord(record, null, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(keepRecord(record, raw, false, "2027-01-12")).toEqual({ state: "conflict" });
    expect(stored()).toBe(other);
  });
  it("says so when the browser won't keep or delete it", () => {
    window.localStorage.setItem = () => { throw new Error("full"); };
    expect(keepRecord(record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    window.localStorage.setItem = () => undefined;
    expect(keepRecord(record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    window.localStorage.getItem = () => "still here";
    expect(deleteRecord()).toBe(false);
  });
});

describe("deleting it", () => {
  it("goes at once when asked", () => {
    keep();
    expect(deleteRecord()).toBe(true);
    expect(stored()).toBeNull();
  });
  it("goes at sign-out, and can't be written while signed out", async () => {
    keep();
    beginSignOut();
    expect(openRecord("2027-01-11").state).toBe("unavailable");
    await signOut();
    expect(stored()).toBeNull();
    expect(keepRecord(record, null, false, "2027-01-11")).toEqual({ state: "failed" });
    expect(stored()).toBeNull();
  });
  it("goes when another adult signs in", async () => {
    keep();
    await signIn("b");
    expect(stored()).toBeNull();
    expect(openRecord("2027-01-11")).toEqual({ state: "none" });
  });
  it("stays for the same adult whose session only ended, but can't be opened until they sign in", async () => {
    keep();
    expect(await openBrowser(async () => null, attach)).toBe("expired");
    expect(openRecord("2027-01-11").state).toBe("unavailable");
    await signIn("a");
    expect(openRecord("2027-01-11").state).toBe("kept");
  });
  it("goes 12 months after the last change", () => {
    keep();
    sweepRecord("2028-01-10");
    expect(stored()).not.toBeNull();
    sweepRecord("2028-01-11");
    expect(stored()).toBeNull();
  });
  it("goes 30 days after the last step, counted from the day it was finished", () => {
    expect(keep(record, "2027-03-01", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, nation: "ni" }, "2027-03-10", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, checkIns: [] }, "2027-03-11").endsOn).toBe("2028-03-11");
    keep(record, "2027-03-12", true);
    expect(openRecord("2027-04-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
  });
  it("isn't put off by a clock that was once wrong", () => {
    keep(record, "2031-01-01");
    expect(openRecord("2027-01-11")).toMatchObject({ state: "kept", endsOn: "2028-01-11" });
    // A clock that is briefly slow must not bring the deletion forward either.
    const { raw } = keep({ ...record, nation: "ni" }, "2027-03-01", true);
    expect(openRecord("2027-01-20")).toMatchObject({ endsOn: "2027-03-31" });
    expect(stored()).toBe(raw);
  });
  it("is swept when any signed-in part of the site opens, and by Household's clear everything", () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    const gate = read("components/household/BrowserBoundary.tsx");
    expect(gate).toContain("void dropOldRecord();");
    expect(gate).toContain(".sweepRecord()");
    expect(read("components/MemberHousehold.tsx")).toContain('scope === "all" && hasIncident() && !deleteRecord()');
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
    window.localStorage.setItem(INCIDENT_KEY, raw);
    expect(openRecord("2027-01-11")).toEqual({ state: "unreadable" });
    expect(keepRecord(record, null, false, "2027-01-11")).toEqual({ state: "conflict" });
    expect(stored()).toBe(raw);
    expect(deleteRecord()).toBe(true);
  });
  it("reads every record the page can make", () => {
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
    expect(INCIDENT_KEY.startsWith("member:")).toBe(true);
    for (const file of ["lib/sync/client.ts", "lib/member/browser.ts", "lib/household/backup.ts", "lib/household/browser-records.ts"]) {
      expect(readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"), file).not.toMatch(/something-happened|member:incident/);
    }
  });
});
