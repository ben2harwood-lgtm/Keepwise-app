import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { draft } from "../../content/programmes/consoles-and-gaming";
import { PHASES, PROGRAMMES, PROGRAMME_IDS } from "../../lib/programmes/catalogue";
import { readProgrammes } from "../../lib/programmes/state";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

it("keeps the gaming draft out of programme cards and saved runs", () => {
  expect(draft).toMatchObject({
    id: "consoles-and-gaming", status: "DRAFT", wording: "pending-ben",
    review: { educator: "pending", safeguarding: "pending" },
  });
  expect(PROGRAMME_IDS).not.toContain(draft.id);
  expect(PROGRAMMES).not.toHaveProperty(draft.id);
  const run = { p: draft.id, who: "p2", pick: "switch", on: "2026-12-16", done: {} };
  expect(readProgrammes({ version: 1, runs: [run] })).toBeNull();
});

it("follows the household phases and identifies evidence or gaps for every step", () => {
  expect([...new Set(draft.steps.map(s => s.phase))]).toEqual(Object.keys(PHASES));
  expect(new Set(draft.steps.map(s => s.id)).size).toBe(draft.steps.length);
  for (const step of draft.steps) {
    expect(step.steps.length).toBeGreaterThan(0);
    expect(step.minutes).toBeGreaterThan(0);
    expect(step.sources.length, step.id).toBeGreaterThan(0);
    for (const source of step.sources) {
      if (source.startsWith("source needed: ")) continue;
      expect(source).toMatch(/^content\/sources\/[\w-]+\/[\w-]+\.json$/);
      const record = JSON.parse(readFileSync(source, "utf8"));
      expect(source.endsWith(`/${record.id}.json`)).toBe(true);
      expect(record.version).toBe(1);
    }
  }
});

it("keeps the Epic examples pending and refers emergency and reporting copy to the existing page", () => {
  const entries = claims.filter(c => c.sources.includes("content/programmes/consoles-and-gaming.ts"));
  const examples = draft.steps.flatMap(s => s.steps).filter(line => line.startsWith("Epic "));
  expect(examples).toHaveLength(2);
  expect(entries.map(c => c.wording).sort()).toEqual(examples.sort());
  // Both wait for Ben with no approval recorded, or both are approved by a named approver on a real date.
  for (const claim of entries) expect(waitingUntouchedOrApproved(claim as never), claim.id).toBe(true);
  expect(new Set(entries.map(c => c.status)).size).toBe(1);
  expect(draft.references).toEqual({ emergency: "/emergency", reporting: "/emergency#who-to-contact" });
  expect(readFileSync("app/emergency/page.tsx", "utf8")).toContain('id="who-to-contact"');
  expect(JSON.stringify(draft.steps)).not.toMatch(/https?:|\b(999|101|CEOP)\b/i);
});
