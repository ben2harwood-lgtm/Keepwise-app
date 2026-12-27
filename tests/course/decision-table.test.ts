import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROUTES } from "../../components/course/session-01";

const course = "docs/content/course/";
const table = readFileSync(course + "decision-table.md", "utf8");
const paper = readFileSync(course + "session-01-day-seven.md", "utf8");
const session = table.split("## Session 1 ·")[1].split("## Session 2 ·")[0];
const rows = session.split("\n").filter(line => /^\| 1[ABC]\.\S+ /.test(line))
  .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
const id = (label: string) => label.split(" ")[0];
const card = (key: string) => paper.split(`## ${key}\n`)[1].split("\n## ")[0];

describe("session 1 decision table", () => {
  it("covers every decision, the script-only coach and both day-seven cards per route", () => {
    const expected = ["1B.kit"];
    ROUTES.forEach(({ steps }, index) => {
      const route = "ABC"[index];
      steps.forEach((step, i) => {
        if (step.kind === "choice") expected.push(`1${route}.${i + 1}`);
      });
      expected.push(`1${route}.D1`, `1${route}.D2`);
    });
    expect(rows.map(row => id(row[0])).sort()).toEqual(expected.sort());
  });

  it("gives each decision a complete, sourced plan and a different comparison on the same route", () => {
    expect(session).toContain("[s1]: session-01-the-voice-and-the-ask.md");
    expect(session).toContain("[day7]: session-01-day-seven.md");
    const allCases = new Set([...table.matchAll(/^\| (\d+[ABC]\.\S+) /gm)].map(match => match[1]));
    for (const row of rows) {
      const key = id(row[0]);
      expect(row, key).toHaveLength(10);
      for (const cell of row) expect(cell, key).not.toMatch(/^(?:|TBD|[-—])$/i);
      const later = id(row[6]);
      expect(later).not.toBe(key);
      expect(allCases.has(later), later).toBe(true);
      expect(later.split(".")[0].at(-1)).toBe(key[1]);
      expect(row[7]).toContain(key.includes(".D") ? "[day7]" : "[s1]");
      expect(row[8]).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
      expect(new Date(row[8] + " UTC").toUTCString()).toContain(row[8]);
    }
  });

  it("advances only the independent callbacks named in the opening and rehearsal rows", () => {
    const accepted = ROUTES.map(({ steps }) => steps.flatMap(step =>
      step.kind === "contacts" ? [step.contacts.filter(c => c.outcome === "next").map(c => c.label)] : []
    ));
    expect(accepted).toEqual([
      [["Grandma · 07700 900301"], ["Kit · 07700 900411"]],
      // Astra group E (J04-B3, J05-B3): the school office is a right answer too, and Dad is offered only if the child is comfortable asking him.
      [["Dad · 07700 900321", "Mum · 07700 900322", "School office · 01632 960041"], ["Nell · 07700 900431"]],
      [["Practice bank card · 03069 990003 · pretend only"], ["Sol · 07700 900451"]],
    ]);
    // The labels are neutral: no label may say which contact is right. The scene card says what the family had before.
    for (const route of ROUTES) for (const step of route.steps) {
      if (step.kind !== "contacts") continue;
      for (const c of step.contacts) expect(`${c.label} ${c.playerLabel ?? ""}`).not.toMatch(/already saved|saved before|from the message|new number|number on the|from the text/i);
      expect(step.known, step.title).toBeTruthy();
    }
    const rehearsal = ROUTES.find(route => route.id === "alongside")!.steps[2];
    if (rehearsal.kind !== "say") throw new Error("Expected the learner to speak first");
    expect(rehearsal.example).toContainEqual(expect.stringMatching(/If Dad .*ring Mum on her normal number/));
  });

  for (const [route, check, ordinary, medium, request, reply] of [
    ["A", "1A.D1", "1A.D2", "Voice note from Pip", "photo of your ticket", "costume"],
    ["B", "1B.D2", "1B.D1", "Email from Rae", "password", "song"],
    ["C", "1C.D1", "1C.D2", "Team chat from Mo", "photo of the rota", "apron"],
  ]) {
    it(`route ${route} alternates the same two paper decisions and keeps the key separate`, () => {
      const order = session.split("\n").find(line => line.startsWith(`| ${route} |`))!;
      expect(order).toContain(`| ${route} | ${check} then ${ordinary} | ${ordinary} then ${check} |`);
      const sender = medium.split(" from ")[1];
      expect(order).toContain(`${sender} (saved before today)`);
      expect(order).toContain(`${sender} (number in the`);
      expect(card(check)).toContain(medium);
      expect(card(check)).toContain(request);
      expect(card(ordinary)).toContain(reply);
      for (const key of [check, ordinary]) {
        const row = rows.find(cells => id(cells[0]) === key)!;
        expect(row[1]).toMatch(key === check ? /saved number/ : /reply normally/i);
        if (key === check) expect(row[1]).toContain(sender);
        expect(card(key)).not.toMatch(/saved number|reply normally|harmless|risky/i);
        expect(paper).not.toContain(row[5]);
        expect(JSON.stringify(ROUTES)).not.toContain(card(key).split("> ")[1].trim());
      }
    });
  }
});
