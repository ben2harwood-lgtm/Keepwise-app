import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { ROUTES as S1 } from "../../components/course/session-01";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";

const ALL = { "the-voice-and-the-ask": S1, ...Object.fromEntries(Object.entries(SESSION_ROUTES).map(([k, v]) => [k, v.routes])) };

describe("every course session", () => {
  it("all ten sessions are playable and have data", () => {
    for (const s of COURSE_SESSIONS) {
      expect(s.href, s.id).toBeTruthy();
      expect(ALL[s.id as keyof typeof ALL], s.id).toBeDefined();
    }
  });

  for (const [id, routes] of Object.entries(ALL)) {
    describe(id, () => {
      it("has the three age routes in order", () => {
        expect(routes.map((r) => r.id)).toEqual(["together", "alongside", "hard-cases"]);
      });
      for (const route of routes) {
        it(`${route.id}: every question has a way forward, and it ends once`, () => {
          for (const step of route.steps) {
            if (step.kind === "choice") expect(step.options.some((o) => o.outcome === "next"), step.title).toBe(true);
            if (step.kind === "contacts") expect(step.contacts.some((o) => o.outcome === "next"), step.title).toBe(true);
          }
          expect(route.steps.at(-1)?.kind).toBe("end");
          expect(route.steps.filter((s) => s.kind === "end")).toHaveLength(1);
        });
        it(`${route.id}: option labels are unique on each step, and read aloud covers every step`, () => {
          for (const step of route.steps) {
            const labels = step.kind === "choice" ? step.options.map((o) => o.label) : step.kind === "contacts" ? step.contacts.map((o) => o.label) : [];
            expect(new Set(labels).size).toBe(labels.length);
            expect(stepSpeech(step, true)).toContain(step.title);
          }
        });
      }
      it("never says anything was saved", () => {
        expect(JSON.stringify(routes)).not.toMatch(/plan saved|\bis saved|saved to|we'll remember|progress is saved/i);
      });
    });
  }

  it("the gate checks every session page and its paper version", () => {
    const config = JSON.parse(readFileSync("scripts/gate/config.json", "utf8"));
    const ids = Object.keys(SESSION_ROUTES);
    expect(config.dynamicSamples["/course/[session]"]).toEqual(ids.map((i) => `/course/${i}`));
    expect(config.dynamicSamples["/course/[session]/paper"]).toEqual(ids.map((i) => `/course/${i}/paper`));
  });
});
