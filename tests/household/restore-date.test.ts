import { afterEach, describe, expect, it, vi } from "vitest";
import { getMemberSchema } from "../../lib/member/content";
import { copyIsOlder, emptyBackup, parseBackup, parseBackupFile, type MemberBackup } from "../../lib/member/state";
import { datedFile } from "../../lib/member/browser";

// B03 F4 (practice check, 25 Dec): the restore preview gave no date, so an old copy could replace a newer plan.
const schema = getMemberSchema();
const sliced = { ...schema, sliceReaders: {} };
afterEach(() => { vi.unstubAllEnvs(); });

function withLesson(day: string): MemberBackup {
  const backup = emptyBackup(schema);
  backup.member.lessons[schema.lessonKeys[0]] = day;
  return backup;
}

describe("A copy's saved date", () => {
  it("a download carries the day it was made, and reads back; older files without one still read", () => {
    const file = datedFile(withLesson("2026-12-01"), schema, "2026-12-02");
    expect(file.savedOn).toBe("2026-12-02");
    expect(parseBackupFile(JSON.stringify(file), schema)?.savedOn).toBe("2026-12-02");
    expect(parseBackupFile(JSON.stringify(withLesson("2026-12-01")), schema)?.savedOn).toBeUndefined();
    for (const bad of ["2026-13-01", "yesterday", 3, null, "2026-12-02T10:00:00Z"]) {
      expect(parseBackup({ ...withLesson("2026-12-01"), savedOn: bad }, schema)).toBeNull();
    }
  });

  it("leaves the date out rather than make a file too large to restore", () => {
    const big = withLesson("2026-12-01");
    expect(parseBackup(big, schema)).not.toBeNull();
    const padded = { ...datedFile(big, schema, "2026-12-02") };
    expect(JSON.stringify(padded)).toContain("savedOn");
    // Simulate a file already at the size limit: datedFile must keep it restorable.
    const limit = vi.fn(() => null);
    expect(datedFile(big, schema, "2026-12-02", limit).savedOn).toBeUndefined();
  });

  it("a copy is older when this browser holds a change dated after the copy was saved", () => {
    const current = withLesson("2026-12-10");
    expect(copyIsOlder({ ...withLesson("2026-12-01"), savedOn: "2026-12-05" }, current)).toBe(true);
    expect(copyIsOlder({ ...withLesson("2026-12-01"), savedOn: "2026-12-10" }, current)).toBe(false);
    expect(copyIsOlder({ ...withLesson("2026-12-11"), savedOn: "2026-12-11" }, current)).toBe(false);
    // No saved date: the copy's newest dated record stands in for it.
    expect(copyIsOlder(withLesson("2026-12-01"), current)).toBe(true);
    expect(copyIsOlder(withLesson("2026-12-12"), current)).toBe(false);
    // Nothing dated on either side: nothing to compare, so not older.
    expect(copyIsOlder(emptyBackup(schema), emptyBackup(schema))).toBe(false);
    const steps = emptyBackup(schema);
    steps.progress.completed[schema.phoneStepKeys[0]] = "2026-12-20";
    expect(copyIsOlder({ ...withLesson("2026-12-01"), savedOn: "2026-12-15" }, steps)).toBe(true);
  });
});

describe("The restore preview", () => {
  it("an older copy always goes through the preview's Replace press, even where files restore at once", async () => {
    const { needsPreview } = await import("../../components/MemberHousehold");
    const current = withLesson("2026-12-10");
    expect(needsPreview(schema, withLesson("2026-12-01"), current)).toBe(true);
    expect(needsPreview(schema, withLesson("2026-12-12"), current)).toBe(false);
    expect(needsPreview(sliced, withLesson("2026-12-12"), current)).toBe(true);
  });

  it("shows the saved date, and says when the copy is older, only once restore-date is open", async () => {
    const { restoreDateLines } = await import("../../components/MemberHousehold");
    const file = { ...withLesson("2026-12-01"), savedOn: "2026-12-05" };
    const current = withLesson("2026-12-10");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,restore-answers");
    expect(restoreDateLines(file, current)).toEqual([]);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,restore-date");
    expect(restoreDateLines(file, current)).toEqual([
      "Saved on 5 December 2026.",
      "This copy is older than changes saved in this browser. If you’re not sure which to keep, download your saved plan first.",
    ]);
    expect(restoreDateLines({ ...file, savedOn: "2026-12-10" }, current)).toEqual(["Saved on 10 December 2026."]);
    expect(restoreDateLines(withLesson("2026-12-12"), current)).toEqual([]);
  });
});
