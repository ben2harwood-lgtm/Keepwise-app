/** Rehearsal 2, B3 item 3: the household sheet's new intro line is one pending row in its own closed group. */
import { describe, expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { groupRowState, OPEN_GROUPS } from "../helpers/switch-state";

describe("tool-sheet group", () => {
  const row = claims.find((c) => c.id === "CLM-424-187")!;
  it("is one pending row, owned by the group, sourced to MemberTool, on all seven tool pages", () => {
    expect(groupRowState(row as never, "tool-sheet")).toBe(true);
    expect(row).toMatchObject({ owner: "KW-352/tool-sheet", status: OPEN_GROUPS.includes("tool-sheet") ? "approved" : "pending-ben", sources: ["components/MemberTool.tsx"],
      wording: "Your wording, based on the choices shown above. Come back to it together." });
    expect(row.surfaces).toHaveLength(7);
    expect(claims.filter((c) => c.owner === "KW-352/tool-sheet")).toHaveLength(1);
  });
  it("stays closed in an ordinary build until Ben signs it", () => {
    // Closed while CLM-424-187 waits; open in the build only once it is signed and dated.
    if (row.status !== "approved") expect(dashboardApprovals().split(",")).not.toContain("tool-sheet");
    else expect(dashboardApprovals().split(",").includes("tool-sheet")).toBe(groupRowState(row as never, "tool-sheet"));
  });
  it("opens with a signed, dated row", () => {
    const signed = claims.map((c) => c.id === "CLM-424-187" ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-28",
      editor: "test", editedOn: "2026-12-28" } : c);
    expect(dashboardApprovals(signed, "2026-12-29").split(",")).toContain("tool-sheet");
  });
});
