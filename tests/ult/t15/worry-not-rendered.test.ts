import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// lib/search/worry.ts holds matching words only. The content lint doesn't scan lib/, so prove that only the search
// logic imports it: if a page or component imported it, its words could reach visible copy unchecked.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(tsx?|mjs)$/.test(name) ? [path] : [];
  });
}

it("only the search logic imports the worry words", () => {
  const importers = ["app", "components", "features", "lib"].flatMap(files)
    .filter((path) => /from ["'][^"']*search\/worry["']/.test(readFileSync(path, "utf8")));
  expect(importers).toEqual(["features/library-search/search.ts"]);
});
