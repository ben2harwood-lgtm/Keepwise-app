import { beforeEach, describe, expect, it, vi } from "vitest";

// The full version, for when keeping answers is switched on.
vi.mock("../lib/first-phone/keep-switch", () => ({ KEEP_ANSWERS: true }));
import { getCourses, getTools, getConversations, getMemberSchema, getMemberValidationSchema } from "../lib/member/content";
import { MEMBER_KEY, emptyBackup, parseMember, parseBackupFile, parseBackup, parsePhoneProgress, toolDefaults, validField } from "../lib/member/state";
import { answersKept, readAnswers, setAnswers } from "../lib/first-phone/browser";
import { STORAGE_KEY } from "../lib/first-phone/choices";
import { PROGRESS_KEY } from "../lib/first-phone/progress";
import { readBackup, restoreBackup } from "../lib/member/browser";
const schema = getMemberSchema();
const choices = { ageBand: "13-14", childPhone: "android", parentPhone: "iphone", apps: ["youtube", "roblox"] };
function filled() {
  const backup = emptyBackup();
  backup.choices = { ...choices, apps: [...choices.apps] } as typeof backup.choices;
  backup.member.lessons = Object.fromEntries(getCourses().flatMap((course) => course.lessons.map((_, i) => [`${course.id}:${i}`, "2026-11-14"])));
  backup.member.tools = Object.fromEntries(getTools().filter((tool) => tool.fields).map((tool) => [tool.id, toolDefaults(tool)]));
  backup.member.practice = Object.fromEntries(getConversations().map((item) => [item.id, "1"]));
  backup.progress.completed = Object.fromEntries(schema.phoneStepKeys.map((key, i) => [key, i % 2 ? null : "2026-11-14"]));
  return backup;
}
function file(value: unknown) { return parseBackupFile(JSON.stringify(value), schema); }
describe("strict local backup validation", () => {
  it("round trips every approved field, dated/shared ticks and all fixed choices", () => {
    expect(file(filled())).toEqual(filled());
    expect(file(emptyBackup())).toEqual(emptyBackup());
  });
  it.each(["childName", "school", "dob", "notes", "screenshot", "__proto__", "constructor"])("rejects unknown field %s at every persisted level", (key) => {
    for (const path of [[], ["member"], ["choices"], ["progress"], ["member", "tools", "gaming-spending"]]) {
      const backup = filled(); let target: Record<string, unknown> = backup as unknown as Record<string, unknown>;
      for (const part of path) target = target[part] as Record<string, unknown>;
      Object.defineProperty(target, key, { value: "Fictional identifying text", enumerable: true });
      expect(file(backup)).toBeNull();
    }
  });
  it("rejects held or unknown lesson ids, branches and tool values", () => {
    const b = filled();
    b.member.lessons["recognising-pressure-and-manipulation:0"] = "2026-11-14";
    expect(file(b)).toBeNull();
    for (const branch of ["2", "-1", "first", "A fictional child's name", 0, null]) {
      const b = filled(); b.member.practice["phone-before-box"] = branch as string; expect(file(b)).toBeNull();
    }
    const badTool = filled(); badTool.member.tools["gaming-spending"].period = "A fictional school"; expect(file(badTool)).toBeNull();
    const extraTick = filled(); extraTick.progress.completed["today:fictional-name"] = null; expect(file(extraTick)).toBeNull();
    const extraBranch = filled(); extraBranch.member.practice["free-text"] = "0"; expect(file(extraBranch)).toBeNull();
  });
  it("rejects missing fields, unsupported versions, false dates, and invalid shared choices", () => {
    for (const day of ["2026-02-30", "2026-13-01", "yesterday", "2026-11-14T00:00:00Z", "2026-1-01", "0001-01-01", "0099-01-01", 14]) {
      const b = filled(); b.progress.completed[schema.phoneStepKeys[0]] = day as string; expect(file(b)).toBeNull();
      const c = filled(); c.member.lessons[schema.lessonKeys[0]] = day as string; expect(file(c)).toBeNull();
    }
    for (const modify of [
      (b: any) => { delete b.progress; }, (b: any) => { b.version = 2; }, (b: any) => { b.member.version = 0; },
      (b: any) => { b.choices.apps = ["roblox", "roblox"]; }, (b: any) => { b.choices.ageBand = "2013-01-01"; },
      (b: any) => { b.choices.childPhone = "other"; }, (b: any) => { b.choices.parentPhone = "someone"; },
      (b: any) => { b.progress.activeStage = "arbitrary"; }, (b: any) => { delete b.member.tools["gaming-spending"].period; },
    ]) { const b = filled(); modify(b); expect(file(b)).toBeNull(); }
  });
  it("accepts only bounded canonical currency strings, never arbitrary text or nonfinite values", () => {
    const field = getTools().find((tool) => tool.id === "gaming-spending")!.fields![0];
    for (const value of ["0.00", "12.34", "10000.00"]) expect(validField(field, value)).toBe(true);
    for (const value of ["", "-1.00", "10000.01", "0.001", "1e3", "£12", "12", "NaN", "00.00", 12, Infinity, null]) expect(validField(field, value)).toBe(false);
  });
  it("carries forward only known July tick keys with no invented dates", () => {
    const b = filled();
    const july = { version: 1, activeStage: "agreement", completed: [schema.phoneStepKeys[0], schema.phoneStepKeys[2]] };
    expect(parsePhoneProgress(july, schema)).toEqual({ version: 2, activeStage: "agreement", completed: { [schema.phoneStepKeys[0]]: null, [schema.phoneStepKeys[2]]: null } });
    expect(parsePhoneProgress({ ...july, completed: ["arbitrary text"] }, schema)).toBeNull();
    expect(parsePhoneProgress({ ...july, completed: [schema.phoneStepKeys[0], schema.phoneStepKeys[0]] }, schema)).toBeNull();
    expect(parseBackup({ ...b, progress: july }, schema)?.progress.version).toBe(2);
  });
  it("rejects invalid JSON, arrays, null, oversized files, and nested primitive shapes", () => {
    for (const value of ["{", "[]", "null", "x".repeat(64001), 17]) expect(parseBackupFile(value, schema)).toBeNull();
    for (const value of [null, [], "text", { version: 1 }, { version: 1, lessons: [], tools: {}, practice: {} }]) expect(parseMember(value, schema)).toBeNull();
  });
});

