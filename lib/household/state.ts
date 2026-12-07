/**
 * The household map: who is in the household, what each person uses, and which actions are done.
 *
 * Personal data rules (Tier 2; Children's Code):
 * - Kept in this browser only, inside the member slices record (lib/member/browser.ts). Nothing here is sent anywhere.
 * - Fixed choices only. No names, free text, dates of birth, schools, phone numbers or locations.
 * - A child is described by an age band, never an age or birthday.
 * - The reader accepts only the exact shape below and rejects the whole record otherwise.
 */
import { list, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import {
  ACCOUNTS, AGE_BANDS, AI_TOOLS, APPS, DEVICES, RELATIONS, RELATIONS_FOR, ROLES, SHARED, keys,
  type AccountId, type AgeBand, type AiToolId, type AppKey, type DeviceId, type Relation, type Role, type SharedId,
} from "./catalogue";

export const SLICE = "household-map";
export const MAX_PEOPLE = 8;
/** Enough for every action the largest supported household can generate, so a mark is never evicted. */
export const MAX_MARKS = 240;
export const MAX_CHECK_INS = 8;
/** The member slices record caps each slice at 8,000 characters (lib/member/state.ts); stay inside it. */
export const MAX_MAP_CHARS = 7800;

export type PersonId = `p${number}`;
/** Who can get this person back into their main account, or who they would call to check an urgent request. */
export type Link = PersonId | "self" | "outside" | "unsure";

export type Person = {
  id: PersonId;
  role: Role;
  relation?: Relation;
  ageBand?: AgeBand;
  /** The day the adult last confirmed a child's age band. Prompts a yearly "still right?" check. */
  bandOn?: string;
  devices: DeviceId[];
  apps: AppKey[];
  ai: AiToolId[];
  account: AccountId;
  recovery: Link;
  checksWith: Link;
};
/** One action's done mark, as the plan reads it. Stored grouped by day and version to keep the record small. */
export type Done = { key: string; day: string; v: number };
export type DoneGroup = { day: string; v: number; keys: string[] };
export type Later = { key: string; until: string };
export type LaterGroup = { until: string; keys: string[] };

export type HouseholdMap = {
  version: 1;
  madeOn: string;
  people: Person[];
  shared: SharedId[];
  done: DoneGroup[];
  later: LaterGroup[];
  /** Days a household check-in was finished, oldest first. */
  checkIns: string[];
};

export const isPersonId = (value: unknown): value is PersonId => typeof value === "string" && /^p(?:[1-9]|[1-9]\d)$/.test(value);
/** Household-wide action kinds, and kinds that belong to one person ("<kind>:<person>"). Keep in step with lib/household/plan.ts. */
export const HOUSEHOLD_ACTIONS = ["codeword", "firsthour", "router"] as const;
export const PERSON_ACTIONS = [
  "checks", "account", "recovery", "bank", "calls", "firsthour", "pact", "ai", "school", "phone", "tablet", "console", "schooldev", "aiadult",
] as const;
/** Only the fixed action grammar: a household kind, "<kind>:<person>", or "app:<person>:<app>". Never free text. */
export const isActionKey = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const [kind, person, app, ...rest] = value.split(":");
  if (rest.length) return false;
  if (person === undefined) return (HOUSEHOLD_ACTIONS as readonly string[]).includes(kind);
  if (!isPersonId(person)) return false;
  if (kind === "app") return app !== undefined && Object.prototype.hasOwnProperty.call(APPS, app);
  return app === undefined && (PERSON_ACTIONS as readonly string[]).includes(kind);
};
/** The person an action key belongs to, if any. */
export const keyPerson = (key: string): PersonId | null => (key.split(":")[1] as PersonId | undefined) ?? null;
const isLink = (value: unknown) => value === "self" || value === "outside" || value === "unsure" || isPersonId(value);

function readPerson(value: unknown): Person | null {
  const person = readRecord<Person>(value, {
    id: isPersonId,
    role: oneOf(keys(ROLES)),
    relation: oneOf(keys(RELATIONS)),
    ageBand: oneOf(AGE_BANDS),
    bandOn: validDay,
    devices: uniqueTextList(oneOf(keys(DEVICES)), keys(DEVICES).length),
    apps: uniqueTextList(oneOf(keys(APPS)), keys(APPS).length),
    ai: uniqueTextList(oneOf(keys(AI_TOOLS)), keys(AI_TOOLS).length),
    account: oneOf(keys(ACCOUNTS)),
    recovery: isLink,
    checksWith: isLink,
  }, ["relation", "ageBand", "bandOn"]);
  if (!person) return null;
  const child = person.role === "child";
  // A child has an age band and no relation; everyone else has no age band. Relations must fit the role.
  if (child !== (person.ageBand !== undefined) || child !== (person.bandOn !== undefined)) return null;
  if (person.relation !== undefined) {
    if (person.role === "you" || person.role === "child" || !RELATIONS_FOR[person.role].includes(person.relation)) return null;
  }
  if (person.recovery === "outside" || person.recovery === person.id || person.checksWith === "self" || person.checksWith === person.id) return null;
  return person;
}

