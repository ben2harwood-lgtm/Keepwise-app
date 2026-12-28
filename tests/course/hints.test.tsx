import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { PaperSession } from "../../components/course/PaperSession";
import { ROUTES } from "../../components/course/session-01";
import { SAMPLE } from "../../components/course/sample";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { COURSE_OPEN, courseLineState } from "../helpers/switch-state";

vi.hoisted(() => vi.stubEnv("NEXT_PUBLIC_COURSE_HINTS", "1"));

describe("authored course hints", () => {
  it("covers every practice decision without reading out the clue or reason before a pick", () => {
    const routes = [SAMPLE, ...ROUTES, ...Object.values(SESSION_ROUTES).flatMap(session => session.routes)];
    for (const route of routes) {
      for (const step of route.steps) {
        if (step.kind !== "choice" && step.kind !== "contacts") continue;
        expect(step.hints, step.title).toHaveLength(1);
        for (const line of [step.hints![0], step.answerReason]) {
          expect(line).toBeTruthy();
          expect(stepSpeech(step, false)).not.toContain(line);
          // Waiting while the course is closed; approved, named and dated once it is open (courseLineState).
          expect(claims.find(c => c.wording === line)?.status, line).toBe(COURSE_OPEN ? "approved" : "pending-ben");
          expect(courseLineState(claims.find(c => c.wording === line)), line).toBe(true);
        }
      }
    }
  });

  it("keeps the prompt and explanation in the adult keys, including the sample", () => {
    const paper = renderToStaticMarkup(<PaperSession number={1} title="Practice" routes={ROUTES} />);
    for (const [part, route] of [[paper.split('id="route-together"')[0], SAMPLE],
      [paper.split('id="route-together"')[1].split("</details>")[0], ROUTES[0]]] as const) {
      const [questions, key] = part.split("Answers for the adult");
      expect(key).toContain("After two tries");
      for (const step of route.steps) {
        if (step.kind !== "choice" && step.kind !== "contacts") continue;
        for (const line of [step.hints![0], step.answerReason!]) {
          expect(questions).not.toContain(line);
          expect(key).toContain(line);
        }
      }
    }
  });
});