describe("actual existing storage contracts", () => {
  let store: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    store = new Map();
    storage = { getItem: vi.fn((key: string) => store.get(key) ?? null), setItem: vi.fn((key: string, value: string) => { store.set(key, value); }), removeItem: vi.fn((key: string) => { store.delete(key); }) };
    vi.stubGlobal("window", { localStorage: storage });
  });
  it("restores a household download for this visit without carrying consent into the replacement", async () => {
    setAnswers(filled().choices);
    const backup = readBackup(schema);
    restoreBackup(backup, schema);
    expect(readBackup(schema)).toEqual(backup);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(answersKept()).toBe(false);
    setAnswers(filled().choices, true);
    const replacement = filled();
    replacement.choices!.childPhone = "iphone";
    restoreBackup(replacement, schema);
    // A08 F3 (25 Dec): the answers this device was keeping, and their Keep tick, stay; the file's answers don't replace them.
    expect(readAnswers()).toEqual(filled().choices);
    expect(answersKept()).toBe(true);
    expect(store.has(STORAGE_KEY)).toBe(true);
    vi.resetModules();
    expect((await import("../lib/first-phone/browser")).readAnswers()).toEqual(filled().choices);
  });
  it("writes only progress and member data on restore, and the third key only on opt-in", () => {
    restoreBackup(filled(), schema);
    expect([...store.keys()].sort()).toEqual([MEMBER_KEY, PROGRESS_KEY].sort());
    expect(readBackup(schema)).toEqual(filled());
    setAnswers(readAnswers(), true);
    expect([...store.keys()].sort()).toEqual([MEMBER_KEY, STORAGE_KEY, PROGRESS_KEY].sort());
    expect(readBackup(schema)).toEqual(filled());
    expect(storage.setItem).toHaveBeenCalledTimes(3);
  });
  it("does not change existing bytes for an invalid backup", () => {
    restoreBackup(filled(), schema);
    setAnswers(readAnswers(), true);
    const before = new Map(store);
    const bad = filled(); bad.progress.completed.name = "fictional";
    expect(() => restoreBackup(bad, schema)).toThrow(); expect(store).toEqual(before);
  });
  it("restores prior bytes if any write fails", () => {
    restoreBackup(filled(), schema);
    setAnswers(readAnswers(), true);
    const before = new Map(store);
    // Clearing removes the ticks' record, so a late save elsewhere can see that it went. The last removal fails here.
    const remove = storage.removeItem.getMockImplementation()!;
    storage.removeItem.mockImplementation((key: string) => { if (key === PROGRESS_KEY) throw new Error("quota"); remove(key); });
    expect(() => restoreBackup(emptyBackup(), schema, { clear: true })).toThrow("quota");
    storage.removeItem.mockImplementation(remove);
    expect(store).toEqual(before);
    expect(answersKept()).toBe(true);
  });
  it("removes temporary first-phone answers on household clear or replacement", () => {
    setAnswers(filled().choices);
    expect(readAnswers()).toEqual(filled().choices);
    expect(readBackup(schema).choices).toEqual(filled().choices);
    expect(store.has(STORAGE_KEY)).toBe(false);
    restoreBackup(emptyBackup(), schema);
    expect(readAnswers()).toBeNull();
    expect(readBackup(schema).choices).toBeNull();
  });
  it("clears the same shared choices rather than saving a second plan", () => {
    restoreBackup(filled(), schema); restoreBackup(emptyBackup(), schema);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(readBackup(schema)).toEqual(emptyBackup());
  });
  it("refuses corrupt or child-identifying state already present in the browser", () => {
    store.set(STORAGE_KEY, '{"childName":"Fictional"}'); expect(() => readBackup(schema)).toThrow();
    store.clear(); store.set(PROGRESS_KEY, '{"version":2,"activeStage":"today","completed":{"name":"2026-11-14"}}');
    expect(() => readBackup(schema)).toThrow();
  });
});

