import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { deleteRecords, deleteSeen, exclusive, inIncidentTurn, keepRecord, keptProblems, openRecord, storedVersion, sweepRecords, SWEPT, type Found, type Slot } from "../../features/something-happened/browser";
import { INCIDENT_KEYS, incidentKey, PROBLEMS, type Problem } from "../../features/something-happened/key";
import { answered, newBook, rechecked, type Book, type Entry } from "../../features/something-happened/logic/book";
import { emptyAccount, parseAccount } from "../../features/something-happened/logic/account";
import { emptyBullying, parseBullying } from "../../features/something-happened/logic/bullying";
import { changedPicture, emptyPicture, keepablePicture, parsePicture, type PictureRecord } from "../../features/something-happened/logic/picture";
import { emptyRecord, parseRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { openProblem } from "../../features/something-happened/open";
import { money as moneyPlan } from "../../features/something-happened/ui/money";
import { picture as picturePlan } from "../../features/something-happened/ui/picture";
import { beginSignOut, openBrowser } from "../../lib/household/browser-privacy";
import { INCIDENT_LOCK } from "../../lib/household/incident-lock";
import { trustServerTime } from "../../lib/household/server-day";
import { readBackup, restoreBackup } from "../../lib/member/browser";
import { emptyBackup } from "../../lib/member/state";

const schema = { lessonKeys: [], practice: [], tools: [], phoneStepKeys: [], sliceReaders };
const attach = async () => "attach" as const;
const signIn = (id: string) => openBrowser(async () => ({ owner: id, backup: btoa(id.repeat(32)), expires: Date.now() + 60_000 }), attach);
const signOut = () => { beginSignOut(); return openBrowser(async () => null, attach, true); };
const slot = { problem: "money", parse: parseRecord } as const;
const stored = (problem: Problem = "money") => window.localStorage.getItem(incidentKey(problem));
const kept = (problem?: Problem) => JSON.parse(stored(problem)!) as Record<string, unknown> & { plans: { done: boolean; record: Record<string, unknown> }[] };
/** What the server says the day is. Null: it couldn't be asked. */
const serverSays = (day: string | null) => trustServerTime(day === null ? undefined : Date.parse(`${day}T12:00:00Z`), performance.now(), Date.now());

const record: PathRecord = {
  startedOn: null, who: "child", nation: "scotland", payment: "transfer", contacts: { bank: { on: "2027-01-11", ref: "AB 123" } }, noBank: false,
  promisedOn: "2027-01-15", arrivesOn: null, paused: false, outcome: null, replyOn: null, finalOn: null, settled: false, secure: ["password"], keep: [], checkIns: ["today"], noReport: false,
};
const FIRST = "00000000000000a1", SECOND = "00000000000000a2";
const plan = <R>(value: R, done = false, id = FIRST): Entry<R> => ({ id, done, record: value });
/** Keeps it over whatever this page last saw, which is what is there now. */
function keep(value = record, day = "2027-01-11", done = false) { return keepIn(slot, [plan(value, done)], day); }
function keepIn<R>(where: Slot<R>, plans: Entry<R>[], day = "2027-01-11") {
  serverSays(day);
  sweepRecords();
  const written = keepRecord(where, plans, storedVersion(where.problem));
  if (written.state !== "kept") throw new Error(written.state);
  return { ...written, raw: stored(where.problem)! };
}
const on = (day: string) => { serverSays(day); return openRecord(slot); };
const sweep = (day: string | null) => { serverSays(day); sweepRecords(); };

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
  serverSays("2027-01-11");
  await signIn("a");
});
afterEach(() => vi.unstubAllGlobals());

