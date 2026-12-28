import { afterEach, describe, expect, it, vi } from "vitest";
import { PROGRESS_KEY, parseProgress } from "../../../lib/first-phone/progress";
import { readBackup, restoreBackup, updateMember } from "../../../lib/member/browser";
import { getMemberSchema } from "../../../lib/member/content";
import { MEMBER_SLICES_KEY, parseBackupFile, parsePhoneProgress } from "../../../lib/member/state";

const oldRecord = {
  version: 1, device: "android", activeStage: "agreement", completedAt: "2026-07-20T10:00:00.000Z",
  completed: ["agreement:come-to-me", "today:real-age", "today:content-location"],
};
const migrated = {
  version: 2, activeStage: "agreement",
  completed: { "agreement:come-to-me": null, "today:android-date-of-birth": null, "today:content-location": null },
};
const schema = { ...getMemberSchema(), sliceReaders: { "fixture-choice": (input: unknown) => input === "chosen" ? input : null } };

afterEach(() => { vi.unstubAllGlobals(); });

describe("July browser progress and v2 backups", () => {
  it("reuses the real-device aliases without inventing completion dates", () => {
    expect(parseProgress(JSON.stringify(oldRecord))).toEqual(migrated);
    expect(parsePhoneProgress(oldRecord, schema)).toEqual(migrated);
    expect(parsePhoneProgress({ version: 1, completed: ["today:real-age"] }, schema)).toEqual({
      version: 2, activeStage: "today", completed: { "today:real-age": null },
    });
    expect(parsePhoneProgress(migrated, schema)).toEqual(migrated);
  });

  it("saves the new slice and exports normalized progress without changing July bytes until explicit restore", async () => {
    const original = JSON.stringify(oldRecord);
    const values = new Map([[PROGRESS_KEY, original]]);
    const setItem = vi.fn((key: string, value: string) => { values.set(key, value); });
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem,
      removeItem: (key: string) => values.delete(key),
    } });
    expect(readBackup(schema).progress).toEqual(migrated);
    expect(setItem).not.toHaveBeenCalled();
    const member = await updateMember(schema, (old) => old.version === 2
      ? { ...old, slices: { "fixture-choice": "chosen" } } : old);
    expect(member).toMatchObject({ version: 2, slices: { "fixture-choice": "chosen" } });
    expect(values.get(MEMBER_SLICES_KEY)).toBe('{"fixture-choice":"chosen"}');
    expect(values.get(PROGRESS_KEY)).toBe(original);
    expect(setItem).not.toHaveBeenCalledWith(PROGRESS_KEY, expect.anything());

    const existing = readBackup(schema);
    const imported = parseBackupFile(JSON.stringify(existing), schema);
    expect(imported).toEqual(existing);
    expect(values.get(PROGRESS_KEY)).toBe(original);
    restoreBackup(imported!, schema);
    expect(JSON.parse(values.get(PROGRESS_KEY)!)).toEqual({ ...migrated, made: expect.stringMatching(/^[0-9a-f]{16}$/) });
  });

  it("keeps unknown keys, uncontrolled values and dated retired keys out of strict backups", () => {
    for (const candidate of [
      { ...oldRecord, notes: "Fictional note" },
      { ...oldRecord, device: "Other phone" },
      { ...oldRecord, activeStage: "Unsupported" },
      { ...oldRecord, completedAt: "2026-02-30T10:00:00Z" },
      { ...oldRecord, completedAt: "x".repeat(500) },
      { ...oldRecord, completed: ["today:unsupported"] },
      { ...oldRecord, completed: ["today:real-age", "today:real-age"] },
      { ...oldRecord, completed: Array.from({ length: 65 }, () => "today:real-age") },
      { ...migrated, completed: { "today:content-location": "2026-11-27" } },
      { ...migrated, completed: { "today:unrelated": null } },
    ]) expect(parsePhoneProgress(candidate, schema)).toBeNull();
  });
});
