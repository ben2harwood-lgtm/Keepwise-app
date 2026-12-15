import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSE_SESSIONS } from "../../lib/course/sessions";

const register = readFileSync("docs/content/course/learning-review-register.md", "utf8");
const decisions = readFileSync("docs/content/course/decision-table.md", "utf8");

function rows(heading: string) {
  const section = register.split(heading)[1]?.split("\n## ")[0] ?? "";
  return section.split("\n").filter((line) => line.startsWith("|")).slice(2)
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

describe("Learning Review register", () => {
  const recommendations = rows("# Learning Review register");

  it("records one dated decision and reason per recommendation", () => {
    expect(recommendations.map(([id]) => id)).toEqual(Array.from({ length: 32 }, (_, i) => String(i + 1)));
    for (const [id, example, recommendation, owner, disposition, reason, date] of recommendations) {
      expect(example, id).toBeTruthy();
      expect(recommendation, id).toBeTruthy();
      expect(owner, id).toBe("Team 8");
      expect(["Adopted", "Combined", "Deferred"], id).toContain(disposition);
      expect(reason, id).toMatch(/\w+\s+\w+/);
      expect(date, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("ties each deferred session adaptation to a recommendation and a draft case", () => {
    const adaptations = rows("## Deferred adaptations");
    expect(adaptations.map(([session]) => Number(session))).toEqual(COURSE_SESSIONS.slice(1).map((s) => s.number));
    for (const [session, ids, caseId, adaptation, reason] of adaptations) {
      for (const id of ids.split(", ")) expect(recommendations.map(([n]) => n)).toContain(id);
      expect(caseId, session).toMatch(new RegExp(`^${session}[ABC]\\.`));
      expect(decisions).toContain(`| ${caseId} `);
      expect(adaptation, session).toBeTruthy();
      expect(reason, session).toBeTruthy();
    }
  });

  it("reviews genuine practice cases on every route separately from the assessment", () => {
    const balance = rows("## Genuine-case balance");
    expect(balance.map(([route]) => route)).toEqual(["A", "B", "C"]);
    for (const [route, cases, finding] of balance) {
      for (const caseId of cases.split(", ")) {
        expect(caseId).toMatch(new RegExp(`^10${route}\\.`));
        expect(decisions).toContain(`| ${caseId} `);
      }
      expect(finding, route).toBeTruthy();
    }
    expect(register).toContain("(assessment.md)");
  });
});