describe("keeping a record on the device", () => {
  it("keeps nothing until asked, then gives the same plans back", () => {
    expect(on("2027-01-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
    keep();
    expect(on("2027-01-12")).toMatchObject({ state: "kept", plans: [plan(record)], endsOn: "2028-01-11" });
  });
  it("doesn't restart the 12 months by opening it or writing it back unchanged", () => {
    const { raw } = keep();
    expect(keep(record, "2027-06-01").raw).toBe(raw);
    on("2027-06-02");
    expect(stored()).toBe(raw);
    expect(keep({ ...record, nation: "ni" }, "2027-06-01").endsOn).toBe("2028-06-01");
  });
  it("never brings back a record another tab deleted, or writes over one it hasn't seen", () => {
    const { mark } = keep();
    window.localStorage.removeItem(incidentKey("money"));
    expect(keepRecord(slot, [plan({ ...record, nation: "ni" })], mark.version)).toEqual({ state: "conflict" });
    expect(stored()).toBeNull();
    // The same words kept again are still a different record: an old page can't take it over.
    const again = keep();
    expect(again.mark.made).not.toBe(mark.made);
    expect(keepRecord(slot, [plan({ ...record, nation: "ni" })], mark.version)).toEqual({ state: "conflict" });
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "conflict" });
    expect(stored()).toBe(again.raw);
  });
  it("gives every change a new version, and one mark for as long as the record lasts", () => {
    const first = keep(), second = keep({ ...record, nation: "ni" }), back = keep();
    expect(new Set([first.mark.version, second.mark.version, back.mark.version]).size).toBe(3);
    expect(back.mark.made).toBe(first.mark.made);
  });
  it("never gives a record that ran out while its page was open another year", () => {
    const { mark } = keep();
    serverSays("2028-01-11");
    expect(keepRecord(slot, [plan({ ...record, nation: "ni" })], mark.version)).toEqual({ state: "conflict" });
    expect(stored()).toBeNull();
  });
  it("keeps nothing in a browser that can't make its tabs take turns", () => {
    vi.stubGlobal("navigator", {});
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "failed" });
    expect(stored()).toBeNull();
  });
  it("says so when the browser won't keep or delete it", () => {
    window.localStorage.setItem = () => { throw new Error("full"); };
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "failed" });
    window.localStorage.setItem = () => undefined;
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "failed" });
    window.localStorage.getItem = () => "still here";
    expect(deleteRecords()).toBe(false);
  });
});

