/**
 * Which changes affect this household. Runs in the browser only: every member is sent the same list, and the map
 * never leaves the browser to be matched.
 */
import { AGE_BAND_LABELS, AI_TOOLS, ACCOUNTS, APP_LABELS, DEVICES, SHARED } from "../household/catalogue";
import type { HouseholdMap, Person, PersonId } from "../household/state";
import type { Affects, FamilyChange, Use } from "./types";

const LABELS: Record<string, Record<string, string>> = { app: APP_LABELS, ai: AI_TOOLS, device: DEVICES, shared: SHARED, account: ACCOUNTS };
export const useLabel = (use: Use) => { const [kind, id] = use.split(":"); return LABELS[kind][id]; };

function personUses(person: Person, use: Use): boolean {
  const [kind, id] = use.split(":");
  const has = { app: person.apps, ai: person.ai, device: person.devices, account: [person.account] }[kind] as readonly string[] | undefined;
  return has?.includes(id) ?? false;
}

/** Who a change is shown to, in words, for the person approving it. Not shown to members. */
export function audienceLine({ who, ages, uses }: Affects): string {
  return `Shown first to homes with ${who === "children" ? "a child" : "anyone"}${ages ? ` aged ${ages.map((a) => AGE_BAND_LABELS[a]).join(" or ")}` : ""}${uses ? ` who uses ${uses.map(useLabel).join(" or ")}` : ""}`;
}

/** One person it affects and why, or the home itself (person null) for something everyone shares. */
export interface Reason { person: PersonId | null; because: string[] }

export function reasons({ who, ages, uses }: Affects, map: HouseholdMap): Reason[] {
  const people = map.people.filter((p) => (who === "anyone" || p.role === "child") && (!ages || (p.ageBand && ages.includes(p.ageBand))));
  if (!people.length) return [];
  if (!uses) return people.map((p) => ({ person: p.id, because: ages && p.ageBand ? [`age ${AGE_BAND_LABELS[p.ageBand]}`] : [] }));
  const found: Reason[] = people.flatMap((p) => {
    const because = uses.filter((use) => personUses(p, use)).map(useLabel);
    return because.length ? [{ person: p.id, because }] : [];
  });
  const shared = uses.filter((use) => use.startsWith("shared:") && (map.shared as string[]).includes(use.slice(7))).map(useLabel);
  return shared.length ? [...found, { person: null, because: shared }] : found;
}

/** Changes that affect this household, then everything else. A wrong or half-finished map never hides a change. */
export function sortForHousehold(changes: readonly FamilyChange[], map: HouseholdMap) {
  const yours: { change: FamilyChange; why: Reason[] }[] = [];
  const others: FamilyChange[] = [];
  for (const change of changes) {
    const why = reasons(change.affects, map);
    if (why.length) yours.push({ change, why }); else others.push(change);
  }
  return { yours, others };
}
