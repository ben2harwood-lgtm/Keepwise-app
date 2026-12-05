import { describe, expect, it } from "vitest";
import rules from "../../../content/rules/scam/pack.json";
import advice from "../../../content/advice/scam/pack.json";
import development from "../../../evaluation/scam/dev/cases.json";

describe("ULT-SC1 draft packs", () => {
  it("links every versioned rule to one draft explanation, action, source and matching example", () => {
    expect(rules.status).toBe("draft");
    expect(advice.status).toBe("draft");
    expect(rules.language).toBe("en");
    expect(new Set(rules.rules.map((rule) => rule.id)).size).toBe(rules.rules.length);
    expect(new Set(advice.blocks.map((block) => block.id)).size).toBe(advice.blocks.length);
    expect(new Set(advice.blocks.map((block) => block.actionId)).size).toBe(advice.blocks.length);
    const sources = new Map(advice.sources.map((source) => [source.id, source]));
    for (const rule of rules.rules) {
      expect(rule.status).toBe("draft");
      expect(rule.reviewer).toBeNull();
      expect(rule.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(rule.exceptions).toContain("educational-example");
      expect(rule.knownLimitations).toBeTruthy();
      const block = advice.blocks.find((item) => item.id === rule.explanationId);
      expect(block).toMatchObject({
        status: "draft", version: rule.adviceVersion, reviewer: null, reviewedOn: null,
        actionId: rule.actionId, sourceIds: rule.sourceIds,
      });
      expect(block?.explanation).toBeTruthy();
      expect(block?.action).toBeTruthy();
      expect(block?.nextReviewTrigger).toBeTruthy();
      for (const sourceId of rule.sourceIds) {
        expect(sources.get(sourceId)).toMatchObject({ url: expect.stringMatching(/^https:\/\//), checkedOn: "2026-11-27" });
      }
      for (const fixtureId of rule.fixtureIds) {
        const fixture = development.cases.find((item) => item.id === fixtureId);
        expect(fixture?.matches.some((match) => match.rule === rule.id)).toBe(true);
      }
    }
  });

  it("contains exactly 120 fictional development cases and every SC6 acceptance row", () => {
    expect(development.purpose).toBe("synthetic-development");
    expect(development.cases).toHaveLength(120);
    expect(new Set(development.cases.map((example) => example.id)).size).toBe(120);
    expect(new Set(development.cases.map((example) => example.coverageCase))).toEqual(new Set([
      "credential-request", "changed-payment-details", "legitimate-urgency", "legitimate-consequential-request",
      "quoted-warning-negation", "calm-sophisticated-scam", "ambiguous-fragment", "unsupported-format-language",
      "inert-malicious-instructions", "exact-spans", "no-match-limitation", "privacy-and-failure",
      "revoked-advice", "accessibility",
    ]));
    for (const { text, matches } of development.cases) {
      if (typeof text !== "string") continue;
      expect(text.length).toBeLessThan(200);
      expect(text).not.toMatch(/https?:\/\/|www\.|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{5,}\b/i);
      expect(matches.every(({ span }) => text.includes(span))).toBe(true);
    }
  });
});