describe("whose record it is", () => {
  it("is never shown, changed or counted for another adult, and goes when they open the browser (roll-31 Q03 J01-9)", () => {
    keep();
    const theirs = JSON.stringify({ ...kept(), owner: "b" });
    window.localStorage.setItem(incidentKey("money"), theirs);
    expect(openProblem("2027-01-11")).toBeNull();
    expect(stored()).toBe(theirs);
    expect(on("2027-01-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
    window.localStorage.setItem(incidentKey("money"), theirs);
    expect(keptProblems()).toEqual([]);
  });
  it("can't be written by a page that checked before another tab signed out (roll-31 Q03 J01-9)", async () => {
    // A real queue for each lock, as a browser has.
    const queues = new Map<string, Promise<unknown>>(), order: string[] = [];
    const request = (name: string, ...rest: unknown[]) => {
      const work = rest.at(-1) as () => unknown;
      const turn = (queues.get(name) ?? Promise.resolve()).then(() => { order.push(name); return work(); });
      queues.set(name, turn.catch(() => undefined));
      return turn;
    };
    vi.stubGlobal("navigator", { locks: { request } });
    keep();
    // Another tab holds the turn, part way through saving, when this one clears the browser.
    let letGo = () => undefined as void;
    const held = request(INCIDENT_LOCK, () => new Promise<void>((done) => { letGo = done; }));
    const cleared = signIn("b");
    for (let i = 0; i < 50; i++) await new Promise((done) => setTimeout(done, 0));
    expect(stored()).not.toBeNull();
    window.localStorage.setItem(incidentKey("money"), JSON.stringify({ ...kept(), version: SECOND }));
    letGo();
    await held;
    await cleared;
    expect(stored()).toBeNull();
    expect(order.at(-1)).toBe(INCIDENT_LOCK);
  });
});

describe("deleting it", () => {
  it("goes at once when asked", () => {
    keep();
    expect(deleteRecords()).toBe(true);
    expect(stored()).toBeNull();
  });
  it("never deletes a newer copy than the one the adult was asked about", () => {
    const { mark } = keep();
    const newer = keep({ ...record, nation: "ni" });
    expect(deleteSeen("money", mark.version)).toBe("changed");
    expect(stored()).toBe(newer.raw);
    expect(deleteSeen("money", newer.mark.version)).toBe("deleted");
    expect(stored()).toBeNull();
    expect(deleteSeen("money", newer.mark.version)).toBe("deleted");
  });
  it("never deletes when it can't read what is there now (roll-61 Q06 J01-9)", () => {
    const { mark, raw } = keep();
    const read = window.localStorage.getItem;
    window.localStorage.getItem = (key: string) => { if (key === incidentKey("money")) throw new Error("no"); return read(key); };
    expect(deleteSeen("money", mark.version)).toBe("unchecked");
    expect(deleteSeen("money", null)).toBe("unchecked");
    window.localStorage.getItem = read;
    expect(stored()).toBe(raw);
  });
  it("goes at sign-out, and can't be written while signed out", async () => {
    keep();
    beginSignOut();
    expect(openRecord(slot).state).toBe("unavailable");
    await signOut();
    expect(stored()).toBeNull();
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "failed" });
    expect(stored()).toBeNull();
  });
  it("goes when another adult signs in", async () => {
    keep();
    await signIn("b");
    expect(stored()).toBeNull();
    expect(openRecord(slot)).toEqual({ state: "none" });
  });
  it("goes at sign-out in a browser that can't take turns too", async () => {
    keep();
    vi.stubGlobal("navigator", {});
    await signIn("b");
    expect(stored()).toBeNull();
  });
  it("stays for the same adult whose session only ended, but can't be opened until they sign in", async () => {
    keep();
    expect(await openBrowser(async () => null, attach)).toBe("expired");
    expect(openRecord(slot).state).toBe("unavailable");
    await signIn("a");
    expect(openRecord(slot).state).toBe("kept");
  });
  it("goes 12 months after the last change", () => {
    keep();
    sweep("2028-01-10");
    expect(stored()).not.toBeNull();
    sweep("2028-01-11");
    expect(stored()).toBeNull();
  });
  it("goes 30 days after the last step, counted from the day it was finished", () => {
    expect(keep(record, "2027-03-01", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, nation: "ni" }, "2027-03-10", true).endsOn).toBe("2027-03-31");
    expect(keep({ ...record, checkIns: [] }, "2027-03-11").endsOn).toBe("2028-03-11");
    keep(record, "2027-03-12", true);
    expect(on("2027-04-11")).toEqual({ state: "none" });
    expect(stored()).toBeNull();
  });
  it("never goes for its age on this device's word (roll-31 Q03 J01-8)", () => {
    const { raw } = keep(record, "2027-01-11", true);
    sweep(null);
    expect(openRecord(slot)).toMatchObject({ state: "kept", endsOn: "2027-02-10" });
    // The clock is moved on by two years after the server was asked.
    serverSays("2027-01-12");
    const real = Date.now;
    vi.spyOn(Date, "now").mockImplementation(() => real() + 2 * 365 * 86_400_000);
    sweepRecords();
    vi.restoreAllMocks();
    expect(stored()).toBe(raw);
  });
  it("waits for the server's day when it was kept without one, and counts from that", () => {
    serverSays(null);
    expect(keepRecord(slot, [plan(record, true)], null)).toMatchObject({ state: "kept", endsOn: null });
    expect(kept()).toMatchObject({ changedOn: null, finishedOn: null });
    const { version } = kept();
    expect(on("2027-03-01")).toMatchObject({ endsOn: "2027-03-31", mark: { version } });
    // A day far in the future can only be a mistake, and never keeps it longer.
    window.localStorage.setItem(incidentKey("money"), JSON.stringify({ ...kept(), changedOn: "2031-01-01", finishedOn: null, plans: [plan(record)] }));
    expect(on("2027-03-02")).toMatchObject({ endsOn: "2028-03-02" });
  });
  it("is swept when any signed-in part of the site opens, and by Household's clear everything", () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    const gate = read("components/household/BrowserBoundary.tsx");
    // Loading it only when a record exists would show the server that one does.
    expect(gate).not.toMatch(/INCIDENT_KEYS|member:incident/);
    expect(gate).toContain("void dropOldRecord();");
    expect(gate).toContain("exclusive(() => sweepRecords(), () => undefined)");
    // It waits for the account check, which brings the server's date.
    expect(gate).toMatch(/trustServerTime\(account\?\.now, asked, clock\);[\s\S]*\}\)\.finally\(\(\) => \{ if \(!gone\) void dropOldRecord\(\); \}\);/);
    // Clear everything tries the records whatever happened to course progress, and when the check can't read them
    // (Astra B03 J03-2): tests/household/astra-26-dec.test.tsx.
    // Only records the dialog listed when it opened are deleted (Astra R40 J01-5).
    expect(read("components/MemberHousehold.tsx")).toContain('return scope === "all" ? clearRest(forgetCourseProgress, hasIncidents, () => deleteRecords(), incidents !== null) : [];');
    expect(read("components/MemberHousehold.tsx")).toContain("else if (!deleteIncidents()) left.push(INCIDENTS_LEFT);");
    expect(read("components/MemberHousehold.tsx")).toContain("inTurn((alone) => inIncidentTurn(() => {");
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
    keepIn(bullying, [plan(child)]);
    expect(openRecord(bullying)).toMatchObject({ plans: [{ record: child }] });
    expect(openRecord(slot)).toMatchObject({ plans: [{ record }] });
    expect(openRecord(account)).toEqual({ state: "none" });
    expect(deleteRecords(["money"])).toBe(true);
    expect(keptProblems()).toEqual(["bullying"]);
  });
  it("tells the dashboard only that something is open, and the soonest day", () => {
    expect(openProblem("2027-01-12")).toBeNull();
    keepIn(account, [plan({ ...emptyAccount, startedOn: "2027-01-11", money: "no", email: "done", access: "in", lock: ["password", "signout"],
      others: ["details", "same", "twostep", "devices"], warned: true, noReport: true })]);
    expect(openProblem("2027-01-12")).toEqual({ on: "2027-01-18" });
    expect(openProblem("2027-01-19")).toEqual({ on: null });
    keepIn(bullying, [plan(emptyBullying)]);
    expect(openProblem("2027-01-12")).toEqual({ on: null });
  });
  it("tells the dashboard there is something to do now when a refund is late, not on its last day (roll-106 Q12 J01-2)", () => {
    keep({ ...record, secure: ["password", "code", "card", "device"], keep: ["details", "papers"], noReport: true, outcome: "agreed", paused: true, arrivesOn: "2027-04-01",
      checkIns: ["today", "week", "month"] }, "2027-01-20");
    expect(openProblem("2027-01-20")).toEqual({ on: null });
  });
  it("sweeps each on its own date, and clears them all at sign-out or from Household", async () => {
    const keepAll = () => {
      keep(record, "2027-01-11");
      keepIn(bullying, [plan(emptyBullying)], "2027-02-11");
      keepIn(account, [plan(emptyAccount)], "2027-03-11");
    };
    keepAll();
    sweep("2028-01-11");
    expect(keptProblems()).toEqual(["account", "bullying"]);
    expect(deleteRecords()).toBe(true);
    keepAll();
    expect(deleteRecords()).toBe(true);
    expect(keptProblems()).toEqual([]);
    keepAll();
    await signOut();
    for (const problem of PROBLEMS) expect(stored(problem)).toBeNull();
  });
});

