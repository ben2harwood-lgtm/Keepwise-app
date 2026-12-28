import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { restoreTemporaryAnswers } from "../../../lib/first-phone/browser";
import { PROGRESS_KEY } from "../../../lib/first-phone/progress";
import { STORAGE_KEY } from "../../../lib/first-phone/choices";
import {
  MAX_MEMBER_FILE_CHARS, MEMBER_KEY, MEMBER_SLICES_KEY, emptyBackup, parseBackup, parseBackupFile, parseMember,
} from "../../../lib/member/state";
import { downloadBackup, readBackup, readMember, restoreBackup, updateMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";

const legacySchema: MemberSchema = {
  lessonKeys: ["course:0"],
  tools: [{ id: "tool", fields: [{ key: "mode", label: "Mode", choices: [["one", "One"]] }] }],
  practice: [{ id: "practice", branches: ["0"] }],
  phoneStepKeys: ["today:step", "agreement:task"],
};
const readReview = (input: unknown) => {
  if (typeof input !== "object" || input === null || !("choice" in input) || Object.keys(input).length !== 1) return null;
  return input.choice === "later" || input.choice === "today" ? { choice: input.choice } : null;
};
const schema: MemberSchema = { ...legacySchema, sliceReaders: { "review-plan": readReview } };
/** Waits its turn where there are Web Locks (every current browser, and Node 24 on CI), and is done at once where there are none. */
const change = async (make: Parameters<typeof updateMember>[1]) => updateMember(schema, make);
const day = "2026-11-27";
const fixture = {
  version: 1,
  member: { version: 1, lessons: { "course:0": day }, tools: { tool: { mode: "one" } }, practice: { practice: "0" } },
  choices: { ageBand: "13-14", childPhone: "android", parentPhone: "iphone", apps: ["youtube"] },
  progress: { version: 2, activeStage: "agreement", completed: { "today:step": day, "agreement:task": null } },
};
function sliced(slices: unknown) {
  return { version: 2, member: { ...fixture.member, version: 2, slices }, choices: fixture.choices, progress: fixture.progress };
}
const today = { "review-plan": { choice: "today" } };

describe("sliced member backup", () => {
  it("previews a v1 backup with all existing values and an empty v2 slice map", () => {
    const original = JSON.stringify(fixture);
    expect(parseBackupFile(original, schema)).toEqual(sliced({}));
    expect(parseBackupFile(original, legacySchema)).toEqual(fixture);
    const july = { version: 1, activeStage: "today", completed: ["today:step"] };
    expect(parseBackup({ ...fixture, progress: july }, schema)?.progress.completed).toEqual({ "today:step": null });
  });

  it("round trips a registered slice and rejects version mismatches and unknown slices", () => {
    const backup = sliced(today);
    expect(parseBackupFile(JSON.stringify(backup), schema)).toEqual(backup);
    expect(parseBackup(backup, legacySchema)).toBeNull();
    expect(parseBackup({ ...backup, member: fixture.member }, schema)).toBeNull();
    expect(parseBackup({ ...backup, version: 1 }, schema)).toBeNull();
    expect(parseBackup(sliced({ ...today, retired: {} }), schema)).toBeNull();
    expect(parseBackup({ ...backup, childName: "Fictional" }, schema)).toBeNull();
    expect(parseBackup(sliced({ "review-plan": { choice: "today", childName: "Fictional" } }), schema)).toBeNull();
    expect(parseBackup(sliced({ "review-plan": null }), schema)).toBeNull();
  });

  it("uses only own, data-valued registrations and slice names", () => {
    const inherited: MemberSchema = { ...schema, sliceReaders: Object.create({ "review-plan": readReview }) };
    expect(parseBackup(sliced(today), inherited)).toBeNull();
    expect(parseBackup(sliced(Object.create(today)), schema)).toBeNull();
    const get = vi.fn(() => today["review-plan"]);
    const accessor = Object.defineProperty({}, "review-plan", { enumerable: true, get });
    expect(parseBackup(sliced(accessor), schema)).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(parseBackupFile(JSON.stringify(sliced(JSON.parse('{"__proto__":{"choice":"today"}}'))), schema)).toBeNull();
    const inheritedChoice = Object.create({ choice: "today" });
    expect(parseBackup(sliced({ "review-plan": inheritedChoice }), schema)).toBeNull();
  });

  it("bounds inputs before invoking the reader and rejects invalid projections", () => {
    const reader = vi.fn(() => ({ choice: "today" }));
    const registered = { ...schema, sliceReaders: { "review-plan": reader } };
    expect(parseBackup(sliced({ "review-plan": { text: "x".repeat(8001) } }), registered)).toBeNull();
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(parseBackup(sliced({ "review-plan": cycle }), registered)).toBeNull();
    expect(reader).not.toHaveBeenCalled();
    reader.mockImplementation(() => ({ choice: "x".repeat(8001) }));
    expect(parseBackup(sliced(today), registered)).toBeNull();
    const invalid = { ...schema, sliceReaders: { "review-plan": () => ({ amount: Number.NaN }) } };
    expect(parseBackup(sliced(today), invalid)).toBeNull();
    expect(parseBackupFile(" ".repeat(MAX_MEMBER_FILE_CHARS + 1), schema)).toBeNull();
  });

  it("bounds the combined slice map and still requires known dates and fixed choices", () => {
    const ids = ["slice-a", "slice-b", "slice-c", "slice-d", "slice-e"];
    const kv = ids.map((id) => [id, "x".repeat(6700)] as const);
    const registered = {
      ...schema, sliceReaders: Object.fromEntries(ids.map((id) => [id, () => "x".repeat(6700)])),
    };
    expect(parseBackup(sliced(Object.fromEntries(kv)), registered)).toBeNull();
    expect(parseBackup(sliced(Object.fromEntries(kv.slice(0, 4))), registered)).not.toBeNull();
    expect(parseMember({ ...sliced(today).member, lessons: { "course:0": "2026-02-30" } }, schema)).toBeNull();
    expect(parseBackup({ ...sliced(today), choices: { ...fixture.choices, apps: ["youtube", "youtube"] } }, schema)).toBeNull();
  });
});

describe("existing browser records and optional v2 slices", () => {
  let store: Map<string, string>;
  let setItem: ReturnType<typeof vi.fn<(key: string, value: string) => void>>;
  let getItem: ReturnType<typeof vi.fn<(key: string) => string | null>>;
  beforeEach(() => {
    restoreTemporaryAnswers(null);
    store = new Map();
    setItem = vi.fn((key, value) => { store.set(key, value); });
    getItem = vi.fn((key) => store.get(key) ?? null);
    const removeItem = vi.fn((key: string) => { store.delete(key); });
    vi.stubGlobal("window", { localStorage: { getItem, setItem, removeItem } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("keeps old member and progress records while removing unconsented answers", async () => {
    store.set(MEMBER_KEY, JSON.stringify(fixture.member));
    store.set(STORAGE_KEY, JSON.stringify(fixture.choices));
    store.set(PROGRESS_KEY, JSON.stringify(fixture.progress));
    expect(readBackup(schema)).toEqual({ ...sliced({}), choices: null });
    expect(readBackup(legacySchema)).toEqual({ ...fixture, choices: null });
    await vi.waitFor(() => expect(store.has(STORAGE_KEY)).toBe(false));
    expect(setItem).not.toHaveBeenCalled();
  });

  it("preserves new slices when launch-mode pages read, update, export or restore old records", async () => {
    restoreBackup(parseBackup(sliced(today), schema)!, schema);
    expect(JSON.parse(store.get(MEMBER_KEY)!)).toEqual(fixture.member);
    const slices = store.get(MEMBER_SLICES_KEY);
    getItem.mockClear();
    expect(readBackup(legacySchema)).toEqual(fixture);
    expect(getItem).not.toHaveBeenCalledWith(MEMBER_SLICES_KEY);
    await updateMember(legacySchema, (member) => ({ ...member, practice: {} }));
    expect(readMember(schema)).toEqual({ ...sliced(today).member, practice: {} });
    restoreBackup(emptyBackup(), legacySchema);
    expect(store.get(MEMBER_SLICES_KEY)).toBe(slices);
  });

  it("downloads a v2 file that restores and clears only the named local records", async () => {
    const anchor = { click: vi.fn(), href: "", download: "" };
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:fixture");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.stubGlobal("document", { createElement: vi.fn(() => anchor) });
    vi.useFakeTimers();
    store.set("unrelated-site-state", "preserved");
    restoreBackup(parseBackup(sliced(today), schema)!, schema);
    downloadBackup(readBackup(schema), schema);
    expect(anchor.click).toHaveBeenCalledOnce();
    expect(anchor.download).toBe("household-choices.json");
    const blob = createObjectURL.mock.calls[0][0];
    if (!(blob instanceof Blob)) throw new Error("Expected the download to be a JSON blob");
    const file = await blob.text();
    const parsed = parseBackupFile(file, schema);
    // B03 F4 (25 Dec): the file also carries the day it was saved.
    expect(parsed).toEqual({ ...sliced(today), savedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });

    restoreBackup(emptyBackup(schema), schema);
    expect(store.has(MEMBER_SLICES_KEY)).toBe(false);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(store.get("unrelated-site-state")).toBe("preserved");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
    restoreBackup(parsed!, schema);
    expect(readBackup(schema)).toEqual(sliced(today));
    vi.runAllTimers();
  });

  it("makes unknown retired slices recoverable with explicit clear and refuses writes beforehand", async () => {
    const stored = JSON.stringify({ retired: { choice: "later" } });
    store.set(MEMBER_SLICES_KEY, stored);
    expect(() => readMember(schema)).toThrow("Invalid saved choices");
    await expect(change((member) => member)).rejects.toThrow("Invalid saved choices");
    expect(readBackup(legacySchema)).toEqual(emptyBackup());
    expect(store.get(MEMBER_SLICES_KEY)).toBe(stored);
    expect(setItem).not.toHaveBeenCalled();
    restoreBackup(emptyBackup(schema), schema);
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
  });

  it("rejects invalid restore and rolled-back writes restore prior legacy and slice bytes", async () => {
    restoreBackup(parseBackup(sliced(today), schema)!, schema);
    const previous = new Map(store);
    setItem.mockClear();
    const invalid = sliced({ "review-plan": { choice: "unknown" } });
    expect(() => restoreBackup(invalid as Parameters<typeof restoreBackup>[0], schema)).toThrow("Invalid backup");
    expect(setItem).not.toHaveBeenCalled();
    const set = setItem.getMockImplementation()!;
    setItem.mockImplementationOnce(set).mockImplementationOnce(() => { throw new Error("quota"); });
    await expect(change((member) => member.version === 2
      ? { ...member, practice: {}, slices: { "review-plan": { choice: "later" } } }
      : member)).rejects.toThrow("quota");
    expect(store).toEqual(previous);
    setItem.mockImplementationOnce(set).mockImplementationOnce(set).mockImplementationOnce(() => { throw new Error("quota"); });
    const replacement = parseBackup(sliced({ "review-plan": { choice: "later" } }), schema)!;
    expect(() => restoreBackup(replacement, schema)).toThrow("quota");
    expect(store).toEqual(previous);
  });
});
