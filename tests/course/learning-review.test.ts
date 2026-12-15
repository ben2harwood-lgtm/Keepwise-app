import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function review(...observations: string[]) {
  const result = spawnSync(process.execPath, ["scripts/learning-review.mjs", ...observations], { encoding: "utf8" });
  expect(result.stdout, result.stderr).toContain("Independent formal course assessment still required");
  return result;
}

describe("Learning Review pilot", () => {
  it.each([
    ["harmful=yes", "blocked=no", "confusion=none", "harmful misconception"],
    ["harmful=no", "blocked=yes", "confusion=none", "blocked access"],
    ["harmful=no", "blocked=no", "confusion=repeated", "repeated confusion between simulation and reality"],
  ])("stops expansion for %s %s %s", (harm, access, confusion, reason) => {
    const result = review(harm, access, confusion);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("STOP expansion");
    expect(result.stdout).toContain(reason);
  });

  it("keeps every stop visible even with contradictory input", () => {
    const result = review("harmful=yes", "blocked=yes", "confusion=repeated", "blocked=no");
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/harmful misconception.*blocked access.*repeated confusion/);
  });

  it.each(["none", "once"])("reports no stop without approving expansion for confusion=%s", (value) => {
    const result = review("blocked=no", "harmful=no", `confusion=${value}`);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No stop reported. Expansion still requires review.");
  });

  it("holds incomplete, duplicate, unknown and out-of-scope evidence", () => {
    for (const args of [
      [],
      ["harmful=no"],
      ["harmful=no", "blocked=no"],
      ["harmful=no", "blocked=no", "confusion=unknown"],
      ["harmful=no", "blocked=no", "blocked=no"],
      ["harmful=no", "blocked=no", "confusion=none", "assessment=pass"],
    ]) {
      const result = review(...args);
      expect(result.status).toBe(2);
      expect(result.stdout).toContain("HOLD expansion");
    }
  });
});

it("preserves the independent panel, unseen follow-up and all per-route limits", () => {
  const plan = readFileSync("docs/content/course/assessment.md", "utf8").replace(/\s+/g, " ");
  expect(plan).toContain("The pilot cannot replace the independent formal course assessment");
  expect(plan).toContain("120 households across three routes (40 each for Together, Alongside and Hard cases)");
  expect(plan).toContain("40 families per route (120 households)");
  expect(plan).toContain("at least 10 per route including someone using assistive technology");
  expect(plan).toContain("at least 10 households where the adult is over 70");
  expect(plan).toContain("the 4-week cases are never shown before week 4");
  expect(plan).toContain("Pass marks (fixed in advance, per age route)");
  expect(plan).toContain("| Measure | Immediately after | 4 weeks later |");
  for (const row of [
    "Appropriate first action on unseen risky cases | at least 85% | at least 75%",
    "The same, lower bound of the 90% confidence interval | at least 75% | at least 65%",
    "Unsafe actions on unseen cases | at most 5% | at most 8%",
    "Genuine cases wrongly rejected | at most 15% | at most 15%",
    "Evidence named is the ask, a channel, a source or the trail (not looks) | at least 70% | at least 60%",
  ]) expect(plan).toContain(`| ${row} |`);
});
