import { describe, it, expect } from "vitest";
import { FORBIDDEN_FIELD_PATTERNS } from "../lib/pii";
import {
  questionnaireQuestions,
  questionnaireKeys,
} from "../lib/questionnaire-data";

/**
 * No-child-PII guardrail (spec §2 data guardrails, §9; acceptance criterion 3).
 * The diagnostic must collect NO child-identifiable data. This proves it at the
 * data layer: every question `key` is checked against the same forbidden-field
 * patterns the API routes enforce, so a future edit that adds a `child_name`,
 * `dob`, `school`, `screenshot`, or upload field fails the build.
 *
 * The two intentionally-optional free-text fields (Q3 name, Q25 worry) are the
 * ONLY places a parent could type identifying detail; they must be flagged so the
 * form renders the skip + redaction notices and the +30d purge applies.
 */
describe("questionnaire collects no child-identifiable field", () => {
  it("no question key matches a forbidden-PII pattern", () => {
    for (const key of questionnaireKeys) {
      for (const re of FORBIDDEN_FIELD_PATTERNS) {
        re.lastIndex = 0;
        expect(re.test(key), `question key "${key}" matches forbidden pattern ${re}`).toBe(false);
      }
    }
  });

  it("the only free-text field is the parent-worry box, flagged optional + pii with a notice", () => {
    // child_firstname was removed 2026-07-04 (blueprint 99 §6; audit F5/F35):
    // "we never ask for your child's name" must be true without exception.
    const freeText = questionnaireQuestions.filter((q) => q.type === "text");
    expect(freeText.map((q) => q.key)).toEqual(["priority_note"]);
    for (const q of freeText) {
      expect(q.optional, `${q.key} must be optional`).toBe(true);
      expect(q.pii, `${q.key} must be flagged pii`).toBe(true);
      expect(q.notice, `${q.key} must carry a notice`).toBeTruthy();
    }
    expect(questionnaireKeys).not.toContain("child_firstname");
  });

  it("age is captured as a canonical band, never a date of birth", () => {
    const ageQ = questionnaireQuestions.find((q) => q.key === "age_band");
    expect(ageQ?.type).toBe("ageband");
    expect(ageQ?.options).toEqual(["5–10", "11–12", "13–14", "15–16", "17–18"]);
  });
});
