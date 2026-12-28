import { describe, expect, it } from "vitest";
import { buildPlan } from "../../lib/household/plan";
import { DESIGN_CHANGES } from "../../lib/household/design-changes";
import { startMap, updatePerson } from "../../lib/household/state";

const today = "2026-12-08";
const on = { ...DESIGN_CHANGES, answeredCounts: true };
const child = () => updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, today), "p2", { devices: ["iphone"] });

describe("answering a question on the map counts as done, behind answeredCounts", () => {
  it("adds one to done and keeps the total, for Checks with, Main account and recovery, once the switch is on", () => {
    const plan = (map: ReturnType<typeof child>) => buildPlan(map, today, undefined, undefined, on);
    const before = plan(child());
    const checks = plan(updatePerson(child(), "p2", { checksWith: "p1" }));
    expect(checks.total).toBe(before.total);
    expect(checks.done).toBe(before.done + 1);
    const account = plan(updatePerson(child(), "p2", { account: "apple" }));
    // The account question is answered; recovery is a new question in its place.
    expect(account.done).toBe(before.done + 1);
    expect(account.total).toBe(before.total + 1);
    const recovery = plan(updatePerson(updatePerson(child(), "p2", { account: "apple" }), "p2", { recovery: "p1" }));
    expect(recovery.done).toBe(account.done + 1);
    expect(recovery.total).toBe(account.total);
  });

  it("counts as approved while the switch is off: an answered question leaves the plan and the total", () => {
    expect(DESIGN_CHANGES.answeredCounts).toBe(false);
    const before = buildPlan(child(), today);
    const checks = buildPlan(updatePerson(child(), "p2", { checksWith: "p1" }), today);
    // The approved count is the plan's own steps: answering takes the question off the plan (0 of N becomes 0 of N-1).
    expect(checks.done).toBe(before.done);
    expect(checks.total).toBe(before.total - 1);
    expect(checks.total).toBe(checks.actions.length);
  });
});
