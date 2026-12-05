import { describe, expect, it, vi } from "vitest";
import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import {
  ScenarioTrainer,
  ScenarioTrainerView,
  initialScenarioTrainerState,
  transitionScenarioTrainer,
  type ScenarioTrainerAction,
  type ScenarioTrainerState,
  type TrainerScenario,
} from "../components/ScenarioTrainer";
import {
  ScenarioPreview,
  scenarioPreviewData as scenarios,
  scenarioPreviewFooter,
  scenarioPreviewReviewStatus,
} from "./fixtures/scenario-preview";

const noop = () => {};
const step = (state: ScenarioTrainerState, action: ScenarioTrainerAction, data: readonly TrainerScenario[] = scenarios) =>
  transitionScenarioTrainer(data, state, action);
const start = (scenario: TrainerScenario) => step(initialScenarioTrainerState, { type: "start", scenarioId: scenario.id });
const escaped = (text: string) => renderToStaticMarkup(<span>{text}</span>).slice(6, -7);
function view(state: ScenarioTrainerState, data: readonly TrainerScenario[] = scenarios, onAction = noop, onPrint = noop) {
  return ScenarioTrainerView({ scenarios: data, state, onAction, onPrint, headingId: "scenario-test", footer: scenarioPreviewFooter });
}
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}
function button(tree: ReactNode, label: string) {
  const match = elements(tree).find((element) => element.type === "button" && element.props.children === label);
  expect(match, `button ${label}`).toBeDefined();
  return match!;
}

