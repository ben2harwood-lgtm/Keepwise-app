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

/** The approved help pages. Titles only: this tool adds no advice of its own. */
export const EMERGENCY = { id: "help:emergency", kind: "help", title: "Find official help", href: "/emergency" } as const;
export const FIRST_HOUR = { id: "help:first-hour", kind: "help", title: "The first hour after a scam", href: "/first-hour" } as const;

export type SearchResult = Omit<SearchEntry, "kind" | "terms"> & { kind: SearchKind | "help" };

const set = (text: string) => new Set(text.split(" "));
/** Words that put both help pages first. */
const DANGER = set("abuse abused blackmail blackmailed blackmailing bullied bullies bully bullying cyberbullying emergency fraud groomed grooming hack hacked hacker hacking naked nude nudes police scam scammed scammer scamming scams sextortion stolen lost stranger threat threaten threatened threatening threats");
/** Words about harm to a person: the official help page only, as the first hour is about scams. */
const URGENT = set("danger predator paedophile suicide suicidal selfharm harm harming urgent");
/** Words that say nothing about the subject. A query made only of these is still searched as typed. */
const STOP = set("a about after all am an and any are as at be been being but by can child children could daughter did do does for from get gets getting got had has have he help her him his how i if im in is it its just kid kids may me might my need needs no not of on or our out please she should so some someone somebody son that the their them then there they this to too up us was we were what when where which who why will with would you your");

function words(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-GB").match(/[\p{L}\p{N}]+/gu) ?? [];
}

const haystacks = new WeakMap<SearchEntry, { title: string; all: string[] }>();
function read(entry: SearchEntry) {
  let row = haystacks.get(entry);
  if (!row) {
    const title = words(entry.title);
    row = { title: title.join(" "), all: [...title, ...entry.terms.flatMap(words), ...words(entry.context ?? "")] };
    haystacks.set(entry, row);
  }
  return row;
}

/** True when one missed, added, changed or swapped letter turns one word into the other. */
function oneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1);
}

/** Short words must match whole ("qr", "ai"); longer ones may be the start of a word. */
const hits = (word: string, token: string) => word === token || (token.length >= 3 && word.startsWith(token));

/** The words to look for. A word that matches nothing known is read as the known words one typo away. */
function readings(token: string, vocabulary: ReadonlySet<string>): string[] {
  const forms = token.length > 3 && token.endsWith("s") ? [token, token.slice(0, -1)] : [token];
  const known = [...vocabulary];
  if (token.length < 4 || known.some((word) => forms.some((form) => hits(word, form)))) return forms;
  // A short danger word is never guessed: "loot" is not "lost".
  return [...forms, ...known.filter((word) => word.length >= (DANGER.has(word) || URGENT.has(word) ? 5 : 3) && oneEditApart(token, word))];
}

export function searchLibrary(entries: readonly SearchEntry[], query: string, kind?: SearchKind): SearchResult[] {
  const typed = [...new Set(words(query.slice(0, MAX_QUERY_CHARS)))];
  const meaningful = typed.filter((word) => !STOP.has(word));
  const tokens = (meaningful.length ? meaningful : typed).slice(0, 12);
  if (!tokens.length) return [];

  const vocabulary = new Set([...DANGER, ...URGENT, ...entries.flatMap((entry) => read(entry).all)]);
  const wanted = tokens.map((token) => readings(token, vocabulary));
  const danger = wanted.some((forms) => forms.some((form) => DANGER.has(form)));
  const urgent = danger || wanted.some((forms) => forms.some((form) => URGENT.has(form)));

  const phrase = typed.join(" ");
  const matches = entries.flatMap((entry) => {
    if (kind && entry.kind !== kind) return [];
    const { title, all } = read(entry);
    const inTitle = title.split(" ");
    const count = wanted.filter((forms) => forms.some((form) => all.some((word) => hits(word, form)))).length;
    if (!count) return [];
    const titled = wanted.filter((forms) => forms.some((form) => inTitle.some((word) => hits(word, form)))).length;
    const rank = title === phrase ? 2 : title.startsWith(phrase) ? 1 : 0;
    return [{ entry, count, rank, titled }];
  });
  matches.sort((a, b) => b.count - a.count || b.rank - a.rank || b.titled - a.titled
    || a.entry.title.localeCompare(b.entry.title, "en-GB"));
  // Help pages come first, whatever the filter says.
  const help: SearchResult[] = danger ? [EMERGENCY, FIRST_HOUR] : urgent ? [EMERGENCY] : [];
  return [...help, ...matches.slice(0, RESULT_LIMIT - help.length).map(({ entry }) => entry)];
}