describe("a plan each", () => {
  const theirs: PathRecord = { ...record, contacts: { bank: { on: "2027-01-12", ref: "CD 456" } } };
  it("keeps two children apart, and finishes only once both are (roll-31 Q03 J01-2)", () => {
    keepIn(slot, [plan(record, true), plan(theirs, false, SECOND)]);
    expect(openRecord(slot)).toMatchObject({ plans: [{ id: FIRST, record }, { id: SECOND, record: theirs }], endsOn: "2028-01-11" });
    expect(keepIn(slot, [plan(record, true), plan(theirs, true, SECOND)], "2027-02-01").endsOn).toBe("2027-03-03");
  });
  it("gives a finished plan its own 30 days when it joins a finished record", () => {
    keepIn(slot, [plan(record, true)], "2027-01-01");
    expect(keepIn(slot, [plan(record, true), plan(theirs, true, SECOND)], "2027-01-29").endsOn).toBe("2027-02-28");
  });
  it("tells the dashboard about the soonest step in anyone's plan that is still open", () => {
    const over: PathRecord = { ...record, who: "me", contacts: { ...record.contacts, report: record.contacts.bank }, outcome: "refunded", secure: ["password", "code", "card", "device"], keep: ["details", "papers"], checkIns: ["today", "week", "month"] };
    keep(over, "2027-01-11", true);
    expect(openProblem("2027-01-12")).toBeNull();
    keepIn(slot, [plan(over, true), plan(record, false, SECOND)]);
    expect(openProblem("2027-01-12")).toEqual({ on: null });
  });
  it("goes by the answers, not an old note that a plan was finished (roll-61 Q01 J01-1)", () => {
    // An answer corrected on the way in, so the bank call is still to make.
    const wrong = { ...record, contacts: {}, noBank: true, payment: "transfer" as const };
    keepIn(slot, [plan(record, true)]);
    window.localStorage.setItem(incidentKey("money"), JSON.stringify({ ...kept(), plans: [plan(wrong, true)] }));
    expect(openProblem("2027-01-12")).toEqual({ on: null });
    const found = openRecord(slot) as Found<PathRecord>;
    expect(found.plans[0].done).toBe(true);
    expect(rechecked(moneyPlan, found.plans)[0].done).toBe(false);
    // A picture plan whose private answers were never kept still goes by its note, and nothing changes needlessly.
    const quiet = [plan(emptyPicture, true)];
    expect(rechecked(picturePlan, quiet)).toBe(quiet);
    keepIn({ problem: "picture", parse: parsePicture }, [plan({ ...emptyPicture, startedOn: "2027-01-11" }, true)]);
    deleteRecords(["money"]);
    expect(openProblem("2027-01-12")).toBeNull();
  });
  it("keeps the corrected copy of every plan, and refuses two with one id (roll-31 Q03 J01-11)", () => {
    keepIn(slot, [plan(record), plan(theirs, false, SECOND)]);
    const all = kept();
    all.plans[1].record = { ...theirs, contacts: {}, noBank: true };
    window.localStorage.setItem(incidentKey("money"), JSON.stringify(all));
    // A bank transfer always has a bank to call.
    expect(openRecord(slot)).toMatchObject({ plans: [{}, { record: { noBank: false } }] });
    window.localStorage.setItem(incidentKey("money"), JSON.stringify({ ...all, plans: [all.plans[0], all.plans[0]] }));
    expect(openRecord(slot)).toEqual({ state: "unreadable" });
  });
});

