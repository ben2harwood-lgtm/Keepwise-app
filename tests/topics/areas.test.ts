import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { AREAS, getArea } from "../../lib/topics/areas";

const ROOT = join(__dirname, "../..");

describe("topic areas (KW-AG-101)", () => {
  it("has nine areas with unique slugs", () => {
    expect(AREAS).toHaveLength(9);
    expect(new Set(AREAS.map((a) => a.slug)).size).toBe(9);
  });

  it("has a page folder for every area", () => {
    for (const a of AREAS) expect(existsSync(join(ROOT, "app/topics", a.slug, "page.tsx")), a.slug).toBe(true);
  });

  it("finds an area by slug and returns undefined for an unknown one", () => {
    expect(getArea("ai")?.name).toBe("AI");
    expect(getArea("nope")).toBeUndefined();
  });

  it("makes no safety, protection, guarantee or detection claims", () => {
    for (const a of AREAS) {
      const text = [a.name, a.line, ...a.items].join(" ");
      expect(text, a.slug).not.toMatch(/\b(safe|safer|protected|guarantee|guaranteed|detects)\b/i);
    }
  });

  it("lists only the review-cleared online harms topics", () => {
    expect(getArea("online-harms")?.items).toEqual(["Cyberbullying", "Online challenges", "Livestreaming", "Doxxing"]);
  });
});
