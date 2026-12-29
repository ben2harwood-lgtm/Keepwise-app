/** The relative's large-type view holds emergency and fraud advice: it opens only with every line approved (22 Dec 2026). */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { groupRowState, OPEN_GROUPS } from "../helpers/switch-state";

it("opens the relative's view only with every line in the relative group approved, and points to /emergency otherwise", () => {
  const home = readFileSync("components/household/MapHome.tsx", "utf8");
  expect(home).toContain('const relativeOpen = approved("relative");');
  expect(home).toContain("if (showing && relativeOpen) return <RelativeView");
  expect(home).toContain('!relativeOpen && <p className={styles.noPrint}><a href="/emergency">');
  expect(home).toContain('relativeOpen && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="relative-views">');
  const rows = claims.filter((c) => c.owner === "KW-352/relative" && c.status !== "withdrawn");
  const signed = Array.from({ length: 15 }, (_, i) => `CLM-${3635 + i}`).filter((id) => id !== "CLM-3635" && id !== "CLM-3648");
  expect(rows.map((c) => c.id)).toEqual([...signed, "CLM-422-960", "CLM-422-961"]);
  // Ben approved all 15 on 22 Dec 2026. On 28 Dec Astra failed the landline and bank lines (CLM-3635, CLM-3648) site-wide;
  // they are withdrawn, and their replacements (CLM-422-960, 961) wait for Ben, so the view is closed until he signs them.
  expect(rows.filter((c) => signed.includes(c.id)).every((c) => c.status === "approved" && c.approvedBy === "Ben" && c.editor === "Ben" && c.approvedOn === "2026-12-22")).toBe(true);
  // The replacements wait while the group is closed, and are approved by name and date once it opens; the view follows.
  for (const c of rows.filter((c) => !signed.includes(c.id))) expect(groupRowState(c as never, "relative"), c.id).toBe(true);
  expect(dashboardApprovals(undefined, "2026-12-28").split(",").includes("relative")).toBe(OPEN_GROUPS.includes("relative"));
  if (!OPEN_GROUPS.includes("relative")) expect(rows.filter((c) => !signed.includes(c.id)).every((c) => c.status === "pending-ben")).toBe(true);
  // Once Ben signs both, the view opens again; one row back to pending closes it.
  const sign = (c: (typeof claims)[number]) => ({ ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-28", editor: "Ben", editedOn: "2026-12-28" });
  const both = claims.map((c) => c.id === "CLM-422-960" || c.id === "CLM-422-961" ? sign(c) : c);
  expect(dashboardApprovals(both, "2026-12-28").split(",")).toContain("relative");
  const one = both.map((c) => c.id === "CLM-3644" ? { ...c, status: "pending-ben" } : c);
  expect(dashboardApprovals(one, "2026-12-28").split(",")).not.toContain("relative");
});

it("puts 999 first and uses the shared landline words (SAME-FAULT-landline.md, 28 Dec)", () => {
  const view = readFileSync("components/household/RelativeView.tsx", "utf8");
  expect(view.indexOf("{urgentLine()}")).toBeGreaterThan(0);
  expect(view.indexOf("{urgentLine()}")).toBeLessThan(view.indexOf("If a call, text or message feels wrong"));
  expect(view).toContain("Worried about your bank? Use a different phone line if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
  expect(view).toContain("Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.");
  expect(view).not.toMatch(/someone whose voice|different phone if you can|is your only phone/);
  expect(view).not.toMatch(/number on the back of your bank card|wait a few minutes/);
});
