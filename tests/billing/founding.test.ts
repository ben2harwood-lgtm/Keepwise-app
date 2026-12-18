import { describe, expect, it } from "vitest";
import { foundingDigest, foundingOpen, newFoundingCode, readFoundingCode, showFoundingCode } from "../../lib/billing/founding";

describe("Founding Families codes", () => {
  it("are off unless FOUNDING_FAMILIES is 1", () => {
    expect(foundingOpen({})).toBe(false);
    expect(foundingOpen({ FOUNDING_FAMILIES: "true" })).toBe(false);
    expect(foundingOpen({ FOUNDING_FAMILIES: "1" })).toBe(true);
  });
  it("round-trip through the typed form", () => {
    const code = newFoundingCode();
    expect(code).toMatch(/^[a-f0-9]{32}$/);
    expect(readFoundingCode(showFoundingCode(code).toUpperCase().replace(/-/g, " "))).toBe(code);
    expect(foundingDigest(code)).toMatch(/^[a-f0-9]{64}$/);
  });
  it("reject anything else", () => {
    for (const bad of [null, 5, "", "abc", "g".repeat(32), "a".repeat(31), "a".repeat(33)]) expect(readFoundingCode(bad)).toBeNull();
  });
});
