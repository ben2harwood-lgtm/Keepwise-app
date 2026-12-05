import { describe, expect, it } from "vitest";
import { emptyBackup, parseBackupFile } from "../../../lib/member/state";
import { emptyHome, type HouseholdHomeState } from "../../../features/household-home/state";
import { applyPack, choosePack, previewPack } from "../../../features/portable-household-pack/logic";
import {
  maxPackBytes, packSlug, readPackFile, readSlice,
} from "../../../features/portable-household-pack/state";

const home: HouseholdHomeState = {
  ...emptyHome(), event: "new-device",
  confirmations: [
    { id: "app-decision", day: "2026-11-20", contentVersion: 1 },
    { id: "device-decision", day: "2026-11-19", contentVersion: 1 },
  ],
};
const dated = choosePack(["app-decision", "handover-sheet"], true, home, null)!;
const withoutDates = choosePack(["app-decision", "handover-sheet"], false, home, null)!;
const read = (data: string) => readPackFile(new Blob([data]));

describe("selective portable household pack", () => {
  it("round-trips chosen tasks, an allowlisted source revision and optional dated adult history", async () => {
    expect(await read(JSON.stringify(dated, null, 2))).toEqual(dated);
    expect(dated.items[0]).toEqual({
      task: "app-decision", ownerRole: "adult",
      source: { id: "new-app-decision", version: 1 },
      observation: { day: "2026-11-20", sourceVersion: 1 },
    });
    const file = JSON.stringify(withoutDates);
    expect(file).not.toMatch(/2026-11|device-decision|new-device|confirmations/);
    expect(previewPack(dated, null, false)[0].item.observation).toBeNull();
    const applied = applyPack(dated, null, null, ["app-decision"], true)!;
    expect(applied.items).toEqual([dated.items[0]]);
    expect(Object.keys(applied.items[0])).not.toContain("state");
    expect(choosePack(["app-decision"], true, emptyHome(), applied)).toEqual(applied);
  });

  it("preserves local items, reports conflicts, and requires a fresh destination preview", () => {
    const local = applyPack(withoutDates, null, null, ["app-decision"], false)!;
    expect(previewPack(dated, local, true).map(({ disposition }) => disposition)).toEqual(["keep-local", "add"]);
    expect(previewPack(dated, local, false).map(({ disposition }) => disposition)).toEqual(["same", "add"]);
    expect(applyPack(dated, null, local, ["handover-sheet"], true)).toBeNull();
    expect(applyPack(dated, local, local, ["app-decision"], true)).toBeNull();
    expect(applyPack(dated, local, local, ["app-decision", "handover-sheet"], true)?.items)
      .toEqual([withoutDates.items[0], dated.items[1]]);
  });

  it("retains a differing source revision and never represents the observation as current", () => {
    const ahead = { ...dated, items: [{ ...dated.items[0], source: { id: "new-app-decision", version: 2 } }] };
    const parsed = readSlice(ahead)!;
    expect(previewPack(parsed, null, true)[0].sourceDiffers).toBe(true);
    expect(applyPack(parsed, null, null, ["app-decision"], true)).toEqual(ahead);
  });

  it("rejects unknown tasks, sources, roles, properties, duplicate tasks and malformed dates", async () => {
    const [item] = dated.items;
    for (const changed of [
      { ...item, task: "user-identifier" },
      { ...item, notes: "private" },
      { ...item, source: { ...item.source, id: "private-source" } },
      { ...item, ownerRole: "child" },
      { ...item, observation: { day: "2026-02-30", sourceVersion: 1 } },
    ]) {
      expect(await read(JSON.stringify({ version: 1, items: [changed] }))).toBeNull();
    }
    expect(await read(JSON.stringify({ version: 1, items: [item, item] }))).toBeNull();
    expect(await read(JSON.stringify({ ...dated, version: 2 }))).toBeNull();
    expect(await read('{"version":1,"items":[],"__proto__":{}}')).toBeNull();
    expect(await read("x".repeat(maxPackBytes + 1))).toBeNull();
    expect(await read("{")).toBeNull();
  });

  it("registers as an S2 slice and survives the existing member backup parser", () => {
    const schema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [], sliceReaders: { [packSlug]: readSlice } };
    const backup = emptyBackup(schema);
    if (backup.member.version !== 2) throw new Error("Expected a sliced backup");
    backup.member.slices[packSlug] = dated;
    expect(parseBackupFile(JSON.stringify(backup), schema)).toEqual(backup);
    expect(parseBackupFile(JSON.stringify({ ...backup, member: {
      ...backup.member, slices: { [packSlug]: { ...dated, secret: true } },
    } }), schema)).toBeNull();
  });
});
