/** The relative's large-type view holds emergency and fraud advice: it opens only with every line approved (22 Dec 2026). */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";

it("opens the relative's view only with every line in the relative group approved, and points to /emergency otherwise", () => {
  const home = readFileSync("components/household/MapHome.tsx", "utf8");
  expect(home).toContain('const relativeOpen = approved("relative");');
  expect(home).toContain("if (showing && relativeOpen) return <RelativeView");
  expect(home).toContain('!relativeOpen && <p className={styles.noPrint}><a href="/emergency">');
  expect(home).toContain('relativeOpen && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="relative-views">');
  const rows = claims.filter((c) => c.owner === "KW-352/relative");
  expect(rows.map((c) => c.id)).toEqual(Array.from({ length: 15 }, (_, i) => `CLM-${3635 + i}`));
  // Ben approved all 15 on 22 Dec 2026 (CLM-3635 on its own card, CLM-3636..3649 on the 122-line card): the view is open.
  expect(rows.every((c) => c.status === "approved" && c.approvedBy === "Ben" && c.editor === "Ben" && c.approvedOn === "2026-12-22")).toBe(true);
  expect(dashboardApprovals(undefined, "2026-12-22").split(",")).toContain("relative");
  // One row back to pending closes the whole view again.
  const one = claims.map((c) => c.id === "CLM-3644" ? { ...c, status: "pending-ben" } : c);
  expect(dashboardApprovals(one, "2026-12-22").split(",")).not.toContain("relative");
});

it("puts 999 first and uses the approved bank and landline wording", () => {
  const view = readFileSync("components/household/RelativeView.tsx", "utf8");
  // The 999 line is the one Ben signed for /emergency (CLM-421-001), and it comes first.
  const urgent = view.indexOf("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
  expect(urgent).toBeGreaterThan(0);
  expect(urgent).toBeLessThan(view.indexOf("If a call, text or message feels wrong"));
  expect(view).not.toContain("a crime is happening right now");
  expect(view).toContain("Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
  expect(view).toContain("If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.");
  expect(view).not.toMatch(/number on the back of your bank card|wait a few minutes/);
});