describe("authored scenario choices use bounded transitions", () => {
  it("reuses the eight existing review-held scenarios without altering their status or age bands", () => {
    expect(scenarios).toHaveLength(8);
    expect(scenarios.reduce((count, scenario) => count + scenario.choices.length, 0)).toBe(32);
    expect(scenarioPreviewReviewStatus).toBe("draft_needs_safeguarding_review");
    expect(scenarios.every((scenario) => scenario.reviewStatus.startsWith("needs_"))).toBe(true);
    expect(scenarios.find((scenario) => scenario.id === "SCN-SMI-002")?.reviewStatus).toBe("needs_legal_and_safeguarding_review");
    expect(scenarios.find((scenario) => scenario.id === "SCN-PRI-001")?.ageBands).toEqual(["9-11", "12-14", "15-17"]);
  });

  it.each(scenarios)("renders each authored branch of $id with its exact feedback and next step", (scenario) => {
    for (const choice of scenario.choices) {
      const state = step(start(scenario), { type: "choose", choiceId: choice.id });
      expect(state.stage).toBe(choice.routeOut ? "route-out" : "feedback");
      const screen = elements(view(state)).find((element) => element.props.className === "scenario-trainer__screen no-print")!;
      const markup = renderToStaticMarkup(screen);
      expect(markup).toContain(escaped(choice.feedback));
      for (const other of scenario.choices.filter((item) => item.id !== choice.id)) {
        expect(markup).not.toContain(escaped(other.feedback));
      }
      expect(markup).toContain(escaped(scenario.habit));
      expect(markup).toContain(escaped(scenario.routeOut));
      expect(markup).toContain('href="/emergency"');
      expect(markup.includes("Try another choice")).toBe(!choice.routeOut);
      expect(markup).not.toMatch(/<input\b|<textarea\b|<form\b|type="file"/);
    }
  });

  it("route-out remains terminal until explicit reset, including delayed choice/start/retry events", () => {
    for (const scenario of scenarios) {
      const choice = scenario.choices.find((item) => item.routeOut)!;
      const state = step(start(scenario), { type: "choose", choiceId: choice.id });
      for (const action of [
        { type: "retry" },
        { type: "choose", choiceId: scenario.choices[0].id },
        { type: "start", scenarioId: scenarios[0].id },
      ] as ScenarioTrainerAction[]) expect(step(state, action)).toEqual(state);
      expect(step(state, { type: "reset" })).toEqual({ stage: "intro" });
    }
  });

  it("stop clears active IDs/wording from every stage and can only be reopened by reset", () => {
    const scenario = scenarios[0];
    for (const state of [
      initialScenarioTrainerState,
      start(scenario),
      step(start(scenario), { type: "choose", choiceId: scenario.choices[0].id }),
      step(start(scenario), { type: "choose", choiceId: scenario.choices[3].id }),
    ]) {
      const stopped = step(state, { type: "stop" });
      expect(stopped).toEqual({ stage: "stopped" });
      expect(step(stopped, { type: "start", scenarioId: scenario.id })).toEqual(stopped);
      const markup = renderToStaticMarkup(view(stopped));
      expect(markup).not.toContain(escaped(scenario.setup));
      expect(markup).toContain('href="/emergency"');
      expect(step(stopped, { type: "reset" })).toEqual({ stage: "intro" });
    }
  });

  it("normal feedback can retry without retaining a choice or assigning a result", () => {
    const state = start(scenarios[0]);
    const feedback = step(state, { type: "choose", choiceId: scenarios[0].choices[0].id });
    expect(step(feedback, { type: "retry" })).toEqual(state);
    expect(Object.keys(feedback).sort()).toEqual(["choiceId", "contentKey", "scenarioId", "stage"]);
  });

  it("ignores nonexistent choices and choices from a different scenario", () => {
    const state = start(scenarios[0]);
    expect(step(state, { type: "choose", choiceId: "missing" })).toEqual(state);
    expect(step(state, { type: "choose", choiceId: scenarios[1].choices[0].id })).toEqual(state);
    expect(step(initialScenarioTrainerState, { type: "choose", choiceId: scenarios[0].choices[0].id })).toEqual(initialScenarioTrainerState);
  });

  it("does not display stale feedback when the supplied scenario is removed or its wording changes", () => {
    const scenario = scenarios[0];
    const feedback = step(start(scenario), { type: "choose", choiceId: scenario.choices[0].id });
    const changed = [{ ...scenario, prompt: "A replacement prompt" }, ...scenarios.slice(1)];
    for (const data of [changed, scenarios.slice(1)]) {
      expect(step(feedback, { type: "retry" }, data)).toEqual({ stage: "intro" });
      const markup = renderToStaticMarkup(view(feedback, data));
      expect(markup).toContain("The exercise has changed");
      expect(markup).not.toContain(escaped(scenario.choices[0].feedback));
    }
    expect(step(feedback, { type: "retry" }, structuredClone(scenarios))).toEqual(start(scenario));
    const routeOut = step(start(scenario), { type: "choose", choiceId: scenario.choices[3].id });
    expect(step(routeOut, { type: "start", scenarioId: scenario.id }, changed)).toEqual({ stage: "stopped" });
    expect(renderToStaticMarkup(view(routeOut, changed))).not.toContain(escaped(scenario.choices[3].feedback));
  });

  it("has an empty state and refuses ambiguous IDs or exercises without choices", () => {
    expect(renderToStaticMarkup(view(initialScenarioTrainerState, []))).toContain("No exercises are available");
    for (const data of [[scenarios[0], scenarios[0]], [{ ...scenarios[0], choices: [] }]]) {
      expect(step(initialScenarioTrainerState, { type: "start", scenarioId: scenarios[0].id }, data)).toEqual({ stage: "intro" });
    }
    const duplicateChoices = { ...scenarios[0], choices: [scenarios[0].choices[0], scenarios[0].choices[0]] };
    expect(step(initialScenarioTrainerState, { type: "start", scenarioId: duplicateChoices.id }, [duplicateChoices])).toEqual({ stage: "intro" });
  });
});

