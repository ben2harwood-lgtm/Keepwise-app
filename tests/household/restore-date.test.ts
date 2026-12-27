import { afterEach, describe, expect, it, vi } from "vitest";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup, parseBackup, parseBackupFile, type MemberBackup } from "../../lib/member/state";
import { copyIsOlder } from "../../lib/member/copy-date";
import { setLater, startMap, markDone } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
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
      // Astra B07 J02-3: an undated copy is compared by its last activity, so "may be missing", never "older".
      "This copy may be missing changes saved in this browser. If you’re not sure which to keep, download your saved plan first.",
    ]);
    expect(restoreDateLines({ ...file, savedOn: "2026-12-10" }, current)).toEqual(["Saved on 10 December 2026."]);
    expect(restoreDateLines(withLesson("2026-12-12"), current)).toEqual([]);
  });
});

describe("Only things already done date a copy (review, 25 Dec)", () => {
  const today = "2026-12-25";
  // A household with an action set aside until a future day, and one done on doneDay.
  function household(doneDay: string | null, laterUntil: string | null): MemberBackup {
    const backup = emptyBackup({ ...schema, sliceReaders: {} } as never);
    let map = startMap({ adults: [], children: ["11-12"], older: [] }, "2026-11-01");
    if (doneDay) map = markDone(map, "codeword", 1, doneDay);
    if (laterUntil) map = setLater(map, "codeword", laterUntil);
    if (backup.version === 2) backup.member.slices = storeHousehold({}, map);
    return backup;
  }
  it("a set-aside or review day in the future never makes a copy older", () => {
    const current = household(null, "2027-03-01");
    if (current.version === 2) current.member.slices["another-tool"] = { version: 1, reviewOn: "2027-03-01", laterUntil: "2026-12-24" } as never;
    expect(copyIsOlder({ ...household("2026-12-20", null), savedOn: "2026-12-20" }, current, today)).toBe(false);
  });
  it("an undated copy holding a future day is still judged by what it has done", () => {
    const current = household("2026-12-22", null);
    expect(copyIsOlder(household("2026-12-10", "2027-06-01"), current, today)).toBe(true);
  });
  it("done days come from the map's marks, check-ins and record, and days after today are ignored on both sides", () => {
    expect(copyIsOlder({ ...emptyBackup(schema), savedOn: "2026-12-01" }, household("2026-12-20", null), today)).toBe(true);
    expect(copyIsOlder({ ...emptyBackup(schema), savedOn: "2026-12-01" }, withLesson("2027-02-01"), today)).toBe(false);
    expect(copyIsOlder(withLesson("2027-02-01"), withLesson("2026-12-20"), today)).toBe(false);
  });
});
