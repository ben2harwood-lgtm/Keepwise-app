import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { publication } from "../../scripts/check-anything/publish.mjs";

describe("Check anything: publication", () => {
  it("matches the authoring packs (run node scripts/check-anything/publish.mjs)", () => {
    expect(readFileSync("features/check-anything/publication.generated.ts", "utf8")).toBe(publication());
  });
});
