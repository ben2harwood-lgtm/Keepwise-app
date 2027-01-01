/**
 * Astra final-29-dec F061 and roll-157 E508 (CLM-9868): when browser storage can't be read, Clear everything doesn't know
 * whether Something's happened records remain. It says it couldn't check (CLM-424-452), and the next confirmation lists
 * them as possible. Only records seen to be there are said to be there.
 */
import { describe, expect, it, vi } from "vitest";
import { clearRest, incidentLine, INCIDENTS_UNKNOWN } from "../../components/MemberHousehold";

const LEFT = "Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again.";

describe("Clear everything when Something's happened records can't be checked", () => {
  it("says it couldn't check, listed or not", () => {
    const deleteIncidents = vi.fn(() => false);
    expect(clearRest(() => true, () => null, deleteIncidents, false)).toEqual([INCIDENTS_UNKNOWN]);
    expect(deleteIncidents).not.toHaveBeenCalled();
    expect(clearRest(() => true, () => null, deleteIncidents, true)).toEqual([INCIDENTS_UNKNOWN]);
    expect(clearRest(() => true, () => null, () => true, true)).toEqual([]);
  });

  it("keeps the existing line for records seen to be there", () => {
    expect(clearRest(() => true, () => true, () => false, true)).toEqual([LEFT]);
  });

  it("lists them as possible on the next try, and never as there", () => {
    expect(incidentLine(null, true)).toMatch(/^Any Something’s happened records/);
    expect(incidentLine(null)).toBeNull();
    expect(incidentLine(false, true)).toBeNull();
    expect(incidentLine(true, true)).toMatch(/^Your Something’s happened records/);
  });
});
