import { numbersAsWords } from "../helpers/phone-numbers";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { PaperSession } from "../../components/course/PaperSession";
import { SessionData } from "../../components/course/SessionData";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { ROUTES } from "../../components/course/session-01";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { REAL_HEADING } from "../../components/course/types";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import { claimEntries, courseClaims, heldTexts, holder } from "./live-copy";
import { COURSE_OPEN, courseLineState } from "../helpers/switch-state";

const heading = "What happens next in this story?";
const sessions = COURSE_SESSIONS.map(({ number, title, id }) => ({
  number, title, routes: number === 1 ? ROUTES : SESSION_ROUTES[id].routes,
}));
const text = (html: string) => numbersAsWords(html).replace(/<[^>]+>/g, " ").replace(/&#(?:39|x27);/g, "'")
  .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");

afterEach(() => vi.unstubAllEnvs());

it("keeps the registered scene wording behind an explicit opt-in", () => {
  vi.stubEnv("KEEPWISE_COURSE_CONSEQUENCES", "true");
  const page = text(renderToStaticMarkup(<PaperSession {...sessions[0]} />));
  const claim = claims.find(c => c.wording === heading)!;
  expect(checkRenderedClaims("/course/the-voice-and-the-ask/paper", page, [claim])).toEqual([]);
  // Closed, the gate stops the heading because its claim waits; once the course is open and it is approved, it passes.
  if (!COURSE_OPEN) expect(checkRenderedClaims("/course/the-voice-and-the-ask/paper", heading, claims).join()).toContain("pending-ben");
  else {
    expect(courseLineState(claim)).toBe(true);
    expect(checkRenderedClaims("/course/the-voice-and-the-ask/paper", heading, claims)).toEqual([]);
  }
  expect(renderToStaticMarkup(<SessionData id="data" routes={ROUTES} />)).not.toContain('"consequence"');
});

it("keeps drafts out of page data and paper by default", () => {
  vi.stubEnv("KEEPWISE_COURSE_CONSEQUENCES", undefined);
  for (const session of sessions) {
    expect(renderToStaticMarkup(<SessionData id="data" routes={session.routes} />)).not.toContain('"consequence"');
    expect(renderToStaticMarkup(<PaperSession {...session} />)).not.toContain(heading);
  }
  // Session 10 now has its own consequence lines too (PR 349 repair); tests/course/repair-349.test.tsx checks them.
});

it("covers every choice and contact in sessions 1–9 in the adult key and speech, only after choosing", () => {
  vi.stubEnv("KEEPWISE_COURSE_CONSEQUENCES", "1");
  const scenes: string[] = [];
  for (const session of sessions.slice(0, 9)) {
    const data = renderToStaticMarkup(<SessionData id="data" routes={session.routes} />);
    const paper = renderToStaticMarkup(<PaperSession {...session} />);
    for (const route of session.routes) {
      const section = paper.split(`id="route-${route.id}"`)[1].split("</details>")[0];
      const [questions, key] = text(section).split(`Answers for the adult: ${route.name}`);
      expect(section).toMatch(/<details[^>]*><summary[^>]*>Answers for the adult/);
      for (const step of route.steps) {
        const options = step.kind === "choice" ? step.options : step.kind === "contacts" ? step.contacts : [];
        for (const option of options) {
          const lines = option.consequence!;
          expect(lines, option.label).toBeDefined();
          expect([2, 3]).toContain(lines.length);
          for (const line of lines) expect(line.trim().length).toBeGreaterThan(0);
          const scene = lines.join(" ");
          scenes.push(scene);
          expect(scene).not.toMatch(/\b(safe|protected|guarantee|score|streak|timer)\b|expert.reviewed/i);
          expect(data).toContain(JSON.stringify(lines));
          expect(questions).not.toContain(scene);
          expect(stepSpeech(step, false)).not.toContain(scene);
          expect(stepSpeech(step, false, undefined, lines)).not.toContain(scene);
          const result = [heading, scene, option.feedback].join(" ");
          expect(stepSpeech(step, false, option.feedback, lines)).toContain(result);
          // Round 7, finding 4: an urgent repair comes first in the key, before the story.
          expect(key).toContain([option.label, ...(option.repair ? [`${REAL_HEADING}: ${option.repair}`] : []), result].join(" "));
        }
      }
    }
  }
  expect(scenes).toHaveLength(704);
  // Every scene is held by the course's own claims, and the heading's claim waits for approval.
  const find = holder(heldTexts(claimEntries(courseClaims(claims))));
  expect(scenes.filter(scene => !find(scene))).toEqual([]);
  expect(claims.find(c => c.wording === heading)).toMatchObject({ id: "CLM-232", status: COURSE_OPEN ? "approved" : "pending-ben" });
  expect(courseLineState(claims.find(c => c.wording === heading))).toBe(true);
});
