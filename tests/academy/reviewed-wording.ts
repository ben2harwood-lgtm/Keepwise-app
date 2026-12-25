import { existsSync, readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { splitEnding, splitPrompt } from "../../features/academy/sim/ui/text";
import { ADVANCED_TRACKS, advancedCopy } from "../../lib/academy/advanced";
import { TOPICS } from "../../lib/academy/practice-display";
import { MISSIONS, SIMULATIONS, itemPath, type Item } from "../../lib/academy/practice-library";
import { TRACKS, TRACK_IDS } from "../../lib/academy/tracks";

/** One page of the academy, the ages who see it and every line of its own wording. */
export interface Page { path: string; ages: readonly string[]; lines: string[] }

/** Fields that never reach the reader as words. */
const NOT_WORDS = new Set(["id", "kind", "outcome", "href", "pillar", "claim", "route", "band", "course"]);

function words(value: unknown, key = ""): string[] {
  if (typeof value === "string") return NOT_WORDS.has(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((entry) => words(entry, key));
  return value && typeof value === "object" ? Object.entries(value).flatMap(([name, entry]) => words(entry, name)) : [];
}

const SESSION_AGES: Record<string, readonly string[]> = {
  teens: ["13-14", "15-16", "17-18", "adults"], "ai-at-work": ["adults"], grandparent: ["adults"],
};

const card = ({ title, summary, who }: Item<unknown>) => [title, summary, who];
const notes = ({ aim, ifStuck, talk }: Item<unknown>) => [aim, ifStuck, ...talk];
const only = (parts: readonly (string | null | undefined)[]) => parts.filter((part): part is string => Boolean(part));

/** Practice stories and missions: the cards are on a list everyone sees, the rest only under the ages of the item. */
function practicePages(): Page[] {
  return [
    { path: "/library/academy/practice", ages: TRACK_IDS, lines: [...TOPICS.map(({ name }) => name), ...SIMULATIONS.flatMap(card)] },
    { path: "/library/academy/missions", ages: TRACK_IDS, lines: [...TOPICS.map(({ name }) => name), ...MISSIONS.flatMap(card)] },
    ...SIMULATIONS.flatMap((item) => item.tracks.map((track) => ({ path: itemPath("practice", track, item.slug), ages: [track], lines: only([
      ...card(item), ...notes(item), item.record.notice, ...item.record.content.helpRoutes.map(({ conditions }) => conditions),
      ...item.record.nodes.flatMap(({ prompt, feedback, outcome, choices }) => {
        const { recall, story } = splitPrompt(prompt);
        const { result, plan, next } = splitEnding(feedback ?? "");
        return [recall, story, ...(outcome === null ? [feedback] : [result, plan, next]), ...choices.flatMap(({ text, feedback: reply }) => [text, reply])];
      }),
    ]) }))),
    ...MISSIONS.flatMap((item) => item.tracks.map((track) => ({ path: itemPath("missions", track, item.slug), ages: [track], lines: only([
      ...card(item), ...notes(item), item.record.expectedOutput, item.record.safeStop, item.record.privacyBoundary,
      ...item.record.content.helpRoutes.map(({ conditions }) => conditions),
      ...item.record.steps.flatMap(({ instruction, alternative }) => [instruction, alternative]),
    ]) }))),
  ];
}

export function academyPages(): Page[] {
  return [
    ...practicePages(),
    ...TRACKS.flatMap((track) => [
      { path: `/library/academy/${track.id}`, ages: [track.id], lines: [...words({ ...track, activities: [] }), `Family course · AI, Fakes & What to Trust · ${track.course}`] },
      ...track.activities.map((activity) => ({ path: `/library/academy/${track.id}/${activity.id}`, ages: [track.id], lines: words(activity) })),
    ]),
    ...ADVANCED_TRACKS.flatMap((track) => [
      { path: `/library/advanced/${track.id}`, ages: SESSION_AGES[track.id], lines: [...words({ ...track, sessions: [] }), ...Object.values(advancedCopy)] },
      ...track.sessions.map((session) => ({ path: `/library/advanced/${track.id}/${session.id}`, ages: SESSION_AGES[track.id], lines: words(session) })),
    ]),
  ].map((page) => ({ ...page, lines: [...new Set(page.lines.map((line) => line.replace(/\s+/g, " ").trim()))] }));
}

/** Every line passed for an age group in docs/reviews/, word for word (rules: scripts/age-group-review.mjs). */
export function passedLines(folder = "docs/reviews"): Map<string, Set<string>> {
  const passed = new Map<string, Set<string>>();
  for (const file of existsSync(folder) ? readdirSync(folder) : []) {
    for (const line of readFileSync(`${folder}/${file}`, "utf8").split("\n")) {
      const found = /^- CLM-[\w-]+ approved for Academy ([\w, -]+): (.+)$/.exec(line);
      for (const age of found?.[1].split(", ") ?? []) passed.set(age, (passed.get(age) ?? new Set()).add(found![2]));
    }
  }
  return passed;
}

/** The lines on a page that some age who sees it has no review for. */
export const unreviewed = ({ ages, lines }: Page, passed: Map<string, Set<string>>) =>
  lines.filter((line) => !ages.every((age) => passed.get(age)?.has(line)));

/** Every word written straight into a component: text between tags, and quoted strings that read as words. */
export function componentWords(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = new Set<string>();
  const add = (text: string) => { const words = text.replace(/\s+/g, " ").trim(); if (/[A-Za-z]{2}/.test(words)) found.add(words); };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxAttribute(node) && !/^(aria-label|title|alt|placeholder|label)$/.test(node.name.getText())) return;
    if (ts.isJsxText(node)) add(node.text);
    else if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (/^[A-Z“].*[a-z]|[a-z] [a-z]/.test(node.text)) add(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...found];
}

/** The props a page gives the shared player, or null if it doesn't use it. */
export function componentProps(file: string, name = "SessionPlayer"): string[] | null {
  const tag = new RegExp(`<${name}\\s([^>]*(?:=>[^>]*)*)/>`).exec(readFileSync(file, "utf8"))?.[1];
  return tag === undefined ? null : [...tag.matchAll(/(\w+)=[{"]/g)].map((match) => match[1]).sort();
}
