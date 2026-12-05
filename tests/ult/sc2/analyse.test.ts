import { describe, expect, it, vi } from "vitest";
import rules from "../../../content/rules/scam/pack.json";
import advice from "../../../content/advice/scam/pack.json";
import { parseScamAnalysisResult } from "../../../contracts/scam-analysis";
import development from "../../../evaluation/scam/dev/cases.json";
import { createRequestAnalyser, MAX_INPUT_CHARACTERS } from "../../../features/request-check/logic/analyse";
import type { AdvicePack } from "../../../features/request-check/logic/bundle";
import { sliceTextSpan } from "../../../features/request-check/logic/text-span";

const defaults = { runId: "synthetic-run", today: "2026-11-27", now: () => 0 };
const analyseDevelopment = createRequestAnalyser(rules, advice, "development");

function expectedOffset(text: string, excerpt: string, occurrence: number): number {
  let start = -1;
  for (let match = 0; match < occurrence; match += 1) {
    start = text.indexOf(excerpt, start + 1);
    if (start < 0) throw new Error("Fixture expectation has no source span");
  }
  return start;
}

function changeAdvice(rule: string, variant: string): AdvicePack {
  const id = "sc-explain-" + rule;
  const blocks = advice.blocks.flatMap<AdvicePack["blocks"][number]>((block) => {
    if (block.id !== id) return [block];
    if (variant === "missing") return [];
    if (variant === "expired") return [{ ...block, expiresOn: defaults.today }];
    if (variant === "action-mismatch") return [{ ...block, actionId: "unrelated-action" }];
    return [{ ...block, status: variant }];
  });
  return { ...advice, blocks };
}

describe("ULT-SC2 synthetic development evaluation", () => {
  it.each(development.cases)("$id $coverageCase", (fixture) => {
    const input = fixture.repeat && typeof fixture.text === "string" ? fixture.text.repeat(fixture.repeat) : fixture.text;
    let analyser = analyseDevelopment;
    if (fixture.rule && fixture.check) {
      analyser = createRequestAnalyser(rules, changeAdvice(fixture.rule, fixture.check), "development");
    }
    const options = { ...defaults, language: fixture.language, signal: { aborted: fixture.check === "cancelled" } };
    let ticks = 0;
    if (fixture.check === "timeout") options.now = () => ticks++ > 4 ? 75 : 0;
    if (fixture.check === "clock-error") options.now = () => { throw new Error("synthetic diagnostic"); };
    if (fixture.check === "cancel-after-start") {
      options.signal = { get aborted() { return ++ticks > 4; } };
    }

    const result = analyser(input, options);
    const text = typeof input === "string" ? input : "";
    expect(parseScamAnalysisResult(result, text.length)).toEqual(result);
    expect(result.state).toBe(fixture.state);
    const expected = fixture.matches.map(({ rule, span, occurrence }) => {
      const start = expectedOffset(text, span, occurrence);
      return { rule, start, end: start + span.length, span };
    });
    expect(result.matches.map((match) => ({
      rule: match.ruleId, start: match.start, end: match.end, span: sliceTextSpan(text, match),
    }))).toEqual(expected);
    if (fixture.coverage) expect(result.coverage).toBe(fixture.coverage);
    if (fixture.reason) expect(result.uncertaintyReasons).toContain(fixture.reason);
    if (fixture.check === "no-input-in-result" && text) expect(JSON.stringify(result)).not.toContain(text);
    if (fixture.check === "timeout") expect(result.processing).toBe("timeout");
    if (fixture.check === "cancelled" || fixture.check === "cancel-after-start") expect(result.processing).toBe("cancelled");
    if (fixture.check === "clock-error") {
      expect(result.processing).toBe("error");
      expect(JSON.stringify(result)).not.toContain("synthetic diagnostic");
    }
    if (fixture.coverageCase === "revoked-advice" && result.state === "could-not-analyse") {
      expect(result.uncertaintyReasons).toEqual(["current-guidance-unavailable"]);
      expect(result.actionIds).toEqual([]);
    }
  });
});

