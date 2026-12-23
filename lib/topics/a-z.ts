import { AREAS } from "./areas";
import { areaFor, getPlatformEntries } from "./platforms";
import { guidesForArea } from "../guides";

/**
 * The A–Z "everything we cover" index (brief KW-AG-103): every area, every area item that has its own page (apps come
 * from the platform guides instead) and every platform entry page. Labels come only from lib/topics/areas.ts and the guides' titles.
 */
export interface AZEntry {
  label: string;
  href: string;
  area: string;
}

export interface AZGroup {
  letter: string;
  entries: AZEntry[];
}

const APPS_AREA = "apps-games-and-social";

/** Sort key: case-insensitive, without leading quote marks or a leading "A " or "The ". */
export function sortKey(label: string): string {
  return label
    .replace(/^["'“”‘’]+/, "")
    .replace(/^(?:a|the)\s+/i, "")
    .replace(/^["'“”‘’]+/, "")
    .toLowerCase();
}

/** Natural order, so "Ages 5 to 10" comes before "Ages 11 to 12". */
export function compareKeys(a: string, b: string): number {
  return a.localeCompare(b, "en-GB", { numeric: true });
}

export function getAZEntries(): AZEntry[] {
  // Each guide shows the area it sits in (device guides in Devices and home network, AI chatbots in AI).
  const platforms: AZEntry[] = getPlatformEntries().map((p) => ({ label: p.name, href: `/apps/${p.slug}`, area: areaFor(p).name }));
  const fromAreas: AZEntry[] = AREAS.flatMap((a) => [
    { label: a.name, href: `/topics/${a.slug}`, area: a.name },
    // An item is listed only where it opens its own page: the area's link for it, or a free guide in the area whose
    // title names it (red-team 18 Dec 2026: bare topic words such as "Doxxing" led to a page with nothing on them).
    ...(a.slug === APPS_AREA ? [] : a.items.flatMap((item) => {
      const href = a.links?.[item] ?? guidesForArea(a.slug).find((g) => g.title.toLowerCase().includes(item.toLowerCase()))?.slug;
      if (!href) return [];
      return [{ label: item, href: href.startsWith("/") ? href : `/guides/${href}`, area: a.name }];
    })),
  ]);

  // Drop exact duplicate labels, keeping the /apps/ page where there is one.
  const byLabel = new Map<string, AZEntry>();
  for (const e of [...platforms, ...fromAreas]) if (!byLabel.has(e.label)) byLabel.set(e.label, e);

  return [...byLabel.values()].sort(
    (x, y) => compareKeys(sortKey(x.label), sortKey(y.label)) || x.label.localeCompare(y.label, "en-GB"),
  );
}

/** The letter an entry files under: A–Z, or "#" for anything starting with a digit or symbol. */
export function letterFor(label: string): string {
  const first = sortKey(label).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}

/** Entries grouped by letter, "#" first, then A–Z; each group keeps the input order. */
export function groupByLetter(entries: AZEntry[]): AZGroup[] {
  const groups = new Map<string, AZEntry[]>();
  for (const e of entries) {
    const letter = letterFor(e.label);
    groups.set(letter, [...(groups.get(letter) ?? []), e]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b)))
    .map(([letter, list]) => ({ letter, entries: list }));
}