/** The slice reader registered for the member record. Returns the canonical map or null. */
export function readHouseholdMap(value: unknown): HouseholdMap | null {
  const map = readRecord<HouseholdMap>(value, {
    version: oneOf([1]),
    madeOn: validDay,
    people: list((entry) => readPerson(entry) !== null, MAX_PEOPLE, 1),
    shared: uniqueTextList(oneOf(keys(SHARED)), keys(SHARED).length),
    done: list((entry) => readRecord<DoneGroup>(entry, {
      day: validDay, v: (v) => Number.isSafeInteger(v) && (v as number) >= 1 && (v as number) <= 99, keys: list(isActionKey, MAX_MARKS, 1),
    }) !== null, MAX_MARKS),
    later: list((entry) => readRecord<LaterGroup>(entry, { until: validDay, keys: list(isActionKey, MAX_MARKS, 1) }) !== null, MAX_MARKS),
    checkIns: list(validDay, MAX_CHECK_INS),
  });
  if (!map) return null;
  const ids = map.people.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) return null;
  if (map.people.filter(({ role }) => role === "you").length !== 1) return null;
  // Links point at someone on the map.
  if (map.people.some(({ recovery, checksWith }) => [recovery, checksWith].some((link) => isPersonId(link) && !ids.includes(link)))) return null;
  // Marks may only name people on the map.
  const doneKeys = map.done.flatMap(({ keys }) => keys);
  const laterKeys = map.later.flatMap(({ keys }) => keys);
  if ([...doneKeys, ...laterKeys].some((key) => { const p = keyPerson(key); return p !== null && !ids.includes(p); })) return null;
  // Each action has at most one done mark and one later mark; groups are distinct.
  if (new Set(doneKeys).size !== doneKeys.length || new Set(laterKeys).size !== laterKeys.length) return null;
  if (doneKeys.length > MAX_MARKS || laterKeys.length > MAX_MARKS) return null;
  if (new Set(map.done.map(({ day, v }) => `${day}/${v}`)).size !== map.done.length) return null;
  if (new Set(map.later.map(({ until }) => until)).size !== map.later.length) return null;
  if (map.checkIns.some((day, i) => i > 0 && day < map.checkIns[i - 1])) return null;
  return JSON.stringify(map).length <= MAX_MAP_CHARS ? map : null;
}

/* ---------- Building and changing the map (pure; the UI stores the result through useMember) ---------- */

export interface Draft {
  adults: Relation[];
  children: AgeBand[];
  older: Relation[];
}

const blank = (id: PersonId, role: Role): Person => ({
  id, role, devices: [], apps: [], ai: [], account: "unsure", recovery: "unsure", checksWith: "unsure",
});

/** Question 1: who is in the household. "You" is always first. */
export function startMap(draft: Draft, today: string): HouseholdMap {
  const people: Person[] = [blank("p1", "you")];
  const add = (person: Omit<Person, "id">) => {
    if (people.length < MAX_PEOPLE) people.push({ ...person, id: `p${people.length + 1}` as PersonId });
  };
  for (const relation of draft.adults) add({ ...blank("p0", "adult"), relation });
  for (const ageBand of draft.children) add({ ...blank("p0", "child"), ageBand, bandOn: today });
  for (const relation of draft.older) add({ ...blank("p0", "older"), relation });
  return { version: 1, madeOn: today, people, shared: [], done: [], later: [], checkIns: [] };
}

export function nextPersonId(map: HouseholdMap): PersonId | null {
  if (map.people.length >= MAX_PEOPLE) return null;
  for (let n = 1; n <= 99; n++) {
    const id = `p${n}` as PersonId;
    if (!map.people.some((person) => person.id === id)) return id;
  }
  return null;
}

export function addPerson(map: HouseholdMap, role: Exclude<Role, "you">, today: string, detail?: Relation | AgeBand): HouseholdMap {
  const id = nextPersonId(map);
  if (!id) return map;
  const person = blank(id, role);
  if (role === "child") Object.assign(person, { ageBand: (detail as AgeBand) ?? AGE_BANDS[0], bandOn: today });
  else person.relation = (detail as Relation) ?? RELATIONS_FOR[role][0];
  return { ...map, people: [...map.people, person] };
}