describe("a damaged or altered record", () => {
  const good = { format: 1, owner: "a", made: FIRST, version: SECOND, changedOn: "2027-01-11", finishedOn: null, plans: [plan(record)] };
  const having = (more: object) => ({ ...good, plans: [plan({ ...record, ...more })] });
  it.each<[string, unknown]>([
    ["a newer release's", { ...good, format: 2 }],
    ["an extra field", having({ name: "Sam" })],
    ["an extra field beside a plan", { ...good, plans: [{ ...plan(record), name: "Sam" }] }],
    ["an unknown choice", having({ payment: "cheque" })],
    ["a card number", having({ contacts: { bank: { on: "2027-01-11", ref: "4111 1111 1111 1111" } } })],
    ["a message as a reference", having({ contacts: { bank: { on: "2027-01-11", ref: "he said: <b>pay</b>" } } })],
    ["a repeated tick", having({ secure: ["code", "code"] })],
    ["no plans", { ...good, plans: [] }],
    ["far too long", `${JSON.stringify(good)}${" ".repeat(130_000)}`],
  ])("isn't opened, overwritten or quietly deleted: %s", (_, value) => {
    const raw = typeof value === "string" ? value : JSON.stringify(value);
    window.localStorage.setItem(incidentKey("money"), raw);
    expect(openRecord(slot)).toEqual({ state: "unreadable" });
    expect(keepRecord(slot, [plan(record)], null)).toEqual({ state: "conflict" });
    expect(stored()).toBe(raw);
    expect(deleteSeen("money", storedVersion("money"))).toBe("deleted");
    expect(stored()).toBeNull();
  });
  it.each<[string, string]>([
    ["not JSON", "{AB 123"], ["no date", JSON.stringify({ ...good, changedOn: "soon" })], ["not a record", "7"],
    ["a damaged finish date", JSON.stringify({ ...good, finishedOn: 5 })], ["nobody's", JSON.stringify({ ...good, owner: undefined })],
  ])("empties one that nothing can open or date, says so, and lets it go after 30 days: %s", (_, raw) => {
    window.localStorage.setItem(incidentKey("money"), raw);
    expect(openRecord(slot)).toMatchObject({ state: "unreadable" });
    expect(stored()).not.toMatch(/AB 123|scotland/);
    // The notice that something was lost isn't a record to carry on with.
    expect(keptProblems()).toEqual([]);
    sweep("2027-02-09");
    expect(stored()).not.toBeNull();
    sweep("2027-02-10");
    expect(stored()).toBeNull();
  });
  it("goes on time in every slot, even if a newer release wrote it or it is far too long", () => {
    for (const key of INCIDENT_KEYS) window.localStorage.setItem(key, JSON.stringify({ ...good, format: 9, more: "x".repeat(9_000) }));
    sweep("2028-01-10");
    expect(INCIDENT_KEYS.every((key) => window.localStorage.getItem(key))).toBe(true);
    sweep("2028-01-11");
    expect(INCIDENT_KEYS.some((key) => window.localStorage.getItem(key))).toBe(false);
  });
  it("reads every record the page can make", () => {
    expect(parseAccount(emptyAccount)).toEqual(emptyAccount);
    expect(parseBullying(emptyBullying)).toEqual(emptyBullying);
    expect(parsePicture(emptyPicture)).toEqual(emptyPicture);
    expect(parseRecord(emptyRecord)).toEqual(emptyRecord);
    expect(parseRecord(record)).toEqual(record);
  });
});

