import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import type { CapabilityManifest } from "../../../contracts/capability";
import { createCatalogue, listCapabilities } from "../../../features/_shell/catalogue";
import { generateCapabilityIndex } from "../../../features/_shell/generate-index.mjs";

function manifest(id: string, slug: string, fields: Partial<CapabilityManifest> = {}): CapabilityManifest {
  return {
    id, slug, title: "Example capability", audience: ["adult"], jobToBeDone: "Try the example.",
    applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }], mode: "guide",
    requiredPermissions: [], evidenceMethod: "Illustrated example", limitations: ["Example data only."],
    sourceIds: ["example-reference"], dependencies: [], supportOwner: "Example owner", reviewStatus: "draft", release: "dark",
    ...fields,
  };
}

const records = [
  manifest("KW001", "draft-screen"),
  manifest("KW002", "published-preview", { reviewStatus: "published" }),
  manifest("KW003", "published-screen", { reviewStatus: "published", release: "enabled" }),
  manifest("KW004", "held-screen", { reviewStatus: "held" }),
  manifest("KW005", "withdrawn-screen", { reviewStatus: "withdrawn" }),
];

describe("Ultimate capability catalogue", () => {
  it("accepts every checked-in feature registration without duplicate IDs", () => {
    const files = import.meta.glob<{ manifest: unknown }>("../../../features/*/manifest.ts", { eager: true });
    const registrations = Object.entries(files).map(([file, entry]) => ({
      directory: file.split("/").slice(-2, -1)[0] ?? "",
      manifest: entry.manifest,
    }));
    expect(createCatalogue(registrations).size).toBe(registrations.length);
  });
  it("only exposes enabled published entries to ordinary callers, and excludes held and withdrawn entries even in preview", () => {
    const catalogue = createCatalogue(records.map((record) => ({ directory: record.slug, manifest: record })));
    expect(listCapabilities(catalogue, false).map(({ id }) => id)).toEqual(["KW003"]);
    expect(listCapabilities(catalogue, true).map(({ id }) => id)).toEqual(["KW001", "KW002", "KW003"]);
  });

  it("rejects mismatched directories and repeated capability IDs", () => {
    expect(() => createCatalogue([{ directory: "elsewhere", manifest: records[0] }])).toThrow(/Invalid capability/);
    expect(() => createCatalogue([
      { directory: "draft-screen", manifest: records[0] },
      { directory: "another-draft", manifest: manifest("KW001", "another-draft") },
    ])).toThrow(/Duplicate capability/);
  });

  it("omits gated imports at build time", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "keepwise-catalogue-"));
    const root = pathToFileURL(`${directory}${path.sep}`);
    try {
      await mkdir(path.join(directory, "_shell"));
      for (const record of records) {
        const feature = path.join(directory, record.slug);
        await mkdir(path.join(feature, "ui"), { recursive: true });
        await writeFile(path.join(feature, "manifest.ts"), `export const manifest = ${JSON.stringify(record)} as const;`);
        await writeFile(path.join(feature, "ui/index.tsx"), "export default function Screen() { return null; }");
        await writeFile(path.join(feature, "state.ts"), "export function readSlice() { return null; }");
      }

      const release = await readFile(await generateCapabilityIndex(root), "utf8");
      const releaseState = await readFile(new URL("_shell/generated-state.ts", root), "utf8");
      const releaseScreens = await readFile(new URL("_shell/generated-screens.ts", root), "utf8");
      expect(release).toContain('directory: "published-screen"');
      expect(release).toContain("hasScreen: true");
      expect(release).not.toContain("/ui");
      expect(releaseScreens).toContain("../published-screen/ui");
      expect(releaseState).toContain("../published-screen/state");
      for (const slug of ["draft-screen", "published-preview", "held-screen", "withdrawn-screen"]) {
        expect(release).not.toContain(slug);
        expect(releaseState).not.toContain(slug);
        expect(releaseScreens).not.toContain(slug);
      }

      const preview = await readFile(await generateCapabilityIndex(root, true), "utf8");
      const previewScreens = await readFile(new URL("_shell/generated-screens.ts", root), "utf8");
      expect(preview).not.toContain("/ui");
      for (const slug of ["draft-screen", "published-preview", "published-screen"]) {
        expect(preview).toContain(`directory: "${slug}"`);
        expect(previewScreens).toContain(`../${slug}/ui`);
      }
      for (const slug of ["held-screen", "withdrawn-screen"]) {
        expect(preview).not.toContain(slug);
        expect(previewScreens).not.toContain(slug);
      }
    } finally {
      await rm(directory, { recursive: true });
    }
  });
});
