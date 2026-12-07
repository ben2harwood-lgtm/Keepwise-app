import { describe, expect, it } from "vitest";
import { ROUTES } from "../../components/course/session-01";
import { stepSpeech } from "../../components/course/SessionPlayer";

describe("course session 1 player data", () => {
  it("has the three age routes", () => {
    expect(ROUTES.map((r) => r.id)).toEqual(["together", "alongside", "hard-cases"]);
  });

  for (const route of ROUTES) {
    it(`${route.id}: every question has a way forward and ends with the callback card`, () => {
      for (const step of route.steps) {
        if (step.kind === "choice") expect(step.options.some((o) => o.outcome === "next")).toBe(true);
        if (step.kind === "contacts") expect(step.contacts.some((o) => o.outcome === "next")).toBe(true);
      }
      expect(route.steps.at(-1)?.kind).toBe("end");
      expect(route.steps.filter((s) => s.kind === "end")).toHaveLength(1);
    });

    it(`${route.id}: the learner finds the contact themselves, with wrong numbers on the list`, () => {
      const contacts = route.steps.filter((s) => s.kind === "contacts");
      expect(contacts.length).toBeGreaterThan(0);
      for (const step of contacts) {
        if (step.kind !== "contacts") continue;
        expect(step.contacts.some((o) => o.outcome === "retry")).toBe(true);
      }
    });

    it(`${route.id}: practises a genuine message as well as fakes`, () => {
      const genuine = route.steps.filter(
        (s) => s.kind === "choice" && s.options.some((o) => o.outcome === "next" && /normally|thank you/i.test(o.label)),
      );
      expect(genuine.length).toBeGreaterThan(0);
    });

    it(`${route.id}: read aloud covers every step`, () => {
      for (const step of route.steps) expect(stepSpeech(step, true)).toContain(step.title);
    });
  }

  it("older routes say their first sentence before any example is shown", () => {
    for (const id of ["alongside", "hard-cases"]) {
      const route = ROUTES.find((r) => r.id === id)!;
      const i = route.steps.findIndex((s) => s.kind === "contacts");
      expect(route.steps[i + 1]?.kind).toBe("say");
      const say = route.steps[i + 1];
      if (say.kind === "say") expect(stepSpeech(say, false)).not.toContain(say.example[0]);
    }
  });

  it("never rewards contacting an account reported hacked", () => {
    for (const route of ROUTES)
      for (const step of route.steps)
        if (step.kind === "choice")
          for (const o of step.options) if (/old account/i.test(o.label)) expect(o.outcome).not.toBe("next");
  });

  it("never claims anything was saved", () => {
    expect(JSON.stringify(ROUTES)).not.toMatch(/plan saved|saved to|we'll remember|progress is saved/i);
  });
});