describe("a picture of a child", () => {
  const picture = { problem: "picture", parse: parsePicture, keepable: keepablePicture } as const;
  const asked: PictureRecord = { ...emptyPicture, startedOn: "2027-01-11", kind: "sexual", pressure: "yes", advice: "yes", contacts: { police: { on: "2027-01-11", ref: "P 1" } }, covered: "yes" };
  it("never stores what it shows or whether there were threats, and asks again", () => {
    keepIn(picture, [plan(asked)]);
    expect(stored("picture")).not.toMatch(/sexual|"(pressure|advice|kind)":"/);
    const found = openRecord(picture);
    expect(found).toMatchObject({ state: "kept", plans: [{ record: { kind: null, pressure: null, advice: null, contacts: asked.contacts } }] });
    // Answering again never loses the call already made, or decides for the adult whether it covers this.
    if (found.state === "kept") expect(changedPicture(found.plans[0].record, { pressure: "yes" })).toMatchObject({ contacts: asked.contacts, covered: null, earlierPolice: [] });
  });
  it("opens again when a new threat is reported, though the answer itself is never stored (roll-31 Q03 J01-10)", () => {
    const over: PictureRecord = { ...emptyPicture, startedOn: "2027-01-11", talk: ["listened", "told"], contacts: { removal: { on: "2027-01-11", ref: "" } }, down: "yes", school: "no", checkIns: ["today", "week", "month"] };
    const answer = (book: Book<PictureRecord>, next: Partial<PictureRecord>) => answered(picturePlan, book, next, "2027-02-11");
    const all = answer(newBook(over), { kind: "other", pressure: "no" });
    expect(all.plans[0].done).toBe(true);
    const { mark } = keepIn(picture, [...all.plans], "2027-02-11");
    expect(openProblem("2027-02-12")).toBeNull();
    const again = openRecord(picture);
    if (again.state !== "kept") throw new Error(again.state);
    // Opening it changes nothing, though the questions are asked again.
    expect(keepRecord(picture, again.plans, mark.version)).toMatchObject({ mark, endsOn: "2027-03-13" });
    const worse = answer({ plans: again.plans, current: again.plans[0].id }, { pressure: "yes" });
    expect(JSON.stringify(keepablePicture(worse.plans[0].record))).toBe(JSON.stringify(again.plans[0].record));
    expect(keepRecord(picture, worse.plans, mark.version)).toMatchObject({ state: "kept", endsOn: "2028-02-11" });
    expect(kept("picture")).toMatchObject({ finishedOn: null });
    expect(stored("picture")).not.toContain('"pressure":"yes"');
    expect(openProblem("2027-02-12")).not.toBeNull();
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
    told.mockClear();
    vi.stubGlobal("navigator", {});
    expect(() => exclusive(() => { window.localStorage.removeItem(incidentKey("money")); throw new Error("stuck"); }, () => undefined)).toThrow("stuck");
    expect(told).toHaveBeenCalledWith(expect.objectContaining({ type: SWEPT }));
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

it("keeps the six keys the privacy list names, and no other (roll-83 Q02 J01-6)", () => {
  const list = JSON.parse(readFileSync("scripts/gate/privacy-allow.json", "utf8")) as { localStorage: Record<string, string> };
  const entry = Object.entries(list.localStorage).find(([key]) => key.startsWith("<dynamic key> in features/something-happened/browser.ts"))![1];
  expect((entry.match(/member:incident:\w+:v1/g) ?? []).sort()).toEqual([...INCIDENT_KEYS].sort());
});
