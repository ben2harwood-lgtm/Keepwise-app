import { describe, expect, it } from "vitest";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { ROUTES } from "../../components/course/session-01";
import { courseRoutes } from "../../components/course/worked-examples";
import type { Route } from "../../components/course/types";

// Round 8 B1: a risky choice that hands over a code, a login, money or ID shows what to do if it already happened.
const RISKY = /\b(send|read|text|upload|pay|move|lend|do it)\b[^.]*\b(code|login|password|money|£\d+|passport|address|picture|it)\b/i;
const HANDS_OVER = /\b(code|login|password|money|£\d+|passport|address|picture|fee|card)\b/i;

describe("risky hand-over choices carry a repair (Claude review round 8, B1)", () => {
  const all: [string, readonly Route[]][] = [["the-voice-and-the-ask", courseRoutes(1, ROUTES)], ...Object.entries(SESSION_ROUTES).map(([id, v]): [string, readonly Route[]] => [id, v.routes])];
  for (const [id, routes] of all) {
    it(id, () => {
      const missing: string[] = [];
      for (const route of routes) for (const step of route.steps) {
        if (step.kind !== "choice" && step.kind !== "contacts") continue;
        const options = step.kind === "choice" ? step.options : step.contacts;
        const followUp = "followUp" in step && typeof step.followUp === "string" && step.followUp.startsWith("What if");
        for (const option of options) {
          if (option.outcome !== "retry" || !RISKY.test(option.label) || !HANDS_OVER.test(`${option.label} ${option.feedback}`)) continue;
          if (!option.repair && !followUp) missing.push(`${route.id} · ${step.title} · ${option.label}`);
        }
      }
      expect(missing).toEqual([]);
    });
  }
});
