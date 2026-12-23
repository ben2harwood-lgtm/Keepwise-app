import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copyBlocks, UNSEEN } from "../../scripts/gate/copy-text.mjs";

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name).split("\\").join("/")]);
const code = ["app", "components", "features", "lib"].flatMap(walk).filter((f) => /\.(ts|tsx|mjs)$/.test(f))
  .map((file) => ({ file, source: readFileSync(file, "utf8") }));
/** Files, other than those named, whose code matches. */
const readers = (pattern: RegExp, except: RegExp = /^$/) => code.filter(({ file, source }) => pattern.test(source) && !except.test(file)).map(({ file }) => file);
const text = (file: string, source: string) => copyBlocks(file, source, { whole: true }).map((b: { text: string }) => b.text);

/**
 * The wording check leaves these names out because no reader ever sees them. If one of these fails, a screen has started
 * to show them: take the name out of UNSEEN in scripts/gate/copy-text.mjs and register its sentences.
 */
describe("gate: words the wording check leaves out never reach a screen", () => {
  it("has a check below for every name left out", () => expect(UNSEEN).toHaveLength(7));

  it("$comment, in any data file", () => expect(readers(/\$comment/)).toEqual([]));

  it("evidenceMethod, in a feature's manifest", () => {
    expect(readers(/\bevidenceMethod\b/, /^features\/[^/]+\/manifest\.ts$/)).toEqual([]);
  });

  it("supports, beside a source in the three guides", () => {
    const data = ["features/ai-apps-compared/apps.ts", "features/monitoring-apps/tools.ts", "features/clean-up-whats-public/routes.ts"].filter((f) => existsSync(f));
    const near = code.filter(({ file, source }) => !data.includes(file)
      && (/^features\/(ai-apps-compared|monitoring-apps|clean-up-whats-public)\//.test(file)
        || /(ai-apps-compared\/apps|monitoring-apps\/tools|clean-up-whats-public\/routes)"/.test(source)));
    expect(near.filter(({ source }) => /\bsupports\b/.test(source)).map(({ file }) => file)).toEqual([]);
    for (const { file, source } of code.filter(({ file }) => file.startsWith("features/_kit/"))) {
      expect(source.replace(/^\s*supports\??: string;$/gm, "").match(/\.supports\b|\{[^}]*\bsupports\b[^}]*\}\s*[=)]/), file).toBeNull();
    }
  });

  it("search's hidden words", () => {
    const index = code.find(({ file }) => file === "features/library-search/index-source.ts")?.source ?? "";
    for (const line of index.split("\n").filter((l) => /\b(EVERYDAY|TWO_HOMES)\b/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l) && !/^const /.test(l))) {
      expect(line).toMatch(/const keywords = EVERYDAY\[entry\.href\];|keywords: TWO_HOMES \}/);
    }
    expect(readers(/\bkeywords\b/, /^features\/library-search\/(index-source|search)\.ts$/)).toEqual([]);
    expect(code.filter(({ file, source }) => file.startsWith("features/library-search/ui/") && /\.words\b|\bGROUPS\b/.test(source))).toEqual([]);
    expect(code.find(({ file }) => file === "features/library-search/search.ts")?.source ?? "").not.toMatch(/export (const|type) (GROUPS|HelpGroup)|export \{[^}]*GROUPS/);
  });

  it("a family update's hold reason, its second reader and what is wrong with it", () => {
    expect(readers(/\bentryProblems\b(?!\(raw\)\.length|\(raw: unknown\)| \} from)/)).toEqual([]);
    expect(code.filter(({ file, source }) => file.endsWith(".tsx") && /\blib\/changes\b/.test(source) && /\.(hold|reviewedBy)\b/.test(source)).map(({ file }) => file)).toEqual([]);
  });
});

describe("gate: what it still reads", () => {
  it("leaves a name out only in its own file, and still reads its neighbours", () => {
    const manifest = `export const manifest = { evidenceMethod: "We read each company's own help pages.", limitations: ["It can't see what your child deletes."] };`;
    expect(text("features/x/manifest.ts", manifest)).toEqual(["It can't see what your child deletes."]);
    expect(text("features/x/ui/manifest.ts", manifest)).toHaveLength(2);
    const tools = `const s = { supports: "What a parent can turn off.", label: "Set up a child's phone" };`;
    expect(text("features/monitoring-apps/tools.ts", tools)).toEqual(["Set up a child's phone"]);
    expect(text("features/monitoring-apps/ui/guide.tsx", tools)).toHaveLength(2);
    expect(text("content/x.json", `{"$comment": "One entry for each change.", "hold": "This line is for a reader."}`)).toEqual(["This line is for a reader."]);
    expect(text("lib/changes/check.ts", `function entryProblems() { p.push("each source needs a title"); } const shown = "This line is for a reader.";`)).toEqual(["This line is for a reader."]);
  });

  it("leaves out patterns and page selectors, but not brackets, slashes or questions in a sentence", () => {
    expect(text("lib/x.ts", 'const a = "(?:the )?(?:dark|bees)|a very big dog"; const b = `${a} (?: \\\\w+){0,4} by a man`; el.matches("a[href], button, input, select");')).toEqual([]);
    expect(text("lib/x.ts", 'const a = `Remove ${name.replace(/\\w+(?:x)/, "")} from the map?`; const b = "Tell " + name.replace(/\\d/g, "") + " before you start.";')).toEqual(["Remove …  from the map?", "Tell  …  before you start."]);
    expect(text("lib/x.ts", `const a = "Is it theirs (or yours)? Ask who/what it is for.";`)).toEqual(["Is it theirs (or yours)? Ask who/what it is for."]);
  });
});
