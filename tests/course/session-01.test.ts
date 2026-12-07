import { describe, expect, it } from "vitest";
import { ROUTES } from "../../components/course/session-01";

describe("course session 1 player data", () => {
  it("has the three age routes", () => {
    expect(ROUTES.map((r) => r.id)).toEqual(["together", "alongside", "hard-cases"]);
  });

  for (const route of ROUTES) {
    it(`${route.id}: every question has a way forward and ends with the callback card`, () => {
      for (const step of route.steps) {
        if (step.kind === "choice") expect(step.options.some((o) => o.outcome === "next")).toBe(true);
        if (step.kind === "contacts") {
          expect(step.contacts.some((o) => o.outcome === "next")).toBe(true);
          expect(step.after.length).toBeGreaterThan(0);
        }
      }
      expect(route.steps.at(-1)?.kind).toBe("end");
      expect(route.steps.filter((s) => s.kind === "end")).toHaveLength(1);
    });

    it(`${route.id}: practises a genuine message as well as fakes`, () => {
      const genuine = route.steps.filter(
        (s) => s.kind === "choice" && s.options.some((o) => o.outcome === "next" && /normally|thank you/i.test(o.label)),
      );
      expect(genuine.length).toBeGreaterThan(0);
    });
  }

  it("never asks the family to type or store anything", () => {
    const text = JSON.stringify(ROUTES);
    expect(text).not.toMatch(/saved to|we'll remember|your progress is saved/i);
  });
});
