import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { publication } from "../../scripts/check-anything/publish.mjs";

describe("Check anything: publication", () => {
  it("matches the authoring packs (run node scripts/check-anything/publish.mjs)", () => {
    expect(readFileSync("features/check-anything/publication.generated.ts", "utf8")).toBe(publication());
  });
});

describe("Check anything: members only", () => {
  it("guards the page before anything renders", () => {
    const page = readFileSync("app/library/check/page.tsx", "utf8");
    expect(page).toMatch(/^\s*await requireLibraryAccess\(\);/m);
  });
});
