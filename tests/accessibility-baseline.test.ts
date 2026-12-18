import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FREE_SITE_PATHS } from "../lib/release";
import { paths, checkBuild, makeReport, recordScan } from "../scripts/accessibility-baseline.mjs";

it("covers the same twelve distinct R0 pages in the walkthrough and axe run", () => {
  const pack = readFileSync("docs/launch/accessibility-check-pack.md", "utf8");
  const rows = Array.from(pack.matchAll(/^\| `(\/[^\x60]*)` \|/gm), match => match[1]);
  expect(rows).toEqual(paths);
  expect(paths).toHaveLength(12);
  expect(new Set(paths).size).toBe(12);
  for (const path of paths) expect(FREE_SITE_PATHS).toContain(path);
  expect(paths).toEqual(expect.arrayContaining(["/", "/start", "/plan", "/checklist", "/sample", "/emergency"]));
});

it("requires the compiled free build with no wider access", () => {
  const free = { KEEPWISE_RELEASE: "r0", KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "" };
  expect(() => checkBuild(free)).not.toThrow();
  for (const flag of Object.keys(free)) {
    expect(() => checkBuild({ ...free, [flag]: flag === "KEEPWISE_RELEASE" ? "r1" : "1" })).toThrow();
  }
});

it("keeps minor violations and unresolved checks separate and rejects the wrong page", () => {
  const scan = {
    violations: [{ id: "example", impact: "minor", nodes: [{ target: ["button"] }, { target: ["a"] }] }],
    incomplete: [{ id: "color-contrast", impact: "serious", nodes: [{ target: ["h1"] }] }],
  };
  const row = recordScan("/plan", "375-light", "/plan", scan);
  expect(row).toEqual({
    path: "/plan", view: "375-light",
    violations: [{ id: "example", impact: "minor", targets: [["button"], ["a"]] }],
    incomplete: [{ id: "color-contrast", impact: "serious", targets: [["h1"]] }],
  });
  expect(() => recordScan("/plan", "375-light", "/start", scan)).toThrow();
});

it("produces a complete automated report or propagates a failed scan", async () => {
  const metadata = { buildId: "fixture", chromium: "fixture", axe: "fixture" };
  const report = await makeReport(metadata, (view: { id: string }, path: string) =>
    recordScan(path, view.id, path, { violations: [], incomplete: [] }));
  expect(report.automatedOnly).toBe(true);
  expect(report.rows).toHaveLength(48);
  for (const path of paths) {
    expect(report.rows.filter(row => row.path === path).map(row => row.view))
      .toEqual(["375-light", "375-dark", "1280-light", "1280-dark"]);
  }
  await expect(makeReport(metadata, () => { throw new Error("scan interrupted"); }))
    .rejects.toThrow("scan interrupted");
});
