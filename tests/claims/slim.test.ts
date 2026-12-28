import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { slimClaims } from "../../scripts/generate-claims-slim.mjs";
import slim from "../../lib/trust/claims-slim.generated.json";

const ROOT = process.cwd();
const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));

describe("slim claims register", () => {
  const approved = register.claims.filter((c: { status: string }) => c.status === "approved");

  it("is built from register.json and holds exactly its approved claims, in order", () => {
    expect(slim.claims).toEqual(slimClaims(register));
    expect(slim.claims.map((c) => c.id)).toEqual(approved.map((c: { id: string }) => c.id));
    expect(slim.claims.every((c) => c.status === "approved")).toBe(true);
  });

  it("leaves out pending, withdrawn and every other unapproved claim", () => {
    const ids = new Set(slim.claims.map((c) => c.id));
    const others = register.claims.filter((c: { status: string }) => c.status !== "approved");
    expect(others.length).toBeGreaterThan(0);
    for (const c of others) expect(ids.has(c.id), c.id).toBe(false);
  });

  it("keeps status, wording and sign-off exactly as registered", () => {
    for (const [i, c] of approved.entries()) {
      const s = slim.claims[i] as Record<string, unknown>;
      expect([s.status, s.wording, s.approvedBy, s.approvedOn, "endsOn" in s]).toEqual(
        [c.status, c.wording, c.approvedBy, c.approvedOn, "endsOn" in c]);
    }
  });

  it("leaves out approved words that only hold a place, wherever they sit in the claim", () => {
    const claim = { id: "X", wording: "w", status: "approved" };
    const held = "PLACEHOLDER, NOT FOR RELEASE: what this includes.";
    expect(slimClaims({ claims: [{ ...claim, wording: held }, { ...claim, lines: ["one", held] }, { ...claim, fixedParts: [held] }, { ...claim, wording: "Not for release yet" }] })).toEqual([]);
    expect(slimClaims({ claims: [{ ...claim, wording: "They use placeholders in the practice cards." }] })).toHaveLength(1);
  });

  it("marks a claim complete only when evidence, scope, owner and withdrawWhen are filled in", () => {
    const [first] = slimClaims({ claims: [{ id: "X", wording: "w", status: "approved", owner: "ab", evidence: "abc", scope: "abc", withdrawWhen: "abc" }] });
    expect(first.complete).toBe(false);
    const [ok] = slimClaims({ claims: [{ id: "X", wording: "w", status: "approved", owner: "abc", evidence: "abc", scope: "abc", withdrawWhen: "abc" }] });
    expect(ok.complete).toBe(true);
  });

  it("leaves out the academy's lesson lines, which no page reads from here, and keeps everyone else's", () => {
    const claim = { id: "X", wording: "w", lines: ["one"], status: "approved" };
    const slimmed = slimClaims({ claims: [{ ...claim, owner: "KW-EDU-ACADEMY" }, { ...claim, owner: "Research hub (evidence library)" }] });
    expect(slimmed.map((c: { lines: string[] }) => c.lines)).toEqual([[], ["one"]]);
  });

  it("leaves the evidence notes out", () => {
    for (const c of slim.claims) expect(c).not.toHaveProperty("evidence");
  });
});
