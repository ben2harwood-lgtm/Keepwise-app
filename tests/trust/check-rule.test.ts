import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import register from "../../content/claims/register.json";
import { CHECK_RULE, CHECK_RULE_CLAIMS, overdueAgrees, shownCheck } from "../../lib/trust/check-rule";
import { FRESHNESS_DAYS } from "../../lib/trust/freshness";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";

/** The one guide check rule (lib/trust/check-rule.ts, docs/content/source-reviews/README.md). Unlocked here. */

vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd".repeat(5), checker: "ab".repeat(32), answer: "cd".repeat(32), passedOn: "2026-12-10", benAgreedOn: "2026-12-11" },
}));

const claims = register.claims as { id: string; wording: string; status: string; sources: string[]; surfaces: string[] }[];
const SURFACES: Record<keyof typeof CHECK_RULE, string[]> = {
  meaning: ["/trust", "/trust/freshness", "/library/whats-changed"],
  overdue: ["/trust"],
  guideChecked: ["/guides/[slug]", "/library/whats-changed"],
  guideOverdue: ["/guides/[slug]"],
  listOverdue: ["/trust/freshness"],
};

it("has its windows and its overdue sentence agree", () => {
  expect(FRESHNESS_DAYS).toEqual({ "Setup guide": 90, "Scam guide": 90, "AI guide": 60, "Family guide": 90 });
  expect(overdueAgrees()).toBe(true);
  expect(overdueAgrees({ "AI guide": 60, "Setup guide": 90, "Scam guide": 30 })).toBe(false);
  expect(overdueAgrees({ "AI guide": 45, "Setup guide": 90 })).toBe(false);
  expect(overdueAgrees({ "AI guide": 60, "Setup guide": 120 })).toBe(false);
});

it("is written once: each sentence lives only in the rule file and the README, and is registered, waiting for Ben or approved", () => {
  const readme = readFileSync("docs/content/source-reviews/README.md", "utf8").replace(/\s+/g, " ");
  const files = readFileSync("lib/trust/check-rule.ts", "utf8");
  for (const key of Object.keys(CHECK_RULE) as (keyof typeof CHECK_RULE)[]) {
    const words = CHECK_RULE[key];
    expect(readme, key).toContain(words);
    expect(files.split(JSON.stringify(words)).length - 1, key).toBe(1);
    const claim = claims.filter((c) => c.id === CHECK_RULE_CLAIMS[key]);
    expect(claim, key).toHaveLength(1);
    expect(claim[0]).toMatchObject({ wording: words, sources: ["lib/trust/check-rule.ts"], surfaces: SURFACES[key] });
    expect(waitingUntouchedOrApproved(claim[0] as never), key).toBe(true);
  }
  // No other page, component or library file carries the rule's words: they all take them from the rule file.
  for (const key of Object.keys(CHECK_RULE) as (keyof typeof CHECK_RULE)[]) {
    const hits = execFileSync("git", ["grep", "--untracked", "-l", "-F", CHECK_RULE[key], "--", "app", "components", "lib", "scripts"], { encoding: "utf8" }).trim().split("\n");
    expect(hits, key).toEqual(["lib/trust/check-rule.ts"]);
  }
  // The sentences it replaced are withdrawn.
  for (const id of ["CLM-366-626", "CLM-8183", "CLM-7487", "CLM-433-001", "CLM-433-006", "CLM-433-004"]) {
    expect(claims.find((c) => c.id === id)?.status, id).toBe("withdrawn");
  }
});

it("applies the windows exactly, and anything uncertain is no check", () => {
  expect(GUIDE_CHECK_DATES_OPEN).toBe(true);
  const g = (kind: string, sourcesCheckedOn?: string) => ({ slug: "x", title: "X", kind, sourcesCheckedOn });
  expect(shownCheck(g("AI guide", "2027-01-01"), "2027-03-02")).toEqual({ state: "current", on: "2027-01-01", dueOn: "2027-03-02" });
  expect(shownCheck(g("AI guide", "2027-01-01"), "2027-03-03")).toEqual({ state: "overdue", dueOn: "2027-03-02" });
  for (const kind of ["Setup guide", "Scam guide", "Family guide", "Unknown kind"]) {
    expect(shownCheck(g(kind, "2027-01-01"), "2027-04-01"), kind).toEqual({ state: "current", on: "2027-01-01", dueOn: "2027-04-01" });
    expect(shownCheck(g(kind, "2027-01-01"), "2027-04-02"), kind).toEqual({ state: "overdue", dueOn: "2027-04-01" });
  }
  expect(shownCheck(g("Setup guide"), "2027-01-01")).toEqual({ state: "none" });
  expect(shownCheck(g("Setup guide", "2027-02-01"), "2027-01-01")).toEqual({ state: "none" }); // dated in the future
  expect(shownCheck(g("Setup guide", "2027-02-30"), "2027-03-01")).toEqual({ state: "none" }); // not a real day
});
