import { validDay } from "../../contracts/primitives";
import { getGuides, type Guide } from "../guides";

/**
 * KW166 freshness view (Team 10 Trust and sources). Each kind of guide has a window: the most days that may pass
 * between real checks against its official sources before it is due a recheck. "Checked" means a person or agent
 * opened the listed official pages and compared every step, not that the file was edited.
 *
 * Windows (Team 10 decision, 7 Dec 2026; family guides capped at 90 by the 10/10 standard U11, Astra round 6 B4):
 * app and device menus and scam patterns move often, so 90 days; AI apps change fastest, so 60; family guides 90.
 */
export const FRESHNESS_DAYS: Record<string, number> = {
  "Setup guide": 90,
  "Scam guide": 90,
  "AI guide": 60,
  "Family guide": 90,
};
export const DEFAULT_FRESHNESS_DAYS = 90;

export type FreshnessState = "in-window" | "due" | "unknown";

export interface GuideFreshness {
  slug: string;
  title: string;
  kind: string;
  checkedOn: string | null;
  windowDays: number;
  dueOn: string | null;
  state: FreshnessState;
}

const DAY_MS = 86_400_000;

function parseDay(iso: string): number | null {
  // Date.parse rolls 30 February over into March, so check the day exists first.
  if (!validDay(iso)) return null;
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(t) ? null : t;
}

function isoDay(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

export function windowFor(kind: string): number {
  return FRESHNESS_DAYS[kind] ?? DEFAULT_FRESHNESS_DAYS;
}

/**
 * Freshness counts only a recorded full source check (`sourcesCheckedOn`). An edit date or a single dated link
 * never stands in for it: with none recorded the state is "unknown" (Astra round 5, B7).
 */
export function guideFreshness(guide: Pick<Guide, "slug" | "title" | "kind" | "sourcesCheckedOn">, today: string): GuideFreshness {
  const windowDays = windowFor(guide.kind);
  const checked = guide.sourcesCheckedOn ? parseDay(guide.sourcesCheckedOn) : null;
  const now = parseDay(today);
  // A check dated in the future is not a recorded check.
  if (checked === null || now === null || checked > now) {
    return { slug: guide.slug, title: guide.title, kind: guide.kind, checkedOn: null, windowDays, dueOn: null, state: "unknown" };
  }
  const due = checked + windowDays * DAY_MS;
  return {
    slug: guide.slug,
    title: guide.title,
    kind: guide.kind,
    checkedOn: isoDay(checked),
    windowDays,
    dueOn: isoDay(due),
    state: now <= due ? "in-window" : "due",
  };
}

export interface FreshnessSummary {
  today: string;
  total: number;
  inWindow: number;
  due: number;
  unknown: number;
  guides: GuideFreshness[];
}

/** Every public guide's freshness on `today` (YYYY-MM-DD), due ones first, then by due date. */
export function freshnessSummary(today: string, guides = getGuides()): FreshnessSummary {
  const rank: Record<FreshnessState, number> = { due: 0, unknown: 1, "in-window": 2 };
  const list = guides
    .map((g) => guideFreshness(g, today))
    .sort((a, b) => rank[a.state] - rank[b.state] || (a.dueOn ?? "").localeCompare(b.dueOn ?? "") || a.title.localeCompare(b.title));
  const count = (state: FreshnessState) => list.filter((g) => g.state === state).length;
  return { today, total: list.length, inWindow: count("in-window"), due: count("due"), unknown: count("unknown"), guides: list };
}
