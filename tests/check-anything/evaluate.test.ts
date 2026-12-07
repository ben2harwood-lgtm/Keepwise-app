import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { score, type Case } from "../../scripts/check-anything/evaluate";

describe("Check anything: public development set against the fixed pass marks", () => {
  const { cases } = JSON.parse(readFileSync("evaluation/check-anything/dev-cases.json", "utf8")) as { cases: Case[] };
  it("passes every mark with no misses", () => {
    const { pass, failures } = score(cases, "2026-12-08");
    expect(failures.map((row) => `${row.id}: ${row.verdict}`)).toEqual([]);
    expect(pass).toEqual({ M1: true, M2: true, M3: true, M4: true });
  });
});
