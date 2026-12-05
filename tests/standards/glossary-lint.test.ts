import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TERMS, countAll, regressions } from "../../scripts/glossary-lint.mjs";

const ROOT = join(__dirname, "../..");
const baseline = JSON.parse(readFileSync(join(ROOT, "glossary-lint.baseline.json"), "utf8"));

describe("FIN-QS-3 glossary lint", () => {
  it("adds no banned synonym to shipped copy (ratchet against glossary-lint.baseline.json)", () => {
    expect(regressions(countAll(), baseline)).toEqual([]);
  });

  it("matches banned phrases but not the glossary terms or longer words", () => {
    const hits = (text: string) => TERMS.filter(({ banned }) => [...text.matchAll(banned)].length > 0).map(({ use }) => use);
    expect(hits("Run the setup check now")).toEqual(["set-up check"]);
    expect(hits("Run the set-up check now")).toEqual([]);
    expect(hits("the existing setup checklist")).toEqual([]);
    expect(hits("Our scam detector says all clear")).toEqual(["scam check", "\"We couldn't find a known problem with this.\""]);
    expect(hits("Try the sample household")).toEqual([]);
  });

  it("reports an increase over the baseline and accepts a decrease", () => {
    const term = "x -> y";
    expect(regressions({ "a.tsx": { [term]: 2 } }, { "a.tsx": { [term]: 1 } })).toHaveLength(1);
    expect(regressions({ "a.tsx": { [term]: 1 } }, { "a.tsx": { [term]: 2 } })).toEqual([]);
    expect(regressions({ "new.tsx": { [term]: 1 } }, {})).toHaveLength(1);
  });
});
