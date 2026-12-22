import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { score, verdictMix, type Case } from "../../scripts/check-anything/evaluate";

describe("Check anything: --mix", () => {
  it("does not report next-step coverage from verdicts alone", () => {
    const mix = verdictMix([
      { id: "call", format: "call", expected: "scam", verdict: "check-first" },
      { id: "text", format: "message", expected: "scam", verdict: "second-look" },
    ]);
    expect(mix).not.toMatch(/next step|\d+\/\d+/i);
  });

  it("counts answers by expected class, including callbacks and unreadable text but excluding unscored screenshots", () => {
    const { rows } = score([
      { id: "a", format: "call", answers: { ask: "yes" }, expected: "scam" },
      { id: "b", format: "call", answers: { pressure: "yes" }, expected: "scam" },
      { id: "c", format: "message", text: "", expected: "check-first" },
      { id: "d", format: "message", text: "See you at 6 for tea", expected: "looks-ok" },
      { id: "e", format: "screenshot", expected: "scam" },
    ], "2026-12-08");
    expect(verdictMix(rows).split("\n").map((line) => line.trim().replace(/\s+/g, " "))).toEqual([
      "expected check-first second-look nothing-matched could-not-check",
      "scam 1 1 0 0",
      "check-first 0 0 0 1",
      "looks-ok 0 0 1 0",
    ]);
  });
});

describe("Check anything: public development set against the fixed pass marks", () => {
  const { cases } = JSON.parse(readFileSync("evaluation/check-anything/dev-cases.json", "utf8")) as { cases: Case[] };
  it("passes every mark with no misses", () => {
    const { pass, failures } = score(cases, "2026-12-08");
    expect(failures.map((row) => `${row.id}: ${row.verdict}`)).toEqual([]);
    expect(pass).toEqual({ M1: true, M2: true, M3: true, M4: true });
  });
});

describe("Check anything: the scorer refuses incomplete runs (Astra review 11 Dec)", () => {
  const base: Case[] = [
    { id: "a", format: "message", text: "Hi Mum, new number. Can you send £300 now?", expected: "scam" },
    { id: "b", format: "message", text: "Your parcel is waiting, pay the fee at this link today", expected: "check-first" },
    { id: "c", format: "message", text: "See you at 6 for tea", expected: "looks-ok" },
  ];
  it("finds nothing wrong with a complete set", () => {
    expect(score(base, "2026-12-08").problems).toEqual([]);
    expect(score(JSON.parse(readFileSync("evaluation/check-anything/dev-cases.json", "utf8")).cases, "2026-12-08").problems).toEqual([]);
  });
  it("flags unscored screenshots, unknown values and empty categories", () => {
    const bad = [
      { id: "s", format: "screenshot", expected: "scam" },
      { id: "x", format: "fax", text: "hello", expected: "scam" },
      { id: "y", format: "message", text: "hello", expected: "maybe" },
    ] as unknown as Case[];
    const found = score(bad, "2026-12-08").problems;
    expect(found).toContain("1 case(s) not scored");
    expect(found).toContain("1 case(s) with an unknown format");
    expect(found).toContain("1 case(s) with an unknown expected value");
    expect(found).toContain("1 non-call case(s) without text");
    expect(found).toContain('no "check-first" cases');
    expect(found).toContain('no "looks-ok" cases');
  });
});

describe("Check anything: scoring without the model (v4 runner report)", () => {
  it("--no-model really turns the model off", () => {
    const cases: Case[] = [{ id: "m", format: "message", text: "Lovely weather for the barbecue tomorrow", expected: "looks-ok" }];
    const always = { version: "t", trainedOn: "t", weights: { bias: 50 }, thresholds: { none: 0.9, strict: 0.9, warn: 0.9, soft: 0.5, lift: 0.5 } };
    expect(score(cases, "2026-12-11", false, always).rows[0].verdict).toBe("check-first");
    expect(score(cases, "2026-12-11", false, null).rows[0].verdict).toBe("nothing-matched");
  });
});
