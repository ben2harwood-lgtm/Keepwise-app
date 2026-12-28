import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import {
  coordinationSlug, freshCoordination, readSlice, reviseMemberCoordination, type CoordinationAction,
} from "../../../features/household-coordination/state";
import { manifest } from "../../../features/household-coordination/manifest";
import HouseholdCoordinationScreen from "../../../features/household-coordination/ui";
import { readBackup, readMember, restoreBackup, updateMember } from "../../../lib/member/browser";
import { getMemberSchema } from "../../../lib/member/content";
import { emptyMember, parseBackupFile, type MemberState } from "../../../lib/member/state";

const today = "2026-11-27";
const later = "2026-12-05";
const schema = {
  ...getMemberSchema(),
  sliceReaders: { [coordinationSlug]: readSlice, unrelated: (value: unknown) => value === "kept" ? "kept" : null },
};
const accept: CoordinationAction = { type: "accept", reason: "first-agreement", rules: ["ask-for-help", "adults-listen"] };

function saved(member: MemberState) {
  return (member.version === 2 && readSlice(member.slices[coordinationSlug])) || freshCoordination();
}
function edit(member: MemberState, action: CoordinationAction, day = today) {
  return reviseMemberCoordination(member, saved(member).revision, action, day);
}

describe("local household coordination", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requires an adult commitment and keeps accepted, corrected and reverted versions", () => {
    const initial = emptyMember(schema);
    expect(() => edit(initial, { type: "accept", reason: "first-agreement", rules: ["agree-apps"] })).toThrow();
    const first = edit(initial, accept);
    const corrected = edit(first, { type: "accept", reason: "correction", rules: ["agree-apps", "adults-explain"] }, later);
    const reverted = edit(corrected, { type: "undo" }, later);
    expect(saved(reverted).history).toEqual([
      { version: 1, day: today, reason: "first-agreement", rules: ["ask-for-help", "adults-listen"] },
      { version: 2, day: later, reason: "correction", rules: ["agree-apps", "adults-explain"] },
      { version: 3, day: later, reason: "undo", rules: ["ask-for-help", "adults-listen"] },
    ]);
    expect(saved(initial).history).toEqual([]);
  });

  it("preserves responsibilities and completion dates when unrelated tasks change", () => {
    const a = edit(emptyMember(schema), {
      type: "task", id: "review-settings", ownerRole: "parent", state: "marked-complete", reviewDate: later,
    });
    const b = edit(a, {
      type: "task", id: "try-routine", ownerRole: "carer", state: "in-progress", reviewDate: null,
    });
    const c = edit(b, {
      type: "task", id: "review-settings", ownerRole: "parent", state: "marked-complete", reviewDate: null,
    }, later);
    expect(saved(c).tasks).toEqual([
      { id: "try-routine", ownerRole: "carer", state: "in-progress", reviewDate: null, completedOn: null },
      { id: "review-settings", ownerRole: "parent", state: "marked-complete", reviewDate: null, completedOn: today },
    ]);
  });

  it("persists a paused review, keeps its step when rescheduling, and finishes with a date", () => {
    let member = emptyMember(schema);
    const actions: CoordinationAction[] = [
      { type: "schedule", date: today }, { type: "begin" }, { type: "next" }, { type: "skip" },
      { type: "schedule", date: later },
    ];
    for (const action of actions) member = edit(member, action);
    expect(saved(member).review).toEqual({ scheduledFor: later, step: 1, status: "skipped", completedOn: null });
    expect(() => edit(member, { type: "next" })).toThrow();
    for (const action of [{ type: "begin" }, { type: "next" }, { type: "next" }, { type: "next" }] as const) {
      member = edit(member, action, later);
    }
    expect(saved(member).review).toEqual({ scheduledFor: later, step: 3, status: "completed", completedOn: later });
  });

  it("rejects a stale write and advances the revision when clearing this slice", () => {
    const initial = emptyMember(schema);
    const first = edit(initial, accept);
    expect(() => reviseMemberCoordination(first, 0, { type: "clear" }, today)).toThrow("Coordination changed");
    const cleared = edit(first, { type: "clear" });
    expect(saved(cleared)).toEqual({ ...freshCoordination(), revision: 2 });
    expect(() => reviseMemberCoordination(cleared, 1, accept, today)).toThrow();
  });

  it("rejects unexpected content and inconsistent history, task and review records", () => {
    const valid = saved(edit(emptyMember(schema), accept));
    expect(readSlice({ ...valid, incidentNarrative: "unexpected" })).toBeNull();
    expect(readSlice({ ...valid, history: [{ ...valid.history[0], version: 2 }] })).toBeNull();
    expect(readSlice({ ...valid, history: [{ ...valid.history[0], reason: "undo" }] })).toBeNull();
    expect(readSlice({ ...valid, review: { scheduledFor: "2027-02-29", step: 0, status: "scheduled", completedOn: null } })).toBeNull();
    expect(readSlice({ ...valid, tasks: [{
      id: "review-settings", ownerRole: "parent", state: "marked-complete", completedOn: null, reviewDate: null,
    }] })).toBeNull();
  });

  it("round-trips through S2 export/import and clears only the coordination slice data", async () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } });
    await updateMember(schema, (member) => {
      if (member.version !== 2) throw new Error("Expected member with slices");
      return edit({ ...member, slices: { ...member.slices, unrelated: "kept" } }, accept);
    });
    const exported = parseBackupFile(JSON.stringify(readBackup(schema)), schema);
    if (!exported) throw new Error("Expected an export");
    expect(saved(exported.member).history).toHaveLength(1);
    await updateMember(schema, (member) => edit(member, { type: "clear" }));
    const cleared = readMember(schema);
    expect(cleared.version === 2 && cleared.slices.unrelated).toBe("kept");
    expect(saved(cleared).history).toEqual([]);
    restoreBackup(exported, schema);
    expect(saved(readMember(schema))).toEqual(saved(exported.member));
  });

  it("renders local entry points and a separate printable card behind a draft manifest", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW061", slug: coordinationSlug, reviewStatus: "draft", release: "dark",
    });
    const markup = renderToStaticMarkup(createElement(HouseholdCoordinationScreen));
    expect(markup).toContain("Living household agreement");
    expect(markup).toContain("Responsibility board");
    expect(markup).toContain("Short family review");
    expect(markup).toContain("Decision history");
    expect(markup).toContain("Family checking card");
    expect(markup).toContain("Print selected sheet");
    expect(markup).toContain("included in the household backup file when you download it from Household");
    expect(markup).not.toMatch(/type="text"|<textarea|method="post"/);
  });
});
