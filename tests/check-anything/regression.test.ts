import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkText } from "../../features/check-anything/logic/check";
import { checkRelease } from "../../features/check-anything/release";

/**
 * The regression gate: every probe from the reader reviews plus the public development sets, in both modes
 * (structured reader on, and the phrase checks alone that ship today). Nothing here comes from a sealed set.
 */
const dir = "evaluation/check-anything/";
const gate = JSON.parse(readFileSync(`${dir}regression.json`, "utf8")) as {
  probes: { text: string; expect: "warn" | "calm"; source: string; verdict?: { reader: string; rules: string } }[];
  devSets: string[];
};
const knownRulesMisses = new Set<string>(JSON.parse(readFileSync(`${dir}regression-rules-known-misses.json`, "utf8")).ids);

for (const reader of [true, false]) {
  const mode = reader ? "reader on" : "rules only";
  const verdict = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader }).verdict;

  describe(`regression gate (${mode})`, () => {
    it.each(gate.probes.map((p) => [p.expect, p.source, p.text, p.verdict] as const))("%s [%s]: %s", (expectation, _source, text, recorded) => {
      if (expectation === "warn") expect(verdict(text)).toBe("check-first");
      else {
        // Calm texts must keep their exact verdict, so one can't drift from "nothing matched" to a nag.
        expect(recorded, "calm probes record their verdict per mode").toBeDefined();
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
    }
  });
}
