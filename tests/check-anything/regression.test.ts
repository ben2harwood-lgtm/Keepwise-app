import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkText } from "../../features/check-anything/logic/check";
import { checkRelease, modelFor } from "../../features/check-anything/release";

/**
 * The regression gate: every probe from the reader reviews plus the public development sets, in both modes
 * (structured reader on, and the phrase checks alone that ship today). Nothing here comes from a sealed set.
 */
const dir = "evaluation/check-anything/";
const gate = JSON.parse(readFileSync(`${dir}regression.json`, "utf8")) as {
  probes: { text: string; expect: "warn" | "calm" | "deferred"; source: string; verdict?: { reader: string; rules: string } }[];
  devSets: string[];
  devVerdicts: string;
};
// Exact verdict per case and mode, written by scripts/check-anything/record-verdicts.ts.
const devVerdicts = JSON.parse(readFileSync(`${dir}${gate.devVerdicts}`, "utf8")) as Record<string, Record<string, { reader: string; rules: string }>>;
const knownRulesMisses = new Set<string>(JSON.parse(readFileSync(`${dir}regression-rules-known-misses.json`, "utf8")).ids);

for (const reader of [true, false]) {
  const mode = reader ? "reader on" : "rules only";
  const verdict = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader, model: modelFor(reader) }).verdict;

  describe(`regression gate (${mode})`, () => {
    it.each(gate.probes.map((p) => [p.expect, p.source, p.text, p.verdict] as const))("%s [%s]: %s", (expectation, _source, text, recorded) => {
      if (expectation === "warn") expect(verdict(text)).toBe("check-first");
      else {
        // Calm texts must keep their exact verdict, so one can't drift from "nothing matched" to a nag.
        expect(recorded, "calm and deferred probes record their verdict per mode").toBeDefined();
        expect(verdict(text)).toBe(reader ? recorded!.reader : recorded!.rules);
      }
    });

    for (const file of gate.devSets) {
      it(`${file}: no false alarms, every check-first case noticed, scams flagged`, () => {
        const { cases } = JSON.parse(readFileSync(`${dir}${file}`, "utf8")) as { cases: { id: string; text?: string; format: string; expected: string }[] };
        const wrong: string[] = [];
        for (const c of cases) {
          if (c.format === "call" || typeof c.text !== "string") continue;
          const v = verdict(c.text);
          if (c.expected === "looks-ok" && v === "check-first") wrong.push(`${c.id} false alarm`);
          if (c.expected === "check-first" && (v === "nothing-matched" || v === "could-not-check")) wrong.push(`${c.id} not noticed`);
          // The phrase checks alone miss some scams the reader catches; those are listed, and the list only shrinks.
          if (c.expected === "scam" && v !== "check-first" && (reader || !knownRulesMisses.has(c.id))) wrong.push(`${c.id} scam got ${v}`);
        }
        expect(wrong).toEqual([]);
      });

      it(`${file}: every case keeps its recorded verdict`, () => {
        const { cases } = JSON.parse(readFileSync(`${dir}${file}`, "utf8")) as { cases: { id: string; text?: string; format: string }[] };
        const recorded = devVerdicts[file] ?? {};
        const drift: string[] = [];
        for (const c of cases) {
          if (c.format === "call" || typeof c.text !== "string") continue;
          const want = recorded[c.id];
          const got = verdict(c.text);
          if (!want) drift.push(`${c.id} has no recorded verdict`);
          else if (got !== (reader ? want.reader : want.rules)) drift.push(`${c.id} ${reader ? want.reader : want.rules} -> ${got}`);
        }
        expect(drift).toEqual([]);
      });
    }
  });
}
