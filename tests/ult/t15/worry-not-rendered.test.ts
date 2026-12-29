import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// lib/search/worry.ts holds matching words only. The content lint doesn't scan lib/, so prove that only the search
// logic (Find it, and Ask's screening) imports it: if a page or component imported it, its words could reach visible copy unchecked.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(?:[cm]?[jt]sx?)$/.test(name) ? [path] : [];
  });
}

/** A path that names lib/search/worry, with or without an extension (".ts", ".js" and the rest) or "/index". */
const WORRY_PATH = String.raw`["'\`][^"'\`]*search\/worry(?:\.[cm]?[jt]sx?)?(?:\/index(?:\.[cm]?[jt]sx?)?)?["'\`]`;
/** Static imports and re-exports ("from"), bare imports, dynamic import() and require(). */
const IMPORTS = new RegExp(String.raw`(?:\bfrom\s*|\bimport\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)${WORRY_PATH}`);

it("finds every way of importing the worry words", () => {
  for (const line of [`import { a } from "../search/worry";`, `export * from "../../lib/search/worry.ts";`,
    `export { worryThemes } from '../search/worry'`, `const w = await import("../search/worry");`,
    `const w = require('../../lib/search/worry.js');`, "import(`../search/worry`)", `import "../search/worry.tsx";`]) {
    expect(IMPORTS.test(line), line).toBe(true);
  }
  expect(IMPORTS.test(`import { a } from "../search/worrying-things";`)).toBe(false);
});

it("only the search logic imports the worry words", () => {
  const importers = ["app", "components", "features", "lib"].flatMap(files)
    .filter((path) => IMPORTS.test(readFileSync(path, "utf8")));
  // Ask's screening matches with the same words and renders none of them (Astra roll-96 Q12, J01-2).
  expect(importers.sort()).toEqual(["features/library-search/search.ts", "lib/ask/rules.ts"]);
});
