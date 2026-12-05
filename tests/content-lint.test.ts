import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { lintText, BANNED_PATTERNS } from "../lib/content-lint.mjs";

/**
 * Marquee guardrail test (spec §10.3). Proves the negation-aware content lint:
 *  1) flags real banned phrasing,
 *  2) exempts the required negated "what this isn't" disclaimers,
 *  3) passes cleanly on the actual shipped page copy.
 */

const ROOT = process.cwd();

describe("content-lint: catches real violations", () => {
  it("flags an unqualified efficacy claim", () => {
    expect(lintText("Bearings keeps your child safe online.").length).toBe(1);
  });
  it("flags a safety guarantee", () => {
    expect(lintText("A guarantee of safety for every family.").length).toBe(1);
  });
  it("flags 'fully compliant'", () => {
    expect(lintText("We are fully compliant with everything.").length).toBe(1);
  });
  it("flags 'prevents grooming'", () => {
    expect(lintText("This prevents grooming entirely.").length).toBe(1);
  });
  it("flags 'never worry again'", () => {
    expect(lintText("Buy it and never worry again.").length).toBe(1);
  });
  it("flags 'coaching' as service framing", () => {
    expect(lintText("Includes monthly coaching from an expert.").length).toBe(1);
  });
  it("flags 'child-safe by design'", () => {
    expect(lintText("Our product is child-safe by design.").length).toBe(1);
  });
  // Semantic expansion (2026-07-05 critique adjudication):
  it("flags the widened 'keeps children safe'", () => {
    expect(lintText("Keepwise keeps children safe online.").length).toBe(1);
  });
  it("flags 'protects your child/family'", () => {
    expect(lintText("Our system protects your children.").length).toBe(1);
  });
  it("flags 'blocks harmful content'", () => {
    expect(lintText("The filter blocks harmful content.").length).toBe(1);
  });
  it("flags 'predator-proof'", () => {
    expect(lintText("Make their phone predator-proof tonight.").length).toBe(1);
  });
  it("flags 'expert-approved'", () => {
    expect(lintText("An expert-approved family plan.").length).toBe(1);
  });
  it("flags 'guaranteed peace of mind'", () => {
    expect(lintText("Guaranteed peace of mind for parents.").length).toBe(1);
  });
  it("flags 'the safest way'", () => {
    expect(lintText("This is the safest way for kids to play.").length).toBe(1);
  });
  it("flags surveillance-implying 'we noticed'", () => {
    expect(lintText("We noticed your child joined a new app.").length).toBe(1);
  });
  it("still exempts negated forms of the new patterns", () => {
    expect(
      lintText(
        "We do not block harmful content, and nothing makes a phone predator-proof.",
      ).length,
    ).toBe(0);
  });
});

describe("content-lint: exempts negated disclaimers (the whole point)", () => {
  it("exempts 'we do not monitor … or guarantee safety'", () => {
    expect(
      lintText(
        "We do not monitor your child, predict harm, or guarantee safety.",
      ).length,
    ).toBe(0);
  });
  it("exempts '…not a guarantee of safety'", () => {
    expect(
      lintText("It is not a safeguarding assessment or a guarantee of safety.")
        .length,
    ).toBe(0);
  });
  it("exempts 'does not keep your child safe by magic'", () => {
    expect(lintText("It does not keep them safe on its own.").length).toBe(0);
  });
  it("does NOT leak negation across sentence boundaries", () => {
    // 'not' is in the FIRST sentence; the violation is in the SECOND.
    expect(
      lintText("We are not naive. This keeps your child safe.").length,
    ).toBe(1);
  });
});

describe("content-lint: allow-list", () => {
  it("exempts an allow-listed phrase for the matching file", () => {
    const allow = [{ file: "ageband.mdx", phrase: "coach" }];
    expect(
      lintText("The posture here is to coach, not control.", {
        filePath: "content/ageband.mdx",
        allow,
      }).length,
    ).toBe(0);
  });
  it("does not exempt the same phrase in a non-matching file", () => {
    const allow = [{ file: "ageband.mdx", phrase: "coach" }];
    expect(
      lintText("Includes one-to-one coaching.", {
        filePath: "app/pricing/page.tsx",
        allow,
      }).length,
    ).toBe(1);
  });
});

describe("content-lint: the shipped source passes", () => {
  const allow = JSON.parse(
    readFileSync(join(ROOT, "content-lint.allow.json"), "utf8"),
  ).allow;
  const EXTS = new Set([".ts", ".tsx", ".md", ".mdx"]);
  const SKIP = new Set(["brand.css"]);

  function collect(dir: string, out: string[]) {
    const abs = join(ROOT, dir);
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs)) {
      const rel = join(dir, entry);
      const st = statSync(join(ROOT, rel));
      if (st.isDirectory()) collect(rel, out);
      else if (EXTS.has(entry.slice(entry.lastIndexOf("."))) && !SKIP.has(entry))
        out.push(rel);
    }
  }

  const files: string[] = [];
  for (const d of ["app", "components", "content"]) collect(d, files);
  files.push("lib/quiz-data.ts");

  it("scans a non-trivial number of source files", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  for (const file of files) {
    it(`passes: ${file}`, () => {
      const text = readFileSync(join(ROOT, file), "utf8");
      const violations = lintText(text, { filePath: file, allow });
      // Surface the offending lines if this ever fails.
      expect(violations, JSON.stringify(violations, null, 2)).toHaveLength(0);
    });
  }

  it("has every banned pattern compiled", () => {
    expect(BANNED_PATTERNS.length).toBe(14);
  });
});
