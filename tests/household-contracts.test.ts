import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  AGE_BAND_SLUGS, DIAGNOSTIC_SCHEMA_VERSION, InvalidDiagnosticError,
  SAVED_PLAN_SCHEMA_VERSION, parseStructuredDiagnostic,
} from "../lib/household/contracts";
import { AGE_BAND_OPTIONS, questionnaireQuestions } from "../lib/questionnaire-data";

describe("structured diagnostic persistence boundary", () => {
  it("canonicalises coarse bands and choices without mutating caller values", () => {
    const input = { social_platforms: ["YouTube", "Snapchat", "YouTube"], age_band: ["15-16", "5–10"] };
    const copy = JSON.stringify(input);
    const result = parseStructuredDiagnostic(input);
    expect(result).toEqual({
      contract_version: 1,
      age_bands: ["5-10", "15-16"],
      answers_jsonb: { age_band: ["5–10", "15–16"], social_platforms: ["Snapchat", "YouTube"] },
      child_age_band: null,
      free_text: null,
    });
    expect(JSON.stringify(input)).toBe(copy);
  });

  it("keeps existing single-band answers compatible and allows a partial structured draft", () => {
    expect(parseStructuredDiagnostic({ age_band: "13–14" }).age_bands).toEqual(["13-14"]);
    expect(parseStructuredDiagnostic({ age_band: ["11–12", "11-12"] }).answers_jsonb.age_band).toEqual(["11–12"]);
  });

  it("reuses every current structured enum instead of creating a second questionnaire", () => {
    const answers: Record<string, string | string[]> = { age_band: "13–14" };
    for (const q of questionnaireQuestions) {
      if (q.key === "age_band" || q.type === "text" || q.pii) continue;
      answers[q.key] = q.type === "multi" ? [q.options![0]] : q.options![0];
    }
    expect(parseStructuredDiagnostic(answers).answers_jsonb).toEqual({ ...answers, age_band: ["13–14"] });
    expect(AGE_BAND_SLUGS).toEqual(AGE_BAND_OPTIONS.map((o) => o.band));
  });

  it.each([
    null, [], "13–14", {}, { age_band: [] }, { age_band: "12" },
    { age_band: ["13–14"], priority_note: "an incident narrative" },
    { age_band: ["13–14"], free_text: "a narrative" },
    { age_band: ["13–14"], child_name: "synthetic child" },
    { age_band: ["13–14"], school_id: "school" },
    { age_band: ["13–14"], social_platforms: ["a new app"] },
    { age_band: ["13–14"], social_platforms: "Snapchat" },
    { age_band: ["13–14"], accounts_private: ["No"] },
    { age_band: ["13–14"], household_children: "4" },
    { age_band: ["13–14"], devices_used: [{ name: "Own smartphone" }] },
    { age_band: ["13–14"], user_id: "another-adult" },
    { age_band: ["13–14"], household_id: "another-household" },
    JSON.parse('{"age_band":["13–14"],"__proto__":{"polluted":true}}'),
  ])("rejects unsupported fields, types and identities: case %#", (input) => {
    expect(() => parseStructuredDiagnostic(input)).toThrow(InvalidDiagnosticError);
  });

  it("does not echo rejected content into errors", () => {
    expect(() => parseStructuredDiagnostic({ age_band: "13–14", private_detail: "sensitive" }))
      .toThrow("Use the supported structured questionnaire choices.");
  });

  it("produces the same receipt ordering for reordered inputs", () => {
    const a = parseStructuredDiagnostic({ age_band: ["13–14", "5–10"], social_platforms: ["YouTube", "Snapchat"] });
    const b = parseStructuredDiagnostic({ social_platforms: ["Snapchat", "YouTube"], age_band: ["5–10", "13–14"] });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe("additive database contract shape (not a database execution test)", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/kw002_core_contracts.sql"), "utf8");
  it("uses the same version markers and coarse bands", () => {
    expect(DIAGNOSTIC_SCHEMA_VERSION).toBe(1);
    expect(SAVED_PLAN_SCHEMA_VERSION).toBe(1);
    expect(sql).toContain(`contract_version = ${DIAGNOSTIC_SCHEMA_VERSION}`);
    for (const band of AGE_BAND_SLUGS) expect(sql).toContain(`'${band}'`);
  });
  it("keeps legacy rows, couples owner references and denies direct household access", () => {
    expect(sql.match(/contract_version is null or coalesce/g)?.length).toBe(2);
    expect(sql.match(/foreign key \(household_id, user_id\)/g)?.length).toBe(2);
    expect(sql).toContain("foreign key (questionnaire_id, household_id, user_id)");
    expect(sql).toContain("deferrable initially deferred");
    expect(sql).toContain("alter table households enable row level security");
    expect(sql).not.toMatch(/create\s+policy|disable\s+row\s+level\s+security/i);
    expect(sql).not.toMatch(/drop\s+(?:table|column)|delete\s+from|update\s+(?:users|plans|questionnaires)/i);
  });
  it("reserves one save request and one version per household without a second billing ledger", () => {
    expect(sql).toContain("on plans (household_id, idempotency_key)");
    expect(sql).toContain("on plans (household_id, plan_version)");
    expect(sql).not.toMatch(/create table (?:entitlements|purchases|subscriptions)/i);
  });
});
