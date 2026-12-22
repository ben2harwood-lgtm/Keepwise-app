import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { slimClaims } from "../../scripts/generate-claims-slim.mjs";
import slim from "../../lib/trust/claims-slim.generated.json";

const ROOT = process.cwd();
const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));

describe("slim claims register", () => {
  it("is built from register.json and matches it claim for claim", () => {
    expect(slim.claims).toEqual(slimClaims(register));
    expect(slim.claims.map((c) => c.id)).toEqual(register.claims.map((c: { id: string }) => c.id));
  });

  it("keeps status, wording and sign-off exactly as registered", () => {
    for (const [i, c] of register.claims.entries()) {
      const s = slim.claims[i] as Record<string, unknown>;
      expect([s.status, s.wording, s.approvedBy, s.approvedOn, "endsOn" in s]).toEqual(
        [c.status, c.wording, c.approvedBy, c.approvedOn, "endsOn" in c]);
    }
  });

  it("marks a claim complete only when evidence, scope, owner and withdrawWhen are filled in", () => {
    const [first] = slimClaims({ claims: [{ id: "X", wording: "w", status: "approved", owner: "ab", evidence: "abc", scope: "abc", withdrawWhen: "abc" }] });
    expect(first.complete).toBe(false);
    const [ok] = slimClaims({ claims: [{ id: "X", wording: "w", status: "approved", owner: "abc", evidence: "abc", scope: "abc", withdrawWhen: "abc" }] });
    expect(ok.complete).toBe(true);
  });

  it("leaves the evidence notes out", () => {
    for (const c of slim.claims) expect(c).not.toHaveProperty("evidence");
  });
});
