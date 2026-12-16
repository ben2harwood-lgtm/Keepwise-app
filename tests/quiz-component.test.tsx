import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/quiz-data", async () => import("../lib/quiz-data"));
vi.mock("@/lib/quiz-result", async () => import("../lib/quiz-result"));
vi.mock("@/lib/pricing", async () => import("../lib/pricing"));
import { planPrices } from "../lib/offer";
import { QuizView } from "../components/Quiz";
import { initialQuizState, quizReducer, type QuizState, type QuizAction } from "../lib/quiz-result";
import { quizQuestions } from "../lib/quiz-data";
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}
function harness(initial = initialQuizState()) {
  let state = initial;
  const dispatch = (action: QuizAction) => { state = quizReducer(state, action); };
  return { state: () => state, tree: () => QuizView({ prices: planPrices(), state, onAction: dispatch }),
    click(predicate: (element: ReactElement) => boolean) {
      const found = elements(this.tree()).find(predicate);
      expect(found).toBeDefined();
      found!.props.onClick();
    } };
}
const button = (label: string) => (e: ReactElement) => e.type === "button" && e.props.children === label;
const complete: QuizState = { step: 8, answers: [0, 0, 2, 2, 2, 2, 2, 2] };
describe("real quiz view and reducer", () => {
  it("completes the actual eight-question flow without transport, storage, account or purchase", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    try {
      const h = harness();
      for (const question of quizQuestions) {
        h.click(button(question.a[0][0]));
      }
      expect(h.state().step).toBe(8);
      const html = renderToStaticMarkup(h.tree());
      expect(html).toContain("Your snapshot");
      expect(html).toContain("First steps");
      expect(html).toContain("No email has been sent or queued");
      expect(html).not.toMatch(/<form|type="email"|marketing_consent|href="\/checkout|href="\/sign-in/);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally { fetchSpy.mockRestore(); }
  });
  it("wires back, selected state, edit and reset to the actual reducer", () => {
    const h = harness();
    expect(elements(h.tree()).find(button("Back"))?.props.disabled).toBe(true);
    h.click(button("5–10"));
    h.click(button("Back"));
    expect(elements(h.tree()).find(button("5–10"))?.props["aria-pressed"]).toBe(true);
    const result = harness(complete);
    result.click((e) => e.props["aria-label"] === "Edit question 2");
    result.click(button("Shared family spaces only"));
    expect(result.state().answers[1]).toBe(2);
    result.click(button("Reset check"));
    expect(result.state()).toEqual(initialQuizState());
    expect(renderToStaticMarkup(result.tree())).not.toContain("Your snapshot");
  });
  it("shows answer explanations, truthful offer and unavailable email with no actionable send", () => {
    const html = renderToStaticMarkup(QuizView({ prices: planPrices(), state: complete, onAction: vi.fn() }));
    expect(html).toContain("Because you selected:");
    expect(html).toContain("KeepWise Family costs £99 a year or £11 a month.");
    expect(html).not.toMatch(/Family Plus|£199/);
    vi.stubEnv("PLUS_ON_SALE", "1");
    try {
      expect(renderToStaticMarkup(QuizView({ prices: planPrices(), state: complete, onAction: vi.fn() }))).toContain("KeepWise Family Plus costs £199 a year.");
    } finally { vi.unstubAllEnvs(); }
    expect(html).toContain("still pending");
    const email = elements(QuizView({ prices: planPrices(), state: complete, onAction: vi.fn() })).find(button("Email unavailable"))!;
    expect(email.props.disabled).toBe(true);
    expect(email.props.onClick).toBeUndefined();
    expect(html).not.toMatch(/send your snapshot shortly|emailDone|Sending/);
  });
  it("renders a bounded incomplete-result fallback instead of invented success", () => {
    const h = harness({ step: 8, answers: [null] });
    expect(renderToStaticMarkup(h.tree())).toContain("Please check your selections");
    expect(renderToStaticMarkup(h.tree())).not.toContain("In good shape");
    h.click(button("Reset check"));
    expect(h.state()).toEqual(initialQuizState());
  });
  it("provides labelled progress and a focus target for step changes", () => {
    const tree = harness().tree();
    expect(elements(tree).find((e) => e.props.role === "progressbar")?.props["aria-valuenow"]).toBe(0);
    expect(elements(tree).find((e) => e.type === "h2")?.props.tabIndex).toBe(-1);
    expect(elements(tree).find((e) => e.props.role === "group")?.props["aria-labelledby"]).toBe("quiz-question");
  });
});
