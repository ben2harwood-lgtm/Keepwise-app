/**
 * Astra A08 (26 Dec) on the household page's restore and the plan reminders:
 * J06-1 Cancel must stop a restore that is still waiting on its sharing check.
 * J06-2 Replace never overwrites saved choices that changed after the adult last confirmed, whatever the wording state.
 * J06-3 After a restore, the page shows what was actually saved; kept first-phone answers say so.
 * J06-4, J06-5 Plan reminders (choice, cookie, plan-here marker, backup date) stay off while their switch is off.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPEN_GROUPS } from "../helpers/switch-state";

let data: Map<string, string>;
beforeEach(() => {
  vi.resetModules();
  data = new Map();
  vi.stubGlobal("window", { localStorage: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  }, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const source = readFileSync("components/MemberHousehold.tsx", "utf8");
const block = (from: string, to: string) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));

describe("J06-1: Cancel restore", () => {
  it("moves the selection on, so a Replace press still waiting on its sharing check returns without writing", () => {
    const cancel = block("Any restore still waiting on its sharing check", "Cancel restore</button>");
    expect(cancel).toContain("selection.current += 1");
    const replace = block("const sequence = selection.current;", "Replace saved choices</button>");
    // The press re-checks its sequence after the await, before anything is written.
    expect(replace.indexOf("sequence !== selection.current")).toBeGreaterThan(-1);
    expect(replace.indexOf("sequence !== selection.current")).toBeLessThan(replace.indexOf("applyBackup("));
  });
});

describe("J06-2: saved choices changed after the preview opened", () => {
  it("compares what is saved now with what was confirmed, with no wording condition", () => {
    const replace = block("const sequence = selection.current;", "Replace saved choices</button>");
    expect(replace).toContain("savedNow(schema)");
    expect(replace).toContain("confirmed.current");
    expect(replace.indexOf("now !== confirmed.current")).toBeLessThan(replace.indexOf("applyBackup("));
    expect(replace).not.toMatch(/approved\("storage"\)/);
    // The file picker decides on what is saved now, not the page's earlier copy, and the direct path re-checks.
    const picker = block("const sequence = ++selection.current;", "Could not restore the file.");
    expect(picker).toContain("current = readBackup(schema)");
    expect(picker).toContain("needsPreview(schema, parsed, current)");
    expect(picker).toContain("!unchanged(before, now)");
  });

  it("asks again with CLM-3997 once restore-recheck is open; closed, it closes the preview and replaces nothing", async () => {
    const { changedSincePreview } = await import("../../components/MemberHousehold");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(changedSincePreview()).toEqual({ keepPreview: false, message: "Preview closed." });
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,restore-recheck");
    expect(changedSincePreview()).toEqual({ keepPreview: true,
      message: "Your saved choices changed after this preview opened. Restoring replaces them as they are now. Press Replace saved choices again to go ahead." });
  });

  it("reads unreadable storage as its own value, never as empty", async () => {
    const { savedNow } = await import("../../components/MemberHousehold");
    const { getMemberSchema } = await import("../../lib/member/content");
    const empty = savedNow(getMemberSchema());
    expect(empty).not.toBe("unreadable");
    vi.stubGlobal("window", { localStorage: { getItem() { throw new Error("blocked"); }, setItem() {}, removeItem() {} } });
    expect(savedNow(getMemberSchema())).toBe("unreadable");
  });
});

describe("J06-3: what the page shows after a restore", () => {
  it("reads back what was saved instead of showing the file", () => {
    const apply = block("function applyBackup(", "async function download(");
    expect(apply).toContain("saved = readBackup(schema)");
    expect(apply).toContain("setBackup(saved)");
    expect(apply).not.toContain("setBackup(incoming)");
    // A double-clicked Replace: the second press finds the selection moved on and says nothing (review, 26 Dec).
    expect(apply).toContain("dropPreview()");
    expect(block("function dropPreview()", "function applyBackup(")).toContain("selection.current += 1");
  });
  it("says kept answers were kept once restore-kept is open (Astra's words); closed, the earlier line", async () => {
    const { restoredMessage } = await import("../../components/MemberHousehold");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(restoredMessage(true)).toBe("Household choices restored in this browser.");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,restore-kept");
    expect(restoredMessage(true)).toBe("Your existing first-phone answers and dated steps were kept. The other saved choices were restored from your file.");
    expect(restoredMessage(false)).toBe("Household choices restored in this browser.");
  });
});

describe("J06-4 and J06-5: plan reminders stay off until the switch goes on", () => {
  it("the switch is off", async () => {
    const { PLAN_REMINDERS } = await import("../../lib/household/reminders-switch");
    // Once on, only with every plan-reminders line approved by name and date (the group open in the build).
    if (PLAN_REMINDERS) expect(OPEN_GROUPS).toContain("plan-reminders");
    else expect(PLAN_REMINDERS).toBe(false);
  });
  it("writes no choice, backup date or plan-here marker, even with every wording group open", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,storage,plan-reminders");
    vi.doMock("../../lib/household/browser-privacy", () => ({ currentAccount: () => ({ owner: "o1", backup: "b1", kept: true }) }));
    const keep = await import("../../lib/household/storage-keep");
    const { PLAN_REMINDERS } = await import("../../lib/household/reminders-switch");
    if (!PLAN_REMINDERS) {
      expect(keep.turnOnHeld("o1", "2026-12-26", true)).toBe(false);
      expect(keep.recordBackupHeld("2026-12-26", "o1")).toBe(false);
      keep.notePlanHereHeld("o1");
      expect([...data.keys()]).toEqual([]);
    } else {
      // Switch on and the groups open: only the adult's own choice, then their backup date and the plan-here marker,
      // each for that adult only, and nothing for anyone else.
      expect(keep.turnOnHeld("o2", "2026-12-26", true)).toBe(false);
      expect([...data.keys()]).toEqual([]);
      expect(keep.turnOnHeld("o1", "2026-12-26", true)).toBe(true);
      expect(keep.recordBackupHeld("2026-12-26", "o1")).toBe(true);
      expect(keep.recordBackupHeld("2026-12-26", "o2")).toBe(false);
      keep.notePlanHereHeld("o1");
      expect([...data.keys()].sort()).toEqual([keep.REMINDERS_KEY, keep.PLAN_HERE_KEY, keep.BACKUP_AT_KEY].sort());
      expect(JSON.parse(data.get(keep.REMINDERS_KEY)!)).toEqual({ owner: "o1", on: "2026-12-26" });
      expect(JSON.parse(data.get(keep.BACKUP_AT_KEY)!)).toEqual({ owner: "o1", on: "2026-12-26" });
      expect(data.get(keep.PLAN_HERE_KEY)).toBe("1");
    }
    vi.doUnmock("../../lib/household/browser-privacy");
  });
  it("the server never sets kw_plan_kept, and the notes and the choice never show, while the switch is off", () => {
    const server = readFileSync("lib/household/plan-kept.ts", "utf8");
    expect(server).toMatch(/if \(!remindersAvailable\(\)\) return false;/);
    const open = readFileSync("lib/household/reminders-open.ts", "utf8");
    expect(open).toContain('return PLAN_REMINDERS && approved("plan-reminders");');
    const notice = readFileSync("components/household/StorageNotice.tsx", "utf8");
    expect(notice).toContain('if (!remindersAvailable() || view.kind === "none") return null;');
    expect(readFileSync("components/household/PlanReminders.tsx", "utf8")).toContain("if (!remindersAvailable()) return null;");
  });
});
