import { execFileSync } from "node:child_process";
import { copyFile, mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { generateCapabilityIndex } from "../../../features/_shell/generate-index.mjs";

const ONLY_IMPORTER = "app/library/x/[feature]/page.tsx";

/**
 * A feature's screen is client code. The library pages, the menu and the guide links import the capability index, so
 * a screen named there is sent with every library page. Screens live in generated-screens.ts, which only the feature's
 * own page imports.
 */
describe("feature screens load only on their own page", () => {
  it("lets no file but the feature page import generated-screens.ts", () => {
    const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "*.ts", "*.tsx", "*.js", "*.jsx", "*.mjs", "*.cjs"], { encoding: "utf8" })
      .split("\n").filter((file) => file && !file.startsWith("node_modules/") && existsSync(file));
    const importers = files.filter((file) =>
      /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["'][^"']*generated-screens(?:\.ts)?["']/.test(readFileSync(file, "utf8")));
    expect(importers).toEqual([ONLY_IMPORTER]);
  });

  it("keeps every screen file out of generated-index.ts, with every feature switched on", async () => {
    const features = path.resolve("features");
    const directory = await mkdtemp(path.join(tmpdir(), "keepwise-screens-"));
    const root = pathToFileURL(`${directory}${path.sep}`);
    try {
      await mkdir(path.join(directory, "_shell"));
      const withScreen: string[] = [];
      for (const entry of await readdir(features, { withFileTypes: true })) {
        if (!entry.isDirectory() || !existsSync(path.join(features, entry.name, "manifest.ts"))) continue;
        await mkdir(path.join(directory, entry.name, "ui"), { recursive: true });
        await copyFile(path.join(features, entry.name, "manifest.ts"), path.join(directory, entry.name, "manifest.ts"));
        if (existsSync(path.join(features, entry.name, "ui/index.tsx"))) {
          await writeFile(path.join(directory, entry.name, "ui/index.tsx"), "export default function Screen() { return null; }");
          withScreen.push(entry.name);
        }
      }
      const index = await readFile(await generateCapabilityIndex(root, true), "utf8");
      const screens = await readFile(new URL("_shell/generated-screens.ts", root), "utf8");
      const imports = [...index.matchAll(/from "([^"]+)"/g)].map(([, from]) => from);
      expect(imports.filter((from) => from !== "./catalogue" && !/^\.\.\/[a-z\d-]+\/manifest$/.test(from))).toEqual([]);
      expect(index).not.toMatch(/\bScreen\d|\/ui\b/);
      const open = [...index.matchAll(/directory: "([^"]+)", manifest: manifest\d+, hasScreen: (true|false)/g)];
      expect(open.length).toBeGreaterThan(0);
      for (const [, slug, hasScreen] of open) {
        expect(hasScreen === "true", slug).toBe(withScreen.includes(slug));
        if (hasScreen === "true") expect(screens).toContain(`"${slug}": Screen`);
      }
    } finally {
      await rm(directory, { recursive: true });
    }
  });
});
