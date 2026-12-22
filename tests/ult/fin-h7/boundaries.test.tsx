// Private synthetic regression evidence, 2026-12-03. No provider calls or learner data.
import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import {
  permissionOutcome, schoolRule, schoolTasks, schoolInstructions, schoolSupports,
  type PermissionState,
} from "../../../features/ai-at-home/guidance";
import AiAtHome from "../../../features/ai-at-home/ui";
import { journeys } from "../../../app/library/tools/family-worries/journeys";

describe("FIN-H7 school authority and inert practice boundaries", () => {
  it("never expands permission across all task, instruction and support combinations", () => {
    for (const task of Object.keys(schoolTasks) as (keyof typeof schoolTasks)[]) {
      for (const instruction of Object.keys(schoolInstructions) as (keyof typeof schoolInstructions)[]) {
        for (const support of Object.keys(schoolSupports) as (keyof typeof schoolSupports)[]) {
          const rule = schoolRule(task, instruction, support);
          if (instruction === "prohibited") {
            expect(rule).toContain("work without AI");
          } else if (instruction !== "bounded" || support === "unspecified") {
            expect(rule).toContain("pause AI use");
            expect(rule).toContain("this exact task");
          } else if (task === "coursework") {
            expect(rule).toContain("against the assessment rules");
            expect(rule).toContain("before using AI");
          } else {
            expect(rule).toContain(`covers only ${schoolSupports[support].toLowerCase()}`);
            expect(rule).toContain("limits and acknowledgement instructions");
          }
        }
      }
    }
  });

  it("never treats missing or unshown permission scope as connection authority", () => {
    const states: (PermissionState | undefined)[] = [undefined, "unknown", "requested", "not-shown"];
    for (const read of states) for (const change of states) for (const send of states) for (const spend of states) {
      const values = [read, change, send, spend];
      const result = permissionOutcome({ read, change, send, spend });
      if (values.some((value) => value === undefined || value === "unknown")) {
        expect(result).toContain("Pause and check the missing scope");
      } else if (values.includes("requested")) {
        expect(result).toContain("Decline unrelated access");
      } else {
        expect(result).toContain("any access already granted");
      }
    }
  });

  it("offers fixed choices and paper practice without collecting assignments or connecting services", () => {
    const html = renderToStaticMarkup(<AiAtHome />);
    expect(html).toContain("make your own version on paper");
    expect(html).toContain("Keep names, school records, images and other people’s work out of prompts");
    expect(html).not.toMatch(/<form\b|<textarea\b|<input[^>]+type="(?:file|text|email|url|hidden)"/);
    const forbidden = new Set([
      "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon",
      "localStorage", "sessionStorage", "indexedDB", "cookie", "serviceWorker",
    ]);
    for (const path of ["guidance.ts", "exercises.ts", "ui/choices.tsx", "ui/practice.tsx", "ui/index.tsx"]) {
      const text = readFileSync(new URL(`../../../features/ai-at-home/${path}`, import.meta.url), "utf8");
      const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const violations: string[] = [];
      function visit(node: ts.Node) {
        if (ts.isIdentifier(node) && forbidden.has(node.text)) violations.push(node.text);
        ts.forEachChild(node, visit);
      }
      visit(source);
      expect(violations, path).toEqual([]);
    }
  });

  it("keeps the two R4 homework outcomes distinct and supplies support without an assignment input", () => {
    const permission = journeys.find(({ id }) => id === 5)!;
    const learning = journeys.find(({ id }) => id === 6)!;
    expect(permission.task).toContain("Fictional task");
    expect(permission.task).toContain("generated submission");
    expect(permission.choices[1].action).toContain("may I use one AI hint or feedback");
    expect(permission.choices[1].action).toContain("permitted accessibility support");
    expect(learning.task).toContain("Try–hint–explain–verify");
    expect(learning.choices[0].action).toContain("Check one claim");
    expect(learning.choices[0].action).toContain("help used on paper");
    expect(learning.choices[1].action).toContain("teacher-approved book or person");
    expect(learning.review).toContain("does not establish understanding");
    expect(permission.capability).toBeUndefined(); // ai-at-home withdrawn in the focused release
    expect(learning.choices[0].href).toBe("/library/tools/ai-homework-agreement");
  });
});
