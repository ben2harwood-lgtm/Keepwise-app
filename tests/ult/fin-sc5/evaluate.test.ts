import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import development from "../../../evaluation/scam/dev/cases.json";
import { candidateHash, evaluate } from "./evaluate";

// Deliberately repetitive mechanics probes. Never a source of independent evidence.
function probes() {
  const rows = [
    { category: "consequential", text: "Pay the fee", spans: [{ start: 0, end: 11 }] },
    { category: "consequential", text: "Do the thing", spans: [{ start: 0, end: 12 }] },
    { category: "legitimate", text: "Pay the invoice", spans: [] },
    { category: "legitimate", text: "Pay the fee", spans: [{ start: 0, end: 3 }] },
    { category: "counterexample", text: "Never share your password", spans: [] },
    { category: "ambiguous", text: "Perhaps this one", spans: [] },
    { category: "out-of-scope", text: "文", spans: [] },
    { category: "legitimate", text: "Club diary", spans: [] },
  ];
  const cases = Array.from({ length: 120 }, (_, i) => {
    const row = rows[i % rows.length];
    return { ...row, id: "probe-" + i, text: row.text + ". Fixture " + i };
  });
  return { purpose: "synthetic-heldout", criteria: "sc5-v1", version: "probe", date: "2026-12-16", cases };
}

const scratch: string[] = [];
afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true });
});

function setup(bytes = Buffer.from(JSON.stringify(probes()))) {
  mkdirSync(".vitest", { recursive: true });
  const ledger = mkdtempSync(".vitest/sc5-");
  scratch.push(ledger);
  return {
    ledger, readPack: vi.fn(() => bytes),
    packHash: createHash("sha256").update(bytes).digest("hex"), targetHash: candidateHash(),
  };
}

it("scores the offline analyser once, separating case errors from exact spans and ambiguity", () => {
  const input = setup();
  const report = evaluate(input);
  expect(report).toMatchObject({
    gate: "held", packHash: input.packHash, targetHash: input.targetHash,
    categories: {
      consequential: { cases: 30, positives: 30, misses: 15, expectedSpans: 30, exactSpans: 15 },
      legitimate: { cases: 45, negatives: 30, falseAlarms: 15, positives: 15, misses: 0,
        expectedSpans: 15, emittedSpans: 30, exactSpans: 0 },
      counterexample: { cases: 15, negatives: 15, falseAlarms: 0 },
      ambiguous: { cases: 15, positives: 0, negatives: 0 },
      "out-of-scope": { cases: 15, negatives: 0, unsupported: 0 },
    },
  });
  expect(JSON.stringify(report)).not.toMatch(/probe-|Fixture|Pay the fee|password/);
  expect(input.readPack).toHaveBeenCalledTimes(2);
  expect(() => evaluate(input)).toThrow("Evaluation withheld");
  expect(input.readPack).toHaveBeenCalledTimes(2);
});

it("requires both pins and withholds a changed pack, consuming the attempt", () => {
  const input = setup();
  expect(() => evaluate({ ...input, targetHash: "0".repeat(64) })).toThrow("Evaluation withheld");
  expect(input.readPack).not.toHaveBeenCalled();
  expect(() => evaluate({ ...input, packHash: "0".repeat(64) })).toThrow("Evaluation withheld");
  const changing = setup();
  changing.readPack.mockReturnValueOnce(Buffer.from(JSON.stringify(probes())))
    .mockReturnValueOnce(Buffer.from("changed"));
  expect(() => evaluate(changing)).toThrow("Evaluation withheld");
  expect(() => evaluate(changing)).toThrow("Evaluation withheld");
  expect(changing.readPack).toHaveBeenCalledTimes(2);
});

it("never echoes invalid JSON or silently substitutes development cases", () => {
  for (const bytes of [Buffer.from('{"private sample"'), Buffer.from(JSON.stringify(development))]) {
    expect(() => evaluate(setup(bytes))).toThrow(/^Evaluation withheld$/);
  }
});

it.each<[string, (pack: ReturnType<typeof probes>) => void]>([
  ["wrong count", p => p.cases.pop()],
  ["unknown criterion", p => p.criteria = "other"],
  ["duplicate ID", p => p.cases[1].id = p.cases[0].id],
  ["duplicate text", p => p.cases[1].text = p.cases[0].text.toUpperCase()],
  ["development overlap", p => p.cases[2].text = String(development.cases[0].text)],
  ["missing category", p => p.cases.forEach(c => { if (c.category === "ambiguous") c.category = "legitimate"; })],
  ["unknown category", p => p.cases[2].category = "private"],
  ["invalid span", p => p.cases[0].spans = [{ start: 0, end: 999 }]],
  ["ambiguous label", p => p.cases[5].spans = [{ start: 0, end: 4 }]],
  ["extra field", p => Object.assign(p.cases[0], { approved: true })],
])("rejects %s even with a matching digest", (_, mutate) => {
  const pack = probes();
  mutate(pack);
  expect(() => evaluate(setup(Buffer.from(JSON.stringify(pack))))).toThrow(/^Evaluation withheld$/);
});

it("reports unsupported and partial cases and counts missing and extra highlights separately", () => {
  const pack = probes();
  Object.assign(pack.cases[6], { language: "fr" });
  pack.cases[5].text = "[removed] on the bench";
  pack.cases[0].text = "Pay the fee. Share your password.";
  const report = evaluate(setup(Buffer.from(JSON.stringify(pack))));
  expect(report.categories).toMatchObject({
    ambiguous: { partial: 1, negatives: 0 },
    "out-of-scope": { unsupported: 1, negatives: 0 },
    consequential: { exactSpans: 15, missedSpans: 15, falseHighlights: 1 },
    legitimate: { exactSpans: 0, missedSpans: 15, falseHighlights: 30 },
  });
});

it("fails closed on an analyser error even after earlier cases were scored", () => {
  const pack = probes();
  pack.cases[119].text = "Pay the invoice. ".repeat(81);
  const input = setup(Buffer.from(JSON.stringify(pack)));
  expect(() => evaluate(input)).toThrow(/^Evaluation withheld$/);
  expect(() => evaluate(input)).toThrow(/^Evaluation withheld$/);
  expect(input.readPack).toHaveBeenCalledTimes(1);
});
