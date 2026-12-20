import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { ROUTES as S1 } from "../../components/course/session-01";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { claims } from "../../content/claims/register.json";

const ALL = { "the-voice-and-the-ask": S1, ...Object.fromEntries(Object.entries(SESSION_ROUTES).map(([k, v]) => [k, v.routes])) };
const practice = claims.find(c => c.id === "CLM-171");

it("accepts blocking the coursework offer or asking a teacher, and rewinds payment", () => {
  const step = S1.find(r => r.id === "hard-cases")!.steps.find(s => s.kind === "choice" && s.message?.text.includes("English coursework"));
  if (step?.kind !== "choice") throw Error("Missing coursework offer");
  const block = step.options.find(o => o.label.includes("block the sender"))!;
  expect(block.outcome).toBe("next");
  expect(block.feedback).toContain("your own work");
  expect(block.consequence).toEqual(["You block the sender.", "You go back to your own notes."]);
  expect(claims.find(c => c.wording === block.feedback)?.status).toBe("pending-ben");
  expect(step.options.find(o => o.label.includes("ask a teacher"))?.outcome).toBe("next");
  expect(step.options.find(o => o.label === "Pay")?.outcome).toBe("retry");
});

it("accepts an ordinary reply about the milk and distinguishes asking for proof of identity", () => {
  const step = S1.find(r => r.id === "hard-cases")!.steps.find(s => s.kind === "choice" && s.message?.text.includes("milk"));
  if (step?.kind !== "choice") throw Error("Missing milk errand");
  expect(step.options).toContainEqual(expect.objectContaining({ label: "Reply normally", outcome: "next" }));
  const proof = step.options.find(o => o.label.includes("prove who they are"));
  expect(proof).toMatchObject({ outcome: "stay", feedback: expect.stringContaining("nothing here needs proving") });
  expect(practice).toMatchObject({ status: "pending-ben", scenes: expect.arrayContaining([proof!.label]) });
  expect(stepSpeech(step, false)).not.toContain("which shop and which milk");
});

it("accepts checking each sentence and only warns of losing a fact when discarding the briefing", () => {
  const routes = SESSION_ROUTES["ai-writes-it-doesnt-know"].routes;
  const step = routes.find(r => r.id === "alongside")!.steps.find(s => s.title === "A history briefing");
  if (step?.kind !== "choice") throw Error("Missing history briefing");
  expect(step.options).toContainEqual(expect.objectContaining({ label: "Check each sentence", outcome: "next" }));
  const stay = step.options.filter(o => o.outcome === "stay");
  expect(stay).toMatchObject([{
    label: expect.stringContaining("Discard the whole briefing"),
    consequence: expect.arrayContaining(["The briefing could lose a useful fact."]),
  }]);
  expect(practice).toMatchObject({ status: "pending-ben", scenes: expect.arrayContaining([stay[0].label]) });
  expect(claims.find(c => c.wording === stay[0].feedback)?.status).toBe("pending-ben");
});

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
