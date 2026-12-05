import { describe, it, expect } from "vitest";
import { checkNoChildPii } from "../lib/pii";
import { quizQuestions } from "../lib/quiz-data";

/**
 * No-child-PII guardrail (spec §2 / §10.3). Asserts the quiz schema carries no
 * child-identifiable fields, and that the server-side guard rejects any payload
 * whose keys name child PII.
 */

describe("quiz schema contains no child-identifiable fields", () => {
  const forbidden = /child[_-]?name|full[_-]?name|dob|date[_-]?of[_-]?birth|school|screenshot|photo/i;
  for (const q of quizQuestions) {
    it(`question key "${q.key}" is not a child-PII field`, () => {
      expect(forbidden.test(q.key)).toBe(false);
    });
  }
  it("captures age as a band, never a date of birth", () => {
    const ageQ = quizQuestions.find((q) => q.key === "age_band");
    expect(ageQ).toBeDefined();
    // Options are bands like "13–14", never a date.
    for (const [label] of ageQ!.a) {
      expect(/\d{4}|\/|date of birth/i.test(label)).toBe(false);
    }
  });
});

describe("checkNoChildPii rejects forbidden payloads", () => {
  it("rejects child_name", () => {
    expect(checkNoChildPii({ child_name: "x" }).ok).toBe(false);
  });
  it("rejects dob", () => {
    expect(checkNoChildPii({ dob: "2012-01-01" }).ok).toBe(false);
  });
  it("rejects school", () => {
    expect(checkNoChildPii({ school: "St Mary's" }).ok).toBe(false);
  });
  it("rejects screenshot", () => {
    expect(checkNoChildPii({ screenshot: "data:..." }).ok).toBe(false);
  });
  it("rejects nested child PII", () => {
    const res = checkNoChildPii({ props: { childName: "x" }, band: "good" });
    expect(res.ok).toBe(false);
    expect(res.offendingKeys).toContain("childName");
  });
});

describe("checkNoChildPii accepts clean payloads", () => {
  it("accepts a quiz completion", () => {
    expect(
      checkNoChildPii({ score: 6, band: "opportunities", email: "a@b.com", marketing_consent: true })
        .ok,
    ).toBe(true);
  });
  it("accepts a funnel event", () => {
    expect(checkNoChildPii({ type: "quiz_complete", props: { band: "focus" } }).ok).toBe(true);
  });
});
