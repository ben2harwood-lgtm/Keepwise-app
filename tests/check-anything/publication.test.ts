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

describe("Check anything: the screenshot reader is served on the normal deployment (Codex review)", () => {
  it("lets every copied reader file through the launch gate, and nothing else under /ocr", async () => {
    const { shouldServe, OCR_ASSETS, CHECKER_OPEN } = await import("../../lib/launch");
    const copied = readFileSync("scripts/check-anything/copy-ocr.mjs", "utf8");
    const names = [...copied.matchAll(/"([^"/]+\.(?:js|gz|md))"\]/g)].map((m) => `/ocr/${m[1]}`);
    expect(names.length).toBeGreaterThanOrEqual(5);
    expect([...OCR_ASSETS].sort()).toEqual([...names].sort());
    for (const path of names) expect(shouldServe(path, undefined)).toBe(CHECKER_OPEN);
    for (const path of names) expect(shouldServe(path, "1")).toBe(true);
    expect(shouldServe("/ocr/other.js", undefined)).toBe(false);
    expect(shouldServe("/library/check", undefined)).toBe(CHECKER_OPEN);
    expect(shouldServe("/library/check", "1")).toBe(true);
  });
});

describe("Check anything: closed until a fresh sealed run passes (Astra review 11 Dec, B1)", () => {
  it("is off the launch list while sealed v3 stands failed", async () => {
    const { shouldServe, CHECKER_OPEN } = await import("../../lib/launch");
    expect(CHECKER_OPEN).toBe(false);
    for (const p of ["/library/check", "/library/check/", "/library/check/x"]) expect(shouldServe(p, undefined)).toBe(false);
    expect(shouldServe("/library/tools", undefined)).toBe(true);
  });
});
