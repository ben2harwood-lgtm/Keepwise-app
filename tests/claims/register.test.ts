import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { approvedWording, approvedWordingProblems, record } from "../../scripts/approved-wording.mjs";
import { checkRegister, repeatedFields } from "../../scripts/claims-check.mjs";

const ROOT = join(__dirname, "../..");
const text = readFileSync(join(ROOT, "content/claims/register.json"), "utf8");
const register = JSON.parse(text);
const base = register.claims[0];

describe("FIN-CLAIMS register (KW148)", () => {
  it("passes: every claim is complete and its wording is still in the shipped copy", () => {
    expect(checkRegister(register)).toEqual([]);
  });

  it("accepts four-digit claim numbers without allowing additional zero padding", () => {
    expect(checkRegister({ claims: [{ ...base, id: "CLM-1040" }] })).toEqual([]);
    for (const id of ["CLM-40", "CLM-0040", "CLM-104x"]) {
      expect(checkRegister({ claims: [{ ...base, id }] }).join()).toMatch(/id must/);
    }
  });

  it("nothing is approved without Ben or Astra", () => {
    // What Astra may approve, and the proof it needs, is in astra-approval.test.ts.
    for (const claim of register.claims) if (claim.status === "approved") expect(["Ben", "Astra"]).toContain(claim.approvedBy);
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Codex", approvedOn: "2026-12-05" }] })).not.toEqual([]);
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-05" }] })).toEqual([]);
  });

  it("refuses to approve words that only hold a place, and lets them wait", () => {
    const place = register.claims.find((c: { id: string }) => c.id === "CLM-393-020");
    const held = { ...base, wording: "PLACEHOLDER, NOT FOR RELEASE: what this includes." };
    const approval = { status: "approved", approvedBy: "Ben", approvedOn: "2026-12-05" };
    expect(checkRegister({ claims: [{ ...held, ...approval }] }).join()).toMatch(/a placeholder can't be approved/);
    for (const field of ["lines", "fixedParts", "scenes", "copy"]) {
      expect(checkRegister({ claims: [{ ...base, ...approval, [field]: [held.wording] }] }).join(), field).toMatch(/a placeholder can't be approved/);
    }
    expect(checkRegister({ claims: [place] }).join()).not.toMatch(/placeholder/);
  });

  it("fails when the copy drifts, a field is missing, a testing claim lacks its record, or an approval has expired", () => {
    expect(checkRegister({ claims: [{ ...base, wording: "Totally different words." }] })[0]).toMatch(/no longer appears/);
    expect(checkRegister({ claims: [{ ...base, evidence: "" }] })[0]).toMatch(/evidence is required/);
    expect(checkRegister({ claims: [{ ...base, kind: "testing" }] }).join()).toMatch(/build, participants, task and result/);
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Ben", approvedOn: "2026-01-01", endsOn: "2026-02-01" }] }, { today: "2026-12-05" }).join()).toMatch(/expired/);
    expect(checkRegister({ claims: [base, base] }).join()).toMatch(/duplicate/);
  });

  it("fails when a merge folds two claims into one, which would lose the first", () => {
    expect(repeatedFields(text)).toEqual([]);
    expect(repeatedFields('{"claims":[{"id":"CLM-1","wording":"a \\"id\\": {b}","id" : "CLM-2"},{"id":"CLM-3","testing":{"id":"x"}}]}')).toEqual([
      expect.stringMatching(/^line 1: "id" appears twice/),
    ]);
  });

  it("keeps every approval tied to the exact words Ben approved", () => {
    expect(approvedWordingProblems(register, approvedWording())).toEqual([]);
  });

  it("fails when wording changes and its approval stays, as when two branches merge", () => {
    const approved = { ...base, id: "CLM-1234", status: "approved", approvedBy: "Ben", approvedOn: "2026-12-21" };
    const recorded = record({ claims: [approved] }, {}, ["CLM-1234"]);
    expect(approvedWordingProblems({ claims: [approved] }, recorded)).toEqual([]);
    for (const change of [{ wording: "New words." }, { lines: ["One more line."] }, { fixedParts: ["A new part."] }, { scenes: ["A new scene."] }, { copy: ["A new choice."] },
      { courseCopyFile: "package.json" }]) {
      expect(approvedWordingProblems({ claims: [{ ...approved, ...change }] }, recorded)).toEqual([expect.stringContaining("the wording changed after it was approved")]);
    }
    expect(approvedWordingProblems({ claims: [{ ...approved, wording: "New words.", status: "pending-ben" }] }, recorded)).toEqual([]);
    expect(approvedWordingProblems({ claims: [approved] }, {})).toEqual([expect.stringContaining("no record of the exact words")]);
    expect(() => record({ claims: [{ ...approved, status: "pending-ben" }] }, {}, ["CLM-1234"])).toThrow("not approved");
  });
});
