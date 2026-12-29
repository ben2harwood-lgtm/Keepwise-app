/**
 * Astra Q17 (28 Dec) on the household page and its selections: Clear everything never reports success while records it
 * didn't list stay (J01-6), and the selected person or step survives navigation for the same adult and household map,
 * compared by account id, never by account object (J01-7, also Q12 J01-12).
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startMap, updatePerson } from "../../lib/household/state";

let account: { owner: string; expires: number } | null = null;
vi.mock("../../lib/household/browser-privacy", async (actual) => ({
  ...(await actual<typeof import("../../lib/household/browser-privacy")>()),
  // A fresh object every check, as a new page check gives the same adult (BrowserBoundary remounts per pathname).
  checkMember: () => {
    if (!account) throw new Error("Sign in first");
    return { ...account };
  },
}));

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  account = { owner: "adult-a", expires: Date.now() + 60_000 };
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("J01-6: records found at confirmation that the dialog didn't list", () => {
  it("are kept, never deleted, and the clear is never reported as complete", async () => {
    const { clearRest, INCIDENTS_KEPT } = await import("../../components/MemberHousehold");
    const deleteIncidents = vi.fn(() => true);
    const closed = clearRest(() => true, () => true, deleteIncidents, false);
    expect(deleteIncidents).not.toHaveBeenCalled();
    expect(closed).toEqual(["Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again."]);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "clear-kept");
    expect(clearRest(() => true, () => true, deleteIncidents, false)).toEqual([INCIDENTS_KEPT]);
    expect(deleteIncidents).not.toHaveBeenCalled();
    // Unreadable storage is never said to hold records: the "may be" line stays.
    expect(clearRest(() => true, () => null, deleteIncidents, false)).not.toContain(INCIDENTS_KEPT);
    // Listed when the dialog opened: deleted, and nothing is left to report.
    expect(clearRest(() => true, () => true, deleteIncidents, true)).toEqual([]);
    expect(deleteIncidents).toHaveBeenCalledTimes(1);
  });

  it("makes the next confirmation list them", () => {
    const household = readFileSync("components/MemberHousehold.tsx", "utf8");
    expect(household).toContain("incidentsLeft.current = left.includes(INCIDENTS_LEFT) || left.includes(INCIDENTS_KEPT) || left.includes(INCIDENTS_UNKNOWN);");
    expect(household).toContain("incidentLine(hasIncidents() ?? (incidentsLeft.current || null))");
  });
});

describe("J01-7: selections follow the adult's account id and the household map", () => {
  const map = startMap({ adults: [], children: ["11-12", "13-14"], older: [] }, "2026-12-10");
  const replacement = startMap({ adults: [], children: ["11-12", "13-14"], older: [] }, "2026-12-20");

  it("hands the same adult their person and step after a new page check gives a fresh account object", async () => {
    const { aimAtPerson, takePersonTarget, aimAtStep, takeStepTarget, rememberConcern, setupConcern } = await import("../../lib/household/concern");
    aimAtPerson("p2", map); aimAtStep("bedtime:p2", map); rememberConcern("apps", "p2", map);
    account = { ...account! }; // navigation: the same adult, a new object
    expect(takePersonTarget(map)).toBe("p2");
    expect(takeStepTarget(map)).toBe("bedtime:p2");
    expect(setupConcern(map)).toEqual({ concern: "apps", person: "p2" });
  });

  it("gives another adult nothing, and an unavailable account nothing", async () => {
    const { aimAtPerson, takePersonTarget, aimAtStep, takeStepTarget } = await import("../../lib/household/concern");
    aimAtPerson("p2", map); aimAtStep("bedtime:p2", map);
    account = { owner: "adult-b", expires: Date.now() + 60_000 };
    expect(takePersonTarget(map)).toBeNull();
    expect(takeStepTarget(map)).toBeNull();
    account = { owner: "adult-a", expires: Date.now() + 60_000 };
    aimAtPerson("p2", map);
    account = null;
    expect(takePersonTarget(map)).toBeNull();
  });

  it("asks for an explicit choice when the map was replaced, and never opens a step on it", async () => {
    const { aimAtPerson, takePersonTarget, aimAtStep, takeStepTarget } = await import("../../lib/household/concern");
    aimAtPerson("p2", map); aimAtStep("bedtime:p2", map);
    expect(takePersonTarget(replacement)).toBe("unknown");
    expect(takeStepTarget(replacement)).toBeNull();
    aimAtPerson("p2", map);
    expect(takePersonTarget(updatePerson(map, "p2", { ageBand: "13-14" }))).toBe("unknown");
  });

  it("Programmes takes the person once the saved map is read, and holds the cards until then", () => {
    const programmes = readFileSync("components/programmes/ProgrammesApp.tsx", "utf8");
    expect(programmes).toContain("const ready = memberReady && loaded && aimTaken;");
    expect(programmes).toContain("const aimed = takePersonTarget(map ?? undefined);");
    expect(programmes).toContain("if (aimed === \"unknown\" || isPersonId(aimed)) setAim({ person: aimed, on });");
    const home = readFileSync("components/household/MapHome.tsx", "utf8");
    expect(home.match(/aimAtPerson\([^)]*, map\)/g)).toHaveLength(2);
    expect(home).toContain("takeStepTarget(map)");
    expect(readFileSync("components/household/HouseholdGlance.tsx", "utf8")).toContain("aimAtStep(a.key, map)");
  });
});
