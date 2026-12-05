import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");

describe("design lint (Liquid Glass tokens)", () => {
  it("adds no raw colours beyond the recorded baseline", () => {
    const out = execFileSync("node", ["scripts/design-lint.mjs", "--ratchet"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(out).toContain("design-lint: ok");
  });

  it("keeps app/tokens.css as the only home of interface colours in brand.css", () => {
    const out = execFileSync("node", ["scripts/design-lint.mjs"], { cwd: ROOT, encoding: "utf8" });
    expect(out).not.toMatch(/^app\/brand\.css:/m);
    expect(out).not.toMatch(/^app\/globals\.css:/m);
  });
});
