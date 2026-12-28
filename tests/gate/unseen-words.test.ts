import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copyBlocks, UNSEEN } from "../../scripts/gate/copy-text.mjs";

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name).split("\\").join("/")]);
const code = ["app", "components", "features", "lib"].flatMap(walk).filter((f) => /\.(ts|tsx|mjs)$/.test(f))
  .map((file) => ({ file, source: readFileSync(file, "utf8") }));
type Allowed = [file: RegExp, line: RegExp];
/** Lines of code, not comments, that mention a name in a place not listed as allowed. */
const mentions = (name: RegExp, allowed: Allowed[], scope = /^/) => code.filter(({ file }) => scope.test(file)).flatMap(({ file, source }) => source
  .replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).filter((l) => !l.startsWith("//") && name.test(l))
  .filter((l) => !allowed.some(([f, line]) => f.test(file) && line.test(l))).map((l) => `${file}: ${l.slice(0, 120)}`));
const text = (file: string, source: string) => copyBlocks(file, source, { whole: true }).map((b: { text: string }) => b.text);

/**
 * The wording check leaves these names out because no reader ever sees them. If one of these fails, a screen has started
 * to show them: take the name out of UNSEEN in scripts/gate/copy-text.mjs and register its sentences.
 */
describe("gate: words the wording check leaves out never reach a screen", () => {
  it("has a check below for every name left out", () => expect(UNSEEN).toHaveLength(8));

  it("$comment, in any data file", () => expect(mentions(/\$comment/, [])).toEqual([]));

  it("evidenceMethod, in a feature's manifest", () => {
    expect(mentions(/\bevidenceMethod\b/, [[/^features\/[^/]+\/manifest\.ts$/, /^evidenceMethod:( "|$)/]])).toEqual([]);
    expect(mentions(/(Object\.(values|entries)\(|\.\.\.)\s*(capability\.)?manifest\b|manifest\[/, [], /^(app\/library\/x|features\/_)/)).toEqual([]);
  });

  it("supports, beside a source in the three guides", () => {
    const data = /^features\/(ai-apps-compared\/apps|monitoring-apps\/tools|clean-up-whats-public\/routes)\.ts$/;
    const scope = /^features\/(ai-apps-compared|monitoring-apps|clean-up-whats-public|_kit)\//;
    expect(mentions(/\bsupports\b/, [[data, /^(\{.*)?(".*, )?supports: "[^"]*"/], [/^features\/_kit\/checked\.tsx$/, /^supports: string;$/], [/^features\/_kit\/result\.tsx$/, /^next: "/]], scope)).toEqual([]);
    expect(mentions(/(Object\.(values|entries)\(|\.\.\.)\s*sources\b/, [], scope)).toEqual([]);
    const importers = code.filter(({ file, source }) => !scope.test(file) && /(ai-apps-compared\/apps|monitoring-apps\/tools|clean-up-whats-public\/routes)"/.test(source));
    expect(importers.filter(({ source }) => /\bsources\b/.test(source)).map(({ file }) => file)).toEqual([]);
  });

  it("search's hidden words", () => {
    const index = /^features\/library-search\/index-source\.ts$/;
    const search = /^features\/library-search\/search\.ts$/;
    expect(mentions(/\b(EVERYDAY|TWO_HOMES|GROUPS|keywords)\b|\b(group|g|help|entry)\.words\b|\{ words\b|[\w)]\.chosen\b/, [
      [index, /^const (EVERYDAY: Record<string, string> = \{|TWO_HOMES = "[^"]*";|keywords = EVERYDAY\[entry\.href\];)$/],
      [index, /^if \(brief && .*\) return \{ \.\.\.entry, keywords: TWO_HOMES \};$/],
      [index, /^return keywords \? \{ \.\.\.entry, keywords \} : entry;$/],
      [search, /^keywords\?: string;$/],
      [search, /^export type SearchResult = Omit<SearchEntry, "kind" \| "terms" \| "keywords"> /],
      [search, /^const GROUPS: readonly HelpGroup\[\] = \[$/],
      [search, /^const chosen = words\(entry\.keywords \?\? ""\);$/],
      [search, /^const GROUP_WORDS = GROUPS\.map\(\(group\) => group\.words\.split\(", "\)/],
      [search, /^return GROUPS\.filter\(\(_, index\) => GROUP_WORDS\[index\]\.some/],
    ], /^features\/library-search\//)).toEqual([]);
    expect(mentions(/\bkeywords\b/, [], /^(app|components|lib)\//)).toEqual([]);
    expect(mentions(/\bwords\b/, [], /^features\/library-search\/ui\//)).toEqual([]);
  });

  it("a family update's hold reason, its second reader and what is wrong with it", () => {
    const check = /^lib\/changes\/check\.ts$/;
    const published = /^lib\/changes\/published\.ts$/;
    expect(mentions(/\bentryProblems\b/, [[check, /^export function entryProblems\(/], [published, /^import \{ entryProblems \} from "\.\/check";$|^if \(entryProblems\(raw\)\.length\) return false;$/]])).toEqual([]);
    expect(mentions(/\b(hold|reviewedBy)\b/, [[check, /^if \(/], [/^lib\/changes\/types\.ts$/, /^(reviewedBy|hold\?): string;$/],
      [published, /^return !entry\.withdrawnOn && !entry\.hold && |^&& entry\.reviewedBy\.trim\(\) !== "" && entry\.reviewedBy !== entry\.checkedBy && /]],
    /^(lib\/changes|components\/changes|app\/library\/whats-changing)\/|^app\/library\/page\.tsx$/)).toEqual([]);
    expect(mentions(/changes\/log\.json/, [[published, /^import log from /]])).toEqual([]);
  });

  it("the sentence our own provider record must hold", () => {
    expect(mentions(/\brunSentence\b/, [[/^lib\/privacy-verification\.ts$/, /^export const runSentence = |^if \(field === "accountRetention" && .* === runSentence\(record\.databaseProject\)\)\) return false;$/]])).toEqual([]);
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
    expect(text("lib/search/worry.ts", 'const a = "(?:the )?(?:dark|bees)|a very big dog"; const b = `${a} (?: \\\\w+){0,4} by a man`; el.matches("a[href], button, input, select");')).toEqual([]);
    expect(text("lib/search/worry.ts", 'const a = `Remove ${name.replace(/\\w+(?:x)/, "")} from the map?`; const b = "Tell " + name.replace(/\\d/g, "") + " before you start.";')).toEqual(["Remove …  from the map?", "Tell  …  before you start."]);
    expect(text("lib/x.ts", 'const a = "Open C:\\\\Users\\\\sam\\\\downloads and delete it."; const b = matches("Ask your child to show you.");')).toHaveLength(2);
    expect(text("features/library-search/search.ts", `const words = () => "This line is for a reader.";`)).toEqual(["This line is for a reader."]);
    expect(text("lib/x.ts", `const a = "Is it theirs (or yours)? Ask who/what it is for.";`)).toEqual(["Is it theirs (or yours)? Ask who/what it is for."]);
  });
});
