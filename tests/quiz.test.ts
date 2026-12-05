import { describe, it, expect } from "vitest";
import { quizQuestions, scoreToResult } from "../lib/quiz-data";

/**
 * Quiz fidelity (spec §7.2). 8 questions, additive scoring, three calm bands at
 * the exact thresholds from `10`: good ≤4, opportunities 5–9, focus ≥10.
 */

describe("quiz structure", () => {
  it("has exactly 8 questions", () => {
    expect(quizQuestions.length).toBe(8);
  });
  it("every option carries a numeric weight", () => {
    for (const q of quizQuestions) {
      for (const [, points] of q.a) {
        expect(typeof points).toBe("number");
      }
    }
  });
});

describe("score → band thresholds", () => {
  it("good for score ≤ 4", () => {
    expect(scoreToResult(0).band).toBe("good");
    expect(scoreToResult(4).band).toBe("good");
  });
  it("opportunities for 5–9", () => {
    expect(scoreToResult(5).band).toBe("opportunities");
    expect(scoreToResult(9).band).toBe("opportunities");
  });
  it("focus for ≥ 10", () => {
    expect(scoreToResult(10).band).toBe("focus");
    expect(scoreToResult(99).band).toBe("focus");
  });
});
