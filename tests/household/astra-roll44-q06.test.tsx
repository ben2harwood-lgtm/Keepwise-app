/**
 * Astra roll-44 Q06 J01-5 (28 Dec): a selection is bound to the household map it was made on. Two maps made on the same
 * day with the same people, roles and age bands look the same, so another tab's save of the map starts a new generation
 * (selectionKey): the concern, the step and the linked person never carry over, and Programmes asks for a fresh choice
 * and resets its cards when the map changes while the page is open.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MEMBER_SLICES_KEY } from "../../lib/member/state";
import { SLICE, startMap } from "../../lib/household/state";

let account: { owner: string; expires: number } | null = null;
vi.mock("../../lib/household/browser-privacy", async (actual) => ({
  ...(await actual<typeof import("../../lib/household/browser-privacy")>()),
  checkMember: () => {
    if (!account) throw new Error("Sign in first");
    return { ...account };
  },
}));

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("window", new EventTarget());
  account = { owner: "adult-a", expires: Date.now() + 60_000 };
});
afterEach(() => { vi.unstubAllGlobals(); });

// Made the same day with the same people: the same content, though not the same children. Maps saved before people had a
// random mark of their own can still be identical, so these have none.
const unmarked = () => { const map = startMap({ adults: [], children: ["11-12", "13-14"], older: [] }, "2026-12-28"); for (const person of map.people) delete person.k; return map; };
const first = unmarked();
const second = unmarked();
const record = (map: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({ [SLICE]: map, ...extra });
/** Another tab's save, as this tab hears it. */
const otherTab = (key: string | null, oldValue: string | null, newValue: string | null) => {
  const event = Object.assign(new Event("storage"), { key, oldValue, newValue });
  window.dispatchEvent(event);
};

describe("J01-5: a replacement map never inherits a selection", () => {
  it("the two maps look the same by content alone, word for word", async () => {
    const { mapIdentity } = await import("../../lib/household/concern");
    expect(mapIdentity(first)).toBe(mapIdentity(second));
    expect(record(first)).toBe(record(second));
  });

  it("another tab saving a map that looks the same drops the concern, the step and the person", async () => {
    const { aimAtPerson, takePersonTarget, aimAtStep, takeStepTarget, rememberConcern, setupConcern, selectionKey } = await import("../../lib/household/concern");
    rememberConcern("apps", "p2", first); aimAtStep("bedtime:p2", first); aimAtPerson("p2", first);
    const before = selectionKey(first);
    otherTab(MEMBER_SLICES_KEY, record(first), record(second));
    expect(selectionKey(second)).not.toBe(before);
    expect(setupConcern(second)).toBeNull();
    expect(takeStepTarget(second)).toBeNull();
    // A person comes back as "unknown": Programmes asks for an explicit choice.
    expect(takePersonTarget(second)).toBe("unknown");
  });

  it("any save of the member record or a clear of all storage in another tab does the same; other records don't", async () => {
    const { aimAtPerson, takePersonTarget, selectionKey } = await import("../../lib/household/concern");
    const key = selectionKey(first);
    otherTab("keepwise:first-phone:v1", "a", "b");
    expect(selectionKey(first)).toBe(key);
    aimAtPerson("p2", first);
    expect(takePersonTarget(first)).toBe("p2");
    // Even a save that leaves the map word for word the same: a replacement can be identical to the map it replaces.
    aimAtPerson("p2", first);
    otherTab(MEMBER_SLICES_KEY, record(first), record(first));
    expect(takePersonTarget(first)).toBe("unknown");
    aimAtPerson("p2", first);
    otherTab(null, null, null);
    expect(takePersonTarget(first)).toBe("unknown");
  });

  it("selections made after the change belong to the new map", async () => {
    const { aimAtPerson, takePersonTarget, rememberConcern, setupConcern } = await import("../../lib/household/concern");
    otherTab(MEMBER_SLICES_KEY, record(first), record(second));
    rememberConcern("apps", "p3", second); aimAtPerson("p3", second);
    expect(setupConcern(second)).toEqual({ concern: "apps", person: "p3" });
    expect(takePersonTarget(second)).toBe("p3");
  });

  it("Programmes rechecks the linked person and resets its cards whenever the stored map changes", () => {
    const programmes = readFileSync("components/programmes/ProgrammesApp.tsx", "utf8");
    expect(programmes).toContain("const on = selectionKey(map ?? undefined);");
    expect(programmes).toContain('const person = aim === null ? null : aim.on === on ? aim.person : "unknown";');
    expect(programmes).toContain("const started = startedOn?.on === on ? startedOn.run : null;");
    expect(programmes).toContain("<li key={`${id}/${on}/${olderLinks}`}>");
    expect(programmes).toContain("<li key={`${run.p}/${run.who}/${run.on}/${on}`}>");
    expect(programmes).toContain("Your household map has changed since you followed that link. Choose who this is for.");
    expect(programmes).not.toContain("isn’t on your household map now");
  });
});
