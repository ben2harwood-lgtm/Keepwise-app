import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { ROUTES as S1 } from "../../components/course/session-01";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { claims } from "../../content/claims/register.json";
import { COURSE_OPEN, courseLineState } from "../helpers/switch-state";

const ALL = { "the-voice-and-the-ask": S1, ...Object.fromEntries(Object.entries(SESSION_ROUTES).map(([k, v]) => [k, v.routes])) };

describe("every course session", () => {
  it("all ten sessions are playable and have data", () => {
    for (const s of COURSE_SESSIONS) {
      expect(s.href, s.id).toBeTruthy();
      expect(ALL[s.id as keyof typeof ALL], s.id).toBeDefined();
    }
  });

  it("keeps the script scenes together in the pending wording for Ben", () => {
    const scenes = Object.values(ALL).flatMap(routes => routes.flatMap(route =>
      route.steps.flatMap(step => step.kind === "contacts" && !step.standalone ? [step.known] : [])
    ));
    // CLM-2628 holds the scenes. Scenes reviewed for only some ages sit in claims split by age, one set of ages each
    // (22 Dec 2026); after the 27 Dec rebuild those claims are grouped by session, so look for every claim that holds a scene.
    expect(claims.find(claim => claim.id === "CLM-2628")?.scenes?.length).toBeGreaterThan(0);
    const holds = (claim: (typeof claims)[number], scene?: string) => ([claim.wording, ...(claim.lines ?? []), ...(claim.scenes ?? [])] as (string | undefined)[]).includes(scene);
    for (const scene of scenes) {
      const held = claims.filter(claim => holds(claim, scene));
      expect(held.length, scene).toBeGreaterThan(0);
      // Waiting while the course is closed; approved, named and dated once it is open (courseLineState).
      for (const claim of held) {
        expect(claim.status, scene).toBe(COURSE_OPEN ? "approved" : "pending-ben");
        expect(courseLineState(claim as never), scene).toBe(true);
      }
    }
  });

  it.each(COURSE_SESSIONS)("puts the scene immediately before each neutral contact list in script $number", ({ number, id }) => {
    const script = readFileSync(`docs/content/course/session-${String(number).padStart(2, "0")}-${id}.md`, "utf8");
    const routes = number === 1 ? S1 : SESSION_ROUTES[id].routes;
    for (const route of routes) for (const step of route.steps) {
      // The standalone bank exercise is a fill-in prompt in the script, without a list.
      if (step.kind !== "contacts" || step.standalone) continue;
      const first = step.contacts[0].label;
      const start = first.startsWith("Grandma ·") ? `1. The paper list has "${first}"` : `- ${first}`;
      expect(step.known, step.title).toBeTruthy();
      expect(script.includes(`${step.known}\n\n${start}`), step.title).toBe(true);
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