describe("generic UI and offline exercise rendering", () => {
  it("wires native choice, stop, retry, reset and print controls to their bounded actions", () => {
    const onAction = vi.fn();
    const onPrint = vi.fn();
    const scenario = scenarios[0];
    button(view(initialScenarioTrainerState, scenarios, onAction), scenario.title).props.onClick();
    expect(onAction).toHaveBeenLastCalledWith({ type: "start", scenarioId: scenario.id });
    button(view(start(scenario), scenarios, onAction), scenario.choices[0].text).props.onClick();
    expect(onAction).toHaveBeenLastCalledWith({ type: "choose", choiceId: scenario.choices[0].id });
    const feedback = step(start(scenario), { type: "choose", choiceId: scenario.choices[0].id });
    const tree = view(feedback, scenarios, onAction, onPrint);
    button(tree, "Try another choice").props.onClick();
    expect(onAction).toHaveBeenLastCalledWith({ type: "retry" });
    button(tree, "Stop exercise").props.onClick();
    expect(onAction).toHaveBeenLastCalledWith({ type: "stop" });
    button(tree, "Choose another exercise").props.onClick();
    expect(onAction).toHaveBeenLastCalledWith({ type: "reset" });
    button(tree, "Print exercise and feedback").props.onClick();
    expect(onPrint).toHaveBeenCalledOnce();
  });

  it("provides authored choices, feedback, habit and route text in the print-only exercise", () => {
    for (const scenario of scenarios) {
      const print = elements(view(start(scenario))).find((element) => element.props.className === "scenario-trainer__print")!;
      const markup = renderToStaticMarkup(print);
      expect(markup).toContain(escaped(scenario.setup));
      expect(markup).toContain(escaped(scenario.prompt));
      for (const choice of scenario.choices) {
        expect(markup).toContain(escaped(choice.text));
        expect(markup).toContain(escaped(choice.feedback));
      }
      expect(markup).toContain(escaped(scenario.habit));
      expect(markup).toContain(escaped(scenario.routeOut));
      expect(markup).not.toContain("<button");
    }
  });

  it("renders the hook-driven entry point and visibly labels the isolated fixture as review-held", () => {
    expect(renderToStaticMarkup(<ScenarioTrainer scenarios={scenarios} />)).toContain("Choose an exercise");
    const markup = renderToStaticMarkup(<ScenarioPreview />);
    expect(markup).toContain("Draft content awaiting safeguarding review");
    expect(markup).toContain("legal review");
    expect(markup).toContain("not cleared for customer delivery");
    expect(markup).toContain(scenarioPreviewReviewStatus);
    expect(markup).toContain(escaped(scenarioPreviewFooter));
  });

  it("escapes supplied text instead of treating authored fields as markup", () => {
    const unsafe = { ...scenarios[0], setup: '<img src=x onerror="alert(1)">', choices: [{ ...scenarios[0].choices[0], feedback: "<script>alert(1)</script>" }] };
    const state = step(initialScenarioTrainerState, { type: "start", scenarioId: unsafe.id }, [unsafe]);
    const markup = renderToStaticMarkup(view(state, [unsafe]));
    expect(markup).toContain("&lt;img");
    expect(markup).toContain("&lt;script&gt;");
    expect(markup).not.toMatch(/<img\b|<script\b/);
  });
});

describe("held content stays outside the runtime import graph", () => {
  function runtimeFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const file = join(dir, entry);
      return statSync(file).isDirectory() ? runtimeFiles(file) : /\.(?:tsx?|mjs|jsx?)$/.test(entry) ? [file] : [];
    });
  }
  it("no runtime import/export/require reaches held modules or the test preview", () => {
    const offenders: string[] = [];
    for (const path of ["app", "components", "lib"].flatMap(runtimeFiles)) {
      const ast = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
      const check = (node: ts.Node): void => {
        let specifier: ts.Expression | undefined;
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
        if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specifier = node.argument.literal;
        if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === "require"))) specifier = node.arguments[0];
        if (specifier && ts.isStringLiteralLike(specifier) && /(?:ai-safety-(?:scenarios|self-check|routing-card|update-stream)|tests\/fixtures|scenario-preview)/.test(specifier.text)) offenders.push(path);
        ts.forEachChild(node, check);
      };
      check(ast);
    }
    expect(offenders).toEqual([]);
    expect(existsSync("app/library/scenario-trainer/page.tsx")).toBe(false);
  });
  it("the generic component has no open input, network, persistence, inference or scoring hooks", () => {
    const source = readFileSync("components/ScenarioTrainer.tsx", "utf8");
    expect(source).not.toMatch(/<input\b|<textarea\b|contentEditable|dangerouslySetInnerHTML/);
    expect(source).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|\blocalStorage\b|\bsessionStorage\b|indexedDB|document\.cookie/);
    expect(source).not.toMatch(/\b(?:score|points|riskBand|diagnosis|profile|uploadUrl|freeText)\s*:/);
  });
});
