export type SearchKind = "guide" | "lesson" | "tool";

export type SearchEntry = {
  id: string;
  kind: SearchKind;
  title: string;
  href: string;
  context?: string;
  terms: string[];
};

export const MAX_QUERY_CHARS = 100;
const RESULT_LIMIT = 15;

function words(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-GB").match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function searchLibrary(entries: readonly SearchEntry[], query: string, kind?: SearchKind) {
  const tokens = [...new Set(words(query.slice(0, MAX_QUERY_CHARS)))].slice(0, 12);
  if (!tokens.length) return [];

  const phrase = tokens.join(" ");
  const matches = entries.flatMap((entry) => {
    if (kind && entry.kind !== kind) return [];
    const title = words(entry.title).join(" ");
    const haystack = [title, ...entry.terms.flatMap(words), ...words(entry.context ?? "")].join(" ");
    if (!tokens.every((token) => haystack.includes(token))) return [];
    const rank = title === phrase ? 3 : title.startsWith(phrase) ? 2 : tokens.every((token) => title.includes(token)) ? 1 : 0;
    return [{ entry, rank }];
  });
  matches.sort((a, b) => b.rank - a.rank || a.entry.title.localeCompare(b.entry.title, "en-GB"));
  return matches.slice(0, RESULT_LIMIT).map(({ entry }) => entry);
}
