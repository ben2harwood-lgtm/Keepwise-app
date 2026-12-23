import { describe, expect, it } from "vitest";
import { buildPlan } from "../../lib/household/plan";
import { startMap, updatePerson } from "../../lib/household/state";

const today = "2026-12-08";

describe("answering a question on the map counts as done", () => {
  it("adds one to done and keeps the total, for Checks with, Main account and recovery", () => {
    const map = startMap({ adults: [], children: ["11-12"], older: [] }, today);
    const child = updatePerson(map, "p2", { devices: ["iphone"] });
    const before = buildPlan(child, today);
    const checks = buildPlan(updatePerson(child, "p2", { checksWith: "p1" }), today);
    expect(checks.total).toBe(before.total);
    expect(checks.done).toBe(before.done + 1);
    const account = buildPlan(updatePerson(child, "p2", { account: "apple" }), today);
    // The account question is answered; recovery is a new question in its place.
    expect(account.done).toBe(before.done + 1);
    expect(account.total).toBe(before.total + 1);
    const recovery = buildPlan(updatePerson(updatePerson(child, "p2", { account: "apple" }), "p2", { recovery: "p1" }), today);
    expect(recovery.done).toBe(account.done + 1);
    expect(recovery.total).toBe(account.total);
  });
});
