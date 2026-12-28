import { describe, expect, it } from "vitest";
import { isStudyBuild, shouldServe } from "../lib/launch";
import { COURSE_OPEN } from "./helpers/switch-state";

describe("family testing study build (KEEPWISE_STUDY=1)", () => {
  it("is on only for the exact value 1", () => {
    expect(isStudyBuild("1")).toBe(true);
    expect(isStudyBuild(" 1 ")).toBe(true);
    for (const v of [undefined, "", "0", "true", "yes"]) expect(isStudyBuild(v), String(v)).toBe(false);
  });

  it("adds the course and nothing else", () => {
    for (const p of ["/course", "/course/", "/course/the-voice-and-the-ask", "/course/the-voice-and-the-ask/paper"]) {
      expect(shouldServe(p, undefined, false, true), p).toBe(true);
      // Outside the study the course is served only once its LAUNCH_PENDING line opens it.
      expect(shouldServe(p, undefined, false, false), p).toBe(COURSE_OPEN);
    }
    for (const p of ["/api/events", "/admin", "/quiz", "/concierge", "/library/x/ai-companion-boundaries", "/courses", "/course-x", "/course/%2e%2e/admin"]) {
      expect(shouldServe(p, undefined, false, true), p).toBe(false);
    }
  });

  it("keeps the ordinary launch list", () => {
    for (const p of ["/", "/library", "/account", "/guides/first-iphone"]) expect(shouldServe(p, undefined, false, true), p).toBe(true);
  });
});
