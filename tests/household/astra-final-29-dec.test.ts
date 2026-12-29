/**
 * Astra final-29-dec (dashboard, F061, CLM-9868): when browser storage can't be read, Clear everything doesn't know
 * whether Something's happened records remain, so it says it couldn't check (CLM-424-452, group clear-unknown) instead
 * of saying they couldn't be cleared. Records seen to be there keep the existing line. Closed, nothing changes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => { vi.stubGlobal("window", new EventTarget()); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const LEFT = "Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again.";

describe("Clear everything when Something's happened records can't be checked", () => {
  it("says it couldn't check, listed or not, once clear-unknown is open", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "clear-unknown");
    const { clearRest, INCIDENTS_UNKNOWN } = await import("../../components/MemberHousehold");
    const deleteIncidents = vi.fn(() => false);
    expect(clearRest(() => true, () => null, deleteIncidents, false)).toEqual([INCIDENTS_UNKNOWN]);
    expect(deleteIncidents).not.toHaveBeenCalled();
    expect(clearRest(() => true, () => null, deleteIncidents, true)).toEqual([INCIDENTS_UNKNOWN]);
    expect(clearRest(() => true, () => null, () => true, true)).toEqual([]);
  });

  it("keeps the existing line for records seen to be there, and for every case while closed", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "clear-unknown");
    const { clearRest } = await import("../../components/MemberHousehold");
    expect(clearRest(() => true, () => true, () => false, true)).toEqual([LEFT]);
  });

  // Round-2 dashboard words CLM-9868: CLM-424-452 is pending, so with clear-unknown closed the signed line stays.
  it("keeps the signed line while clear-unknown is closed", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    const { clearRest } = await import("../../components/MemberHousehold");
    expect(clearRest(() => true, () => null, () => false, false)).toEqual([LEFT]);
  });
});
