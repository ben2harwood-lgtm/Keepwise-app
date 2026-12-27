/**
 * The privacy notice's member-tools lines and the tools and features they describe go live together (21 Dec 2026,
 * /mnt/project-files/dashboard/wording/notice-and-tools-together.md): neither can appear first.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

const TOOLS = ["household-home", "household-coordination", "device-handover", "my-way", "real-cost-lab", "account-guidance",
  "backup-restore-drill", "photo-cleaner", "link-and-qr", "prompt-privacy", "evidence-workspace", "privacy-review"];
const noticeRows = claims.filter((c) => c.owner === "KW-352/notice");

describe("notice and tools together", () => {
  it("no tool the notice describes is published and enabled unless the notice is approved", async () => {
    const open = dashboardApprovals().split(",").includes("notice");
    for (const tool of TOOLS) {
      const mod = await import(`../../features/${tool}/manifest.ts`);
      const manifest = mod.manifest ?? mod.default;
      expect(manifest?.reviewStatus, tool).toBeDefined();
      if (manifest.reviewStatus === "published" && manifest.release === "enabled") expect(open, tool).toBe(true);
    }
  });

  it("every privacy-page line in the group sits behind the group's own switch", () => {
    const page = readFileSync("app/privacy/page.tsx", "utf8");
    const gated = [...page.matchAll(/\{toolsNotice\(\) && (<>[\s\S]*?<\/>|[\s\S]*?)\}\n/g)].map((m) => m[1]).join("\n");
    const onPage = noticeRows.filter((c) => c.sources.includes("app/privacy/page.tsx"));
    expect(onPage.length).toBe(4);
    for (const row of onPage) expect(gated, row.id).toContain(row.wording);
    expect(page).toContain('const toolsNotice = () => groupApproved("notice");');
  });

  it("what approved adults see about each child has its own group, inside the sharing section only", () => {
    const page = readFileSync("app/privacy/page.tsx", "utf8");
    const row = claims.find((c) => c.id === "CLM-7823")!;
    expect(row.owner).toBe("KW-352/sharing-details");
    expect(page).toContain(`{sharingDetails() && <p>${row.wording}`);
    expect(page).toContain('const sharingDetails = () => groupApproved("sharing-details");');
  });
});
