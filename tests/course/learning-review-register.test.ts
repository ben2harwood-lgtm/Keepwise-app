import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSE_SESSIONS } from "../../lib/course/sessions";

const register = readFileSync("docs/content/course/learning-review-register.md", "utf8");
const decisions = readFileSync("docs/content/course/decision-table.md", "utf8");

function table(heading: string) {
  const section = register.split(heading)[1]?.split("\n## ")[0] ?? "";
  const [header, , ...rows] = section.split("\n").filter((line) => line.startsWith("|"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
  return { header, rows };
}

describe("Learning Review register", () => {
  const { header, rows: recommendations } = table("# Learning Review register");

  it("records an owner and a valid disposition for all 32 recommendations", () => {
    const ownerColumn = header.indexOf("Owner");
    const dispositionColumn = header.indexOf("Disposition");
    const dispositions = ["Adopted", "Combined", "Deferred", "Declined"];
    expect(recommendations).toHaveLength(32);
    for (const row of recommendations) {
      expect(row[ownerColumn], `Owner for #${row[0]}`).toBeTruthy();
      expect(dispositions, `Disposition for #${row[0]}`).toContain(row[dispositionColumn]);
    }
  });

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
    const { rows: adaptations } = table("## Deferred adaptations");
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
    const { rows: balance } = table("## Genuine-case balance");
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
