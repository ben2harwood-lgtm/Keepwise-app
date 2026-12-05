import { describe, expect, it } from "vitest";
import { planActionCard } from "../../../features/first-session/action-card";
import { EVENTS } from "../../../features/household-home/journeys";
import { shouldServe } from "../../../lib/launch";

describe("first household action card", () => {
  it("provides a dated next action for every programme", () => {
    for (const event of Object.keys(EVENTS)) {
      const card = planActionCard(event, "together", "2027-01-14");
      expect(card).toMatchObject({ owner: "Do it together", date: "2027-01-14" });
      expect(card?.title).toBeTruthy();
      expect(shouldServe(card?.href ?? "", undefined)).toBe(true);
    }
  });

  it("rejects unknown choices and impossible dates", () => {
    expect(planActionCard("__proto__", "adult", "2027-01-14")).toBeNull();
    expect(planActionCard("new-device", "constructor", "2027-01-14")).toBeNull();
    expect(planActionCard("new-device", "adult", "2027-02-29")).toBeNull();
  });
});
