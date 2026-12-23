/** The relative's large-type view holds emergency and fraud advice: it opens only with every line approved (22 Dec 2026). */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

it("keeps the whole relative's view closed until the relative group is approved, and points to /emergency meanwhile", () => {
  const home = readFileSync("components/household/MapHome.tsx", "utf8");
  expect(home).toContain('const relativeOpen = approved("relative");');
  expect(home).toContain("if (showing && relativeOpen) return <RelativeView");
  expect(home).toContain('!relativeOpen && <p className={styles.noPrint}><a href="/emergency">');
  expect(home).toContain('relativeOpen && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="relative-views">');
  const rows = claims.filter((c) => c.owner === "KW-352/relative");
  expect(rows.map((c) => c.id)).toEqual(Array.from({ length: 15 }, (_, i) => `CLM-${3635 + i}`));
  const signed = claims.map((c) => c.owner === "KW-352/relative"
    ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-22", editor: "fixture", editedOn: "2026-12-22" } : c);
  expect(dashboardApprovals(undefined, "2026-12-22").split(",")).not.toContain("relative");
  expect(dashboardApprovals(signed, "2026-12-22").split(",")).toContain("relative");
});

it("puts 999 first and uses the approved bank and landline wording", () => {
  const view = readFileSync("components/household/RelativeView.tsx", "utf8");
  expect(view.indexOf("call 999.")).toBeLessThan(view.indexOf("If a call, text or message feels wrong"));
  expect(view).toContain("Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
  expect(view).toContain("If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.");
  expect(view).not.toMatch(/number on the back of your bank card|wait a few minutes/);
});
