/**
 * Store privacy gate (22 Dec): the release that opens household sharing must not let it go live until Ben has
 * approved the three disclosure lines on the sharing screen (CLM-3873 short code and waiting status, CLM-3874 the
 * covered adult's access date, CLM-3875 adults approved later). Neither app store reviews a website release, so this
 * test is the check.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

const DISCLOSURES = ["CLM-3873", "CLM-3874", "CLM-3875"];
const signed = (claims as Array<Record<string, unknown>>).map((c) => typeof c.owner === "string" && c.owner.startsWith("KW-352/")
  ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-11", editor: "fixture", editedOn: "2026-12-10" } : c);
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("sharing stays off until the three disclosure lines are approved", () => {
  it("are in the sharing-details group, pending until Ben approves them", () => {
    for (const id of DISCLOSURES) {
      const row = (claims as Array<Record<string, unknown>>).find((c) => c.id === id);
      expect(row, id).toMatchObject({ owner: "KW-352/sharing-details", status: "pending-ben" });
    }
  });

  it.each(DISCLOSURES)("with every other line approved, %s pending keeps sharing off", async (id) => {
    const all = dashboardApprovals(signed, "2026-12-11") as string;
    expect(all.split(",")).toContain("sharing-details");
    const held = dashboardApprovals(signed.map((c) => c.id === id ? { ...c, status: "pending-ben" } : c), "2026-12-11") as string;
    expect(held.split(",")).not.toContain("sharing-details");
    // That build's switch: on the launch list, notice approved, sharing-details not: never live.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", held);
    const { syncLive } = await import("../../lib/sync/switch");
    expect(syncLive("1", "r1", undefined)).toBe(false);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", all);
    expect(syncLive("1", "r1", undefined)).toBe(true);
  });
});
