import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkRegister } from "../../scripts/claims-check.mjs";

const ROOT = join(__dirname, "../..");
const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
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

  it("nothing is approved without Ben", () => {
    for (const claim of register.claims) if (claim.status === "approved") expect(claim.approvedBy).toBe("Ben");
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Codex", approvedOn: "2026-12-05" }] })).not.toEqual([]);
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-05" }] })).toEqual([]);
  });

  it("fails when the copy drifts, a field is missing, a testing claim lacks its record, or an approval has expired", () => {
    expect(checkRegister({ claims: [{ ...base, wording: "Totally different words." }] })[0]).toMatch(/no longer appears/);
    expect(checkRegister({ claims: [{ ...base, evidence: "" }] })[0]).toMatch(/evidence is required/);
    expect(checkRegister({ claims: [{ ...base, kind: "testing" }] }).join()).toMatch(/build, participants, task and result/);
    expect(checkRegister({ claims: [{ ...base, status: "approved", approvedBy: "Ben", approvedOn: "2026-01-01", endsOn: "2026-02-01" }] }, { today: "2026-12-05" }).join()).toMatch(/expired/);
    expect(checkRegister({ claims: [base, base] }).join()).toMatch(/duplicate/);
  });
});