/** Removing someone also forgets their done actions and resets anyone who pointed at them. */
export function removePerson(map: HouseholdMap, id: PersonId): HouseholdMap {
  const target = map.people.find((person) => person.id === id);
  if (!target || target.role === "you") return map;
  const mine = (key: string) => keyPerson(key) === id;
  return {
    ...map,
    people: map.people.filter((person) => person.id !== id).map((person) => ({
      ...person,
      recovery: person.recovery === id ? "unsure" : person.recovery,
      checksWith: person.checksWith === id ? "unsure" : person.checksWith,
    })),
    done: dropKeys(map.done, mine),
    later: dropKeys(map.later, mine),
  };
}

export function updatePerson(map: HouseholdMap, id: PersonId, change: Partial<Omit<Person, "id" | "role">>): HouseholdMap {
  return { ...map, people: map.people.map((person) => person.id === id ? { ...person, ...change } : person) };
}

export function toggleIn<T extends string>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter((entry) => entry !== item) : [...items, item];
}

function dropKeys<G extends { keys: string[] }>(groups: readonly G[], drop: (key: string) => boolean): G[] {
  return groups.map((g) => ({ ...g, keys: g.keys.filter((k) => !drop(k)) })).filter((g) => g.keys.length > 0);
}

export function doneMarks(map: HouseholdMap): Done[] {
  return map.done.flatMap(({ day, v, keys }) => keys.map((key) => ({ key, day, v })));
}
export function laterMarks(map: HouseholdMap): Later[] {
  return map.later.flatMap(({ until, keys }) => keys.map((key) => ({ key, until })));
}

/** Mark an action done today. Marks are never evicted: the cap fits every action a full household can have. */
export function markDone(map: HouseholdMap, key: string, v: number, today: string): HouseholdMap {
  const done = dropKeys(map.done, (k) => k === key);
  const group = done.find((g) => g.day === today && g.v === v);
  return {
    ...map,
    done: group ? done.map((g) => g === group ? { ...g, keys: [...g.keys, key] } : g) : [...done, { day: today, v, keys: [key] }],
    later: dropKeys(map.later, (k) => k === key),
  };
}

export function undoDone(map: HouseholdMap, key: string): HouseholdMap {
  return { ...map, done: dropKeys(map.done, (k) => k === key) };
}

/** Set an action aside until a day (or bring it back with null). Past set-asides are dropped as new ones are made. */
export function setLater(map: HouseholdMap, key: string, until: string | null, today?: string): HouseholdMap {
  let later = dropKeys(map.later, (k) => k === key);
  if (today) later = later.filter((g) => g.until > today);
  if (!until) return { ...map, later };
  const group = later.find((g) => g.until === until);
  return { ...map, later: group ? later.map((g) => g === group ? { ...g, keys: [...g.keys, key] } : g) : [...later, { until, keys: [key] }] };
}

/** Drop done and later records for actions the plan no longer contains, so the record stays small. */
export function prune(map: HouseholdMap, liveKeys: ReadonlySet<string>): HouseholdMap {
  const done = dropKeys(map.done, (key) => !liveKeys.has(key));
  const later = dropKeys(map.later, (key) => !liveKeys.has(key));
  const count = (groups: readonly { keys: string[] }[]) => groups.reduce((n, g) => n + g.keys.length, 0);
  return count(done) === count(map.done) && count(later) === count(map.later) ? map : { ...map, done, later };
}

export const ROLE_ORDER: Record<Role, number> = { you: 0, adult: 1, child: 2, older: 3 };

/** A label with no name in it: "You", "Partner", "Child 2, 11 to 12", "Grandparent". */
export function personLabel(map: HouseholdMap, person: Person): string {
  if (person.role === "you") return "You";
  if (person.role === "child") {
    const children = map.people.filter(({ role }) => role === "child");
    const n = children.findIndex(({ id }) => id === person.id) + 1;
    return children.length > 1 ? `Child ${n}` : "Your child";
  }
  const label = RELATIONS[person.relation ?? (person.role === "older" ? "other-relative" : "other-adult")];
  const same = map.people.filter((other) => other.role === person.role && other.relation === person.relation);
  return same.length > 1 ? `${label} ${same.findIndex(({ id }) => id === person.id) + 1}` : label;
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The adult says a child's age band is still right; it is asked again in a year. */
export function confirmBand(map: HouseholdMap, id: PersonId, today: string): HouseholdMap {
  return { ...map, people: map.people.map((p) => p.id === id && p.role === "child" ? { ...p, bandOn: today } : p) };
}