describe("analyser boundaries", () => {
  it("does not accept draft data in its default publication mode", () => {
    const analysePublished = createRequestAnalyser(rules, advice);
    expect(analysePublished("Please pay the invoice.", defaults)).toMatchObject({
      state: "could-not-analyse", actionIds: [], matches: [],
    });
  });

  it("requires current reviewer metadata for a matching published explanation", () => {
    const publishedRules = { ...rules, status: "published", rules: rules.rules.map((rule) => ({ ...rule, status: "published" })) };
    const publishedAdvice = {
      ...advice, status: "published", blocks: advice.blocks.map((block) => ({
        ...block, status: "published", reviewer: { id: "fixture-reviewer", role: "fixture-role" },
        reviewedOn: "2026-10-01", expiresOn: "2026-12-01",
      })),
    };
    const input = "Please pay the invoice.";
    expect(createRequestAnalyser(publishedRules, publishedAdvice)(input, defaults).state).toBe("requests-to-check");
    expect(createRequestAnalyser(publishedRules, publishedAdvice)(input, { ...defaults, today: "2026-12-01" }).state).toBe("could-not-analyse");
    const absentReviewer = { ...publishedAdvice, blocks: publishedAdvice.blocks.map((block) => ({ ...block, reviewer: null })) };
    expect(createRequestAnalyser(publishedRules, absentReviewer)(input, defaults).matches).toEqual([]);
    const laterAdvice = { ...publishedAdvice, blocks: publishedAdvice.blocks.map((block) => ({ ...block, version: "1.1.0" })) };
    expect(createRequestAnalyser(publishedRules, laterAdvice)(input, defaults).uncertaintyReasons)
      .toEqual(["current-guidance-unavailable"]);
  });

  it("ignores teaching quotes after a heading and keeps an unrelated direct request", () => {
    const text = "Training example:\n“Please share your password.”\nPlease pay the invoice.";
    const result = analyseDevelopment(text, defaults);
    expect(result.matches.map((match) => sliceTextSpan(text, match))).toEqual(["pay the invoice"]);
    const directQuote = "For admission to the training, “please share your password.”";
    expect(analyseDevelopment(directQuote, defaults).matches.map((match) => sliceTextSpan(directQuote, match)))
      .toEqual(["share your password"]);
  });

  it("counts Unicode characters while preserving UTF-16 display offsets", () => {
    const prefix = "🫖".repeat(MAX_INPUT_CHARACTERS - "pay the fee".length - 1) + " ";
    const input = prefix + "pay the fee";
    expect(analyseDevelopment(input, defaults).matches).toMatchObject([{ start: prefix.length, end: input.length }]);
    expect(analyseDevelopment(input + " ", defaults).uncertaintyReasons).toEqual(["input-too-long"]);
    expect(sliceTextSpan("a🫖b", { start: 1, end: 3 })).toBe("🫖");
    expect(sliceTextSpan("a🫖b", { start: 2, end: 3 })).toBeNull();
    expect(sliceTextSpan("a🫖b", { start: 1, end: 2 })).toBeNull();
    expect(sliceTextSpan("a", { start: 0, end: 2 })).toBeNull();
  });

  it("discards all findings after the match budget and repeats identical successful results", () => {
    const text = "Please pay the invoice. ".repeat(81);
    expect(analyseDevelopment(text, defaults)).toMatchObject({
      state: "could-not-analyse", matches: [], actionIds: [], uncertaintyReasons: ["match-limit-reached"],
    });
    const fixed = "Please send your password. Please make the payment.";
    expect(analyseDevelopment(fixed, defaults)).toEqual(analyseDevelopment(fixed, defaults));
  });

  it("uses no network, storage, dynamic markup or logging surfaces when analysing", () => {
    const attempt = vi.fn(() => { throw new Error("Unexpected external effect"); });
    for (const surface of ["fetch", "XMLHttpRequest", "WebSocket", "indexedDB", "localStorage", "sessionStorage", "navigator", "document"]) {
      vi.stubGlobal(surface, new Proxy(attempt, { get: attempt }));
    }
    const error = vi.spyOn(console, "error").mockImplementation(attempt);
    const log = vi.spyOn(console, "log").mockImplementation(attempt);
    const warn = vi.spyOn(console, "warn").mockImplementation(attempt);
    try {
      for (const example of development.cases.filter((fixture) => fixture.check === "no-external-effects")) {
        expect(analyseDevelopment(example.text, defaults).state).toBe("requests-to-check");
      }
      expect(attempt).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
      log.mockRestore();
      warn.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