describe("validation schema for pages that anyone can open", () => {
  const stripped = getMemberValidationSchema();
  it("carries no tool field or choice label", () => {
    const text = JSON.stringify(stripped);
    for (const tool of getTools()) for (const field of tool.fields ?? []) {
      expect(text).not.toContain(JSON.stringify(field.label));
      for (const [, label] of field.choices ?? []) expect(text).not.toContain(JSON.stringify(label));
    }
    expect(stripped.tools.flatMap((tool) => tool.fields).every((field) => field.label === "")).toBe(true);
  });
  it("parses saved progress exactly as the full schema does", () => {
    const states: unknown[] = [filled().member, emptyBackup().member];
    for (const tool of getTools().filter((item) => item.fields)) {
      for (const field of tool.fields!) {
        const values = [...(field.choices ?? []).map(([id]) => id), "0.00", "12.34", "10000.01", "A fictional school", "", null];
        for (const value of values) {
          const member = filled().member;
          member.tools[tool.id] = { ...toolDefaults(tool), [field.key]: value as string };
          states.push(member);
        }
      }
    }
    const held = filled().member; held.lessons["recognising-pressure-and-manipulation:0"] = "2026-11-14"; states.push(held);
    const branch = filled().member; branch.practice["phone-before-box"] = "9"; states.push(branch);
    expect(states.length).toBeGreaterThan(100);
    for (const state of states) {
      for (const readers of [undefined, {}]) {
        const value = readers ? { ...(state as object), version: 2, slices: {} } : state;
        expect(parseMember(value, { ...stripped, sliceReaders: readers })).toEqual(parseMember(value, { ...schema, sliceReaders: readers }));
      }
    }
    expect(states.some((state) => parseMember(state, stripped) !== null)).toBe(true);
    expect(states.some((state) => parseMember(state, stripped) === null)).toBe(true);
  });
});
