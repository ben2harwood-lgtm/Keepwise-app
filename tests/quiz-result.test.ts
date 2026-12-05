import { describe, expect, it } from "vitest";
import { initialQuizState, quizReducer, quizSnapshot } from "../lib/quiz-result";

const settled = [0, 2, 0, 0, 0, 0, 0, 0];
const attention = [4, 0, 2, 2, 2, 2, 2, 2];
describe("local readiness snapshot", () => {
  it("distinguishes synthetic households, explains priorities and reproduces the same version", () => {
    const a = quizSnapshot(settled)!;
    const b = quizSnapshot(attention)!;
    expect(a.score).toBe(1);
    expect(a.result.band).toBe("good");
    expect(a.actions).toEqual([]);
    expect(b.score).toBe(15);
    expect(b.result.band).toBe("focus");
    expect(b.actions.map((item) => item.question)).toEqual([1, 2, 3]);
    expect(b.actions[0].label).toContain("overnight");
    expect(b.actions[0].action).toContain("outside the bedroom");
    expect(quizSnapshot([...attention])).toEqual(b);
    expect(b.version).toBe(a.version);
  });
  it("same-band households receive different actions from their actual choices", () => {
    const privacy = quizSnapshot([0, 2, 2, 0, 0, 0, 0, 0])!;
    const companion = quizSnapshot([0, 2, 0, 0, 0, 0, 2, 0])!;
    expect(privacy.result.band).toBe(companion.result.band);
    expect(privacy.actions[0].action).toContain("permissions");
    expect(companion.actions[0].action).toContain("real support");
  });
  it.each([null, {}, [], [0], [...settled, 0], [99, ...settled.slice(1)],
    ["0", ...settled.slice(1)], [null, ...settled.slice(1)], [0.5, ...settled.slice(1)]])(
    "has no invented result for unsupported/missing selections %j", (value) => {
      expect(quizSnapshot(value)).toBeNull();
    });
  it("replaces earlier answers without adding their weight again; back/reset are local", () => {
    let state = initialQuizState();
    for (const [question, index] of attention.entries()) state = quizReducer(state, { type: "choose", question, index });
    expect(state.step).toBe(8);
    state = quizReducer(state, { type: "edit", question: 1 });
    state = quizReducer(state, { type: "choose", question: 1, index: 2 });
    expect(quizSnapshot(state.answers)?.score).toBe(13);
    expect(quizReducer(state, { type: "back" }).step).toBe(1);
    expect(quizReducer(state, { type: "reset" })).toEqual(initialQuizState());
    expect(quizReducer(state, { type: "reset" }).answers).not.toBe(state.answers);
  });
  it("ignores stale double clicks and invalid actions", () => {
    const state = initialQuizState();
    const next = quizReducer(state, { type: "choose", question: 0, index: 2 });
    expect(quizReducer(next, { type: "choose", question: 0, index: 2 })).toBe(next);
    expect(quizReducer(state, { type: "choose", question: 0, index: -1 })).toBe(state);
    expect(quizReducer(state, { type: "edit", question: 8 })).toBe(state);
  });
});
