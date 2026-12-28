/**
 * The household map: who is in the household, what each person uses, and which actions are done.
 *
 * Personal data rules (Tier 2; Children's Code):
 * - Saved in the browser. Backups and encrypted sharing use portableMap to omit private legacy choices.
 * - Fixed choices only. No names, free text, dates of birth, schools, phone numbers or locations.
 * - A child is described by an age band, never an age or birthday.
 * - The reader accepts only the exact shape below and rejects the whole record otherwise.
 */
import { list, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import {
  CONSOLES, PHONES, ACCOUNTS, type Homes, SCHOOL_AI, SCHOOL_DEVICE_HOME, SPEND_RULES, AGE_BANDS, AI_TOOLS, APPS, AWAY_TIMES, CHARGE_PLACES, DEVICES, FREE_PLACES, MAX_TRUSTED, MODES, MORNING_TIMES, RELATIONS, RELATIONS_FOR, ROLES, SHARED, TRUSTED_OUTSIDE, isMobile, keys,
  type AccountId, type SchoolAi, type SchoolDeviceHome, type SpendRule, type AwayTime, type FreePlace, type Mode, type MorningTime, type TrustedOutside, type AgeBand, type AiToolId, type AppKey, type DeviceId, type Mobile, type NewPhone, type Relation, type Role, type SharedId,
} from "./catalogue";
import { DESIGN_CHANGES, type DesignChanges } from "./design-changes";

export const SLICE = "household-map";
export const MAX_PEOPLE = 8;
/** Enough for every action the largest supported household can generate, so a mark is never evicted. */
export const MAX_MARKS = 240;
export const MAX_CHECK_INS = 8;
/** The household record keeps the most recent decisions only. */
export const MAX_LOG = 20;
/** The member slices record caps each slice at 8,000 characters (lib/member/state.ts); stay inside it. */
export const MAX_MAP_CHARS = 7800;

export type PersonId = `p${number}`;
/** Who can get this person back into their main account, or who they would call to check an urgent request. */
export type Link = PersonId | "self" | "outside" | "unsure";

/**
 * Legacy individual routine fields are readable for recovery. New schedules are household-wide.
 * What the family agreed, never what a phone reported: KeepWise doesn't read or change device settings.
 */
export type Routine = { weekend?: AwayTime; holiday?: AwayTime; morning?: MorningTime };
const ROUTINE_KEYS = ["weekend", "holiday", "morning"] as const;

/** Someone a child goes to: an adult or older relative on the map, or a fixed choice outside it. */
export type Trusted = PersonId | TrustedOutside;

export type Person = {
  id: PersonId;
  role: Role;
  relation?: Relation;
  ageBand?: AgeBand;
  /** The day the adult last confirmed a child's age band. Prompts a yearly "still right?" check. */
  bandOn?: string;
  /** Local day of the most recent phone replacement, never a completion mark. */
  swapped?: string;
  charge?: keyof typeof CHARGE_PLACES;
  away?: typeof AWAY_TIMES[number];
  /** Weekend, holiday and school-morning times. Absent until one is chosen; never an empty object. */
  routine?: Routine;
  /** Private legacy list. Never displayed, synchronised or included in downloads. */
  trusted?: Trusted[];
  /** Children only, each absent until chosen: what the school allows for AI and homework, */
  schoolAi?: SchoolAi;
  /** whether a school device comes home, */
  schoolHome?: SchoolDeviceHome;
  /** and the household's in-app spending rule. Fixed choices; an allowance is a band, never an amount typed in. */
  spend?: SpendRule;
  /** A child who also spends time in another home. Absent means one home; only "two" is stored. Children only. */
  homes?: "two";
  devices: DeviceId[];
  apps: AppKey[];
  ai: AiToolId[];
  account: AccountId;
  recovery: Link;
  checksWith: Link;
  /**
   * A random tag given when someone is added after the map was made, so two browsers that each add someone with
   * the same first free id can tell different people apart (and the same person apart from an edited copy) when
   * the shared plan is merged. Not shown, not personal; people from the first questions have none,
   * except the adult who made the plan: theirs is made with it, so it also tells one plan from another (check-in-ticks.ts).
   */
  k?: string;
};
/** One action's done mark, set-aside and owner, as the plan reads them. */
export type Done = { key: string; day: string; v: number };
export type Later = { key: string; until: string };
export type Owner = { key: string; owner: PersonId };

/**
 * Marks, keyed by action: "<day>/<version>" when done, ">"<day> when set aside until a day, "@<person>" when an
 * adult has taken it on, or any of them together in that order ("2026-12-07/1>2027-01-04@p2").
 * On the same day, /1 (done) precedes /r (phone replaced), then /1r (checked again, version 1).
 * A second replacement uses /r2, then /1r2. One digit per check keeps even the largest
 * fully assigned and deferred household inside the slice limit. The count resets daily.
 */
export type Marks = Record<string, string>;
const MARK = /^(?:(\d{4}-\d{2}-\d{2})\/([1-9]\d?)?(r[2-9]?)?)?(?:>(\d{4}-\d{2}-\d{2}))?(?:@(p[1-9]\d?))?$/;

/**
 * The household record: "<day> <what> <action>" or "<day> own <action> <person>". What the adult marked or decided,
 * never what KeepWise observed. Fixed grammar only: no free text.
 */
export type LogWhat = "done" | "later" | "own" | "free";
export type LogEntry = { day: string; what: LogWhat; key: string; person?: PersonId };
const LOG = /^(\d{4}-\d{2}-\d{2}) (done|later|own|free) (\S+)(?: (p[1-9]\d?))?$/;

/** The "household-map" slice: people and what they use. */
export type StoredMap = {
  version: 1;
  madeOn: string;
  people: Person[];
  shared: SharedId[];
  /** Days a household check-in was finished, oldest first. */
  checkIns: string[];
  /** The household record, oldest first (see LogEntry). */
  log?: string[];
  /** Which set of phone times applies now. Absent means term time. */
  mode?: Mode;
  times?: Routine & { school?: AwayTime };
  /** Places and times the household agrees are phone-free. Absent until one is chosen; never empty. */
  free?: FreePlace[];
};
/** The "household-marks" slice: done and set-aside marks, kept apart so each slice has room to grow. */
export type StoredMarks = { version: 1; marks: Marks };
/** The household as the screens use it: the map with its marks. */
export type HouseholdMap = StoredMap & { marks: Marks };
export const MARKS_SLICE = "household-marks";

export const isPersonId = (value: unknown): value is PersonId => typeof value === "string" && /^p(?:[1-9]|[1-9]\d)$/.test(value);
/** Household-wide action kinds, and kinds that belong to one person ("<kind>:<person>"). Keep in step with lib/household/plan.ts. */
export const HOUSEHOLD_ACTIONS = ["codeword", "firsthour", "router"] as const;
export const PERSON_ACTIONS = [
  "checks", "account", "recovery", "twostep", "bank", "calls", "practised", "firsthour", "agreement", "pact", "ai", "school", "phone", "bedtime", "tablet", "console", "schooldev", "aiadult",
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
/** A phone replacement invalidates these checks for this person only. */
export function deviceCheckPerson(key: string) {
  const [kind, id] = key.split(":");
  return ["phone", "tablet", "console", "app", "schooldev", "downtime", "bedtime"].includes(kind) ? id : undefined;
}
function readRoutine(value: unknown): value is Routine {
  const routine = readRecord<Routine>(value, {
    weekend: oneOf(AWAY_TIMES),
    holiday: oneOf(AWAY_TIMES),
    morning: oneOf(MORNING_TIMES),
  }, ROUTINE_KEYS);
  return routine !== null && Object.keys(routine).length > 0;
}

const isLink = (value: unknown) => value === "self" || value === "outside" || value === "unsure" || isPersonId(value);

function readPerson(value: unknown): Person | null {
  const person = readRecord<Person>(value, {
    id: isPersonId,
    role: oneOf(keys(ROLES)),
    relation: oneOf(keys(RELATIONS)),
    ageBand: oneOf(AGE_BANDS),
    bandOn: validDay,
    swapped: validDay,
    charge: oneOf(keys(CHARGE_PLACES)),
    away: oneOf(AWAY_TIMES),
    routine: readRoutine,
    trusted: uniqueTextList((t) => typeof t === "string" && (isPersonId(t) || Object.prototype.hasOwnProperty.call(TRUSTED_OUTSIDE, t)), MAX_TRUSTED, 1),
    devices: uniqueTextList(oneOf(keys(DEVICES)), keys(DEVICES).length),
    apps: uniqueTextList(oneOf(keys(APPS)), keys(APPS).length),
    ai: uniqueTextList(oneOf(keys(AI_TOOLS)), keys(AI_TOOLS).length),
    account: oneOf(keys(ACCOUNTS)),
    recovery: isLink,
    checksWith: isLink,
    homes: oneOf(["two"]),
    k: (value: unknown) => typeof value === "string" && /^[a-z0-9]{8}$/.test(value),
    schoolAi: oneOf(keys(SCHOOL_AI)),
    schoolHome: oneOf(keys(SCHOOL_DEVICE_HOME)),
    spend: oneOf(keys(SPEND_RULES)),
  }, ["relation", "ageBand", "bandOn", "swapped", "charge", "away", "routine", "trusted", "homes", "k", "schoolAi", "schoolHome", "spend"]);
  if (!person) return null;
  const child = person.role === "child";
  // A child has an age band and no relation; everyone else has no age band. Relations must fit the role.
  if (child !== (person.ageBand !== undefined) || child !== (person.bandOn !== undefined)) return null;
  if (person.relation !== undefined) {
    if (person.role === "you" || person.role === "child" || !RELATIONS_FOR[person.role].includes(person.relation)) return null;
  }
  if (person.trusted !== undefined && (!child || person.trusted.includes(person.id))) return null;
  // School and spending rules belong to a child only.
  if (!child && (person.schoolAi !== undefined || person.schoolHome !== undefined || person.spend !== undefined)) return null;
  if (person.homes !== undefined && !child) return null;
  if (person.recovery === "outside" || person.recovery === person.id || person.checksWith === "self" || person.checksWith === person.id) return null;
  return person;
}

/**
 * Sharing's own note in the member record: the id of the last shared-plan result written into this browser's plan.
 * Written in the same storage write as the plan, so a retry knows that write is done. No personal data.
 */
export const SYNC_SLICE = "household-sync";
export type StoredSync = { version: 1; applied: string };
export function readHouseholdSync(value: unknown): StoredSync | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const entry = value as Record<string, unknown>;
  if (Object.keys(entry).sort().join() !== "applied,version" || entry.version !== 1) return null;
  return typeof entry.applied === "string" && /^[a-z0-9.]{1,40}$/.test(entry.applied) ? { version: 1, applied: entry.applied } : null;
}

/** The slice reader registered for the member record. Returns the canonical map or null. */
export function readHouseholdMap(value: unknown): StoredMap | null {
  const map = readRecord<StoredMap>(value, {
    version: oneOf([1]),
    madeOn: validDay,
    people: list((entry) => readPerson(entry) !== null, MAX_PEOPLE, 1),
    shared: uniqueTextList(oneOf(keys(SHARED)), keys(SHARED).length),
    checkIns: list(validDay, MAX_CHECK_INS),
    log: list((entry) => readLogEntry(entry) !== null, MAX_LOG),
    times: value => {
      const times = readRecord<NonNullable<StoredMap["times"]>>(value, {
        school: oneOf(AWAY_TIMES), weekend: oneOf(AWAY_TIMES), holiday: oneOf(AWAY_TIMES), morning: oneOf(MORNING_TIMES),
      }, ["school", ...ROUTINE_KEYS]);
      return times !== null && Object.keys(times).length > 0;
    },
    mode: oneOf(keys(MODES)),
    free: uniqueTextList(oneOf(keys(FREE_PLACES)), keys(FREE_PLACES).length, 1),
  }, ["log", "mode", "free", "times"]);
  if (!map) return null;
  const ids = map.people.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) return null;
  if (map.people.filter(({ role }) => role === "you").length !== 1) return null;
  // Links point at someone on the map.
  if (map.people.some(({ recovery, checksWith }) => [recovery, checksWith].some((link) => isPersonId(link) && !ids.includes(link)))) return null;
  // A child's trusted grown-ups on the map are adults or older relatives, never another child.
  const grownUp = (id: string) => map.people.some((p) => p.id === id && p.role !== "child");
  if (map.people.some(({ trusted }) => trusted?.some((t) => isPersonId(t) && !grownUp(t)))) return null;
  if (map.checkIns.some((day, i) => i > 0 && day < map.checkIns[i - 1])) return null;
  return JSON.stringify(map).length <= MAX_MAP_CHARS ? map : null;
}

type Mark = { done?: { day: string; v: number }; reopen?: { day: string; count: number }; until?: string; owner?: PersonId };
export function readMark(value: unknown): Mark | null {
  if (typeof value !== "string" || value === "") return null;
  const match = MARK.exec(value);
  if (!match) return null;
  const [, day, version, reopen, until, owner] = match;
  if (day && (!validDay(day) || (!version && !reopen))) return null;
  if (until && !validDay(until)) return null;
  return {
    ...(version && { done: { day, v: Number(version) } }),
    ...(reopen && { reopen: { day, count: Number(reopen.slice(1) || 1) } }),
    ...(until && { until }),
    ...(owner && { owner: owner as PersonId }),
  };
}
export function writeMark({ done, reopen, until, owner }: Mark): string {
  const day = done?.day ?? reopen?.day;
  const swap = reopen ? `r${reopen.count === 1 ? "" : reopen.count}` : "";
  return `${day ? `${day}/${done?.v ?? ""}${swap}` : ""}${until ? `>${until}` : ""}${owner ? `@${owner}` : ""}`;
}

export function readLogEntry(value: unknown): LogEntry | null {
  if (typeof value !== "string") return null;
  const match = LOG.exec(value);
  if (!match || !validDay(match[1]) || !isActionKey(match[3])) return null;
  const what = match[2] as LogWhat;
  // Only "own" names the adult who took the action on.
  if ((what === "own") !== (match[4] !== undefined)) return null;
  return { day: match[1], what, key: match[3], ...(match[4] ? { person: match[4] as PersonId } : {}) };
}
export const writeLog = ({ day, what, key, person }: LogEntry) => `${day} ${what} ${key}${person ? ` ${person}` : ""}`;

/** The slice reader for "household-marks". Keys follow the fixed action grammar; values the mark grammar. */
export function readHouseholdMarks(value: unknown): StoredMarks | null {
  const stored = readRecord<StoredMarks>(value, {
    version: oneOf([1]),
    marks: (marks) => {
      if (typeof marks !== "object" || marks === null || Array.isArray(marks)) return false;
      if (Object.getPrototypeOf(marks) !== Object.prototype && Object.getPrototypeOf(marks) !== null) return false;
      const keys = Reflect.ownKeys(marks);
      return keys.length <= MAX_MARKS && keys.every((key) => {
        const property = Object.getOwnPropertyDescriptor(marks, key);
        if (typeof key !== "string" || !isActionKey(key) || !property?.enumerable || !("value" in property)) return false;
        const mark = readMark(property.value);
        return mark !== null && (!mark.reopen || !!deviceCheckPerson(key));
      });
    },
  });
  return stored && JSON.stringify(stored).length <= MAX_MAP_CHARS ? stored : null;
}

/** Only adults (not children) take actions on. */
const canOwn = (map: StoredMap, id: PersonId) => map.people.some((p) => p.id === id && p.role !== "child");

/** Put the two slices together. Marks for people no longer on the map are dropped, and so are owners who aren't adults on it. */
export function joinHousehold(map: StoredMap, stored: StoredMarks | null): HouseholdMap {
  const ids = new Set<string>(map.people.map(({ id }) => id));
  const marks: Marks = {};
  for (const [key, value] of Object.entries(stored?.marks ?? {})) {
    const person = keyPerson(key);
    if (person !== null && !ids.has(person)) continue;
    const mark = readMark(value);
    if (mark?.owner && !canOwn(map, mark.owner)) {
      const rest = writeMark({ ...mark, owner: undefined });
      if (rest) marks[key] = rest;
    } else marks[key] = value;
  }
  // The record keeps only entries about people still on the map, and "took it on" only by adults on it.
  const keep = (raw: string) => {
    const entry = readLogEntry(raw);
    if (!entry) return false;
    const person = keyPerson(entry.key);
    if (person !== null && !ids.has(person)) return false;
    return entry.what !== "own" || (entry.person !== undefined && canOwn(map, entry.person));
  };
  const log = map.log?.filter(keep);
  return { ...map, ...(log ? { log } : {}), marks };
}

export function splitHousehold({ marks, ...map }: HouseholdMap): [StoredMap, StoredMarks] {
  return [map, { version: 1, marks }];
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

export type FirstPerson = Exclude<Role, "child"> | AgeBand;
export type FirstConcern = "scams" | "apps" | "ai";

/** Suggest one follow-up, never infer actual app or AI use from an age band or device. */
export function firstSuggestion(who: FirstPerson, concern: FirstConcern, devices: DeviceId[]) {
  const online = devices.some((d) => d !== "landline" && d !== "basic-phone");
  if (!online || concern === "scams") return null;
  if (concern === "ai") return who === "5-10" || who === "11-12" || devices.includes("ipad") ? "voice-assistant" : "chatgpt";
  if (devices.includes("switch")) return "minecraft";
  if (who === "5-10") return "youtube";
  return who === "11-12" ? "roblox" : "whatsapp";
}

/** Keep the same map format and the maker entry even when someone else is the focus. */
export function firstMap(who: FirstPerson, devices: DeviceId[], confirmed: ReturnType<typeof firstSuggestion>, today: string): HouseholdMap {
  const draft: Draft = { adults: [], children: [], older: [] };
  if (who === "adult") draft.adults.push("other-adult");
  else if (who === "older") draft.older.push("other-relative");
  else if (who !== "you") draft.children.push(who);
  const map = startMap(draft, today);
  const person = map.people.at(-1)!;
  person.devices = devices;
  if (confirmed === "voice-assistant" || confirmed === "chatgpt") person.ai.push(confirmed);
  else if (confirmed) person.apps.push(confirmed);
  return map;
}

/** "You" is always first. Everyone has a tag from the start, so turning on sharing never makes a child look like a new one. */
export function startMap(draft: Draft, today: string): HouseholdMap {
  const people: Person[] = [{ ...blank("p1", "you"), k: personTag() }];
  const add = (person: Omit<Person, "id">) => {
    if (people.length < MAX_PEOPLE) people.push({ ...person, id: `p${people.length + 1}` as PersonId, k: personTag() });
  };
  for (const relation of draft.adults) add({ ...blank("p0", "adult"), relation });
  for (const ageBand of draft.children) add({ ...blank("p0", "child"), ageBand, bandOn: today });
  for (const relation of draft.older) add({ ...blank("p0", "older"), relation });
  return { version: 1, madeOn: today, people, shared: [], marks: {}, checkIns: [] };
}

/**
 * A new person gets the next id above the highest in use, so removing someone in the middle never hands their id
 * to someone else (other slices and synced copies key progress by person id). Known limit: removing the person with
 * the highest id and then adding someone reuses that id (and sync's separateAdditions still allocates from p1);
 * fixing it needs a stored counter in the map slice, agreed with sync (Team 4). Freed ids below the highest are
 * reused only once p99 is taken.
 */
export function nextPersonId(map: HouseholdMap): PersonId | null {
  if (map.people.length >= MAX_PEOPLE) return null;
  const highest = Math.max(...map.people.map(({ id }) => Number(id.slice(1))));
  if (highest < 99) return `p${highest + 1}` as PersonId;
  for (let n = 1; n <= 99; n++) {
    const id = `p${n}` as PersonId;
    if (!map.people.some((person) => person.id === id)) return id;
  }
  return null;
}

/** Everyone gets a tag (people from the first questions had none before 28 December 2026), so a shared plan never has untagged people. */
export function tagEveryone(map: StoredMap): StoredMap {
  return map.people.every((person) => person.k !== undefined) ? map
    : { ...map, people: map.people.map((person) => (person.k === undefined ? { ...person, k: personTag() } : person)) };
}

/** Eight random lowercase letters and digits (WebCrypto). */
function personTag(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
}

export function addPerson(map: HouseholdMap, role: Exclude<Role, "you">, today: string, detail?: Relation | AgeBand): HouseholdMap {
  const id = nextPersonId(map);
  if (!id) return map;
  const person: Person = { ...blank(id, role), k: personTag() };
  if (role === "child") Object.assign(person, { ageBand: (detail as AgeBand) ?? AGE_BANDS[0], bandOn: today });
  else person.relation = (detail as Relation) ?? RELATIONS_FOR[role][0];
  return { ...map, people: [...map.people, person] };
}

/** Removing someone also forgets their done actions and resets anyone who pointed at them. */
export function removePerson(map: HouseholdMap, id: PersonId): HouseholdMap {
  const target = map.people.find((person) => person.id === id);
  if (!target || target.role === "you") return map;
  const mine = (key: string) => keyPerson(key) === id;
  const marks: Marks = {};
  for (const [key, value] of Object.entries(map.marks)) {
    if (mine(key)) continue;
    const mark = readMark(value);
    const rest = mark?.owner === id ? writeMark({ ...mark, owner: undefined }) : value;
    if (rest) marks[key] = rest;
  }
  const log = map.log?.filter((entry) => { const e = readLogEntry(entry); return e !== null && keyPerson(e.key) !== id && e.person !== id; });
  return {
    ...map,
    ...(log ? { log } : {}),
    people: map.people.filter((person) => person.id !== id).map((person) => withoutTrusted({
      ...person,
      recovery: person.recovery === id ? "unsure" : person.recovery,
      checksWith: person.checksWith === id ? "unsure" : person.checksWith,
    }, (t) => t !== id)),
    marks,
  };
}

/** Compare the subject of an assertion, separately from the person assigned to it. */
export function checkSubject(map: StoredMap, key: string) {
  const [kind, id] = key.split(":");
  const person = map.people.find(p => p.id === id);
  if (!person) return;
  const phone = person.devices.find(d => PHONES.includes(d));
  switch (kind) {
    case "twostep": return person.account;
    case "phone": return phone;
    case "tablet": return person.devices.find(d => d === "ipad" || d === "android-tablet");
    case "console": return person.devices.filter(d => CONSOLES.includes(d)).sort().join(",");
    case "bedtime":
      return [phone, person.away, person.charge, map.times?.school, map.times?.weekend,
        map.times?.holiday, map.times?.morning, map.mode].join("|");
  }
}

/** History stays in the log. Assignment alone can follow a change of device, schedule or provider. */
function reopenChanged(before: HouseholdMap, next: HouseholdMap): HouseholdMap {
  const marks = { ...next.marks };
  for (const key of Object.keys(marks)) {
    if (checkSubject(before, key) === checkSubject(next, key)) continue;
    const owner = readMark(marks[key])?.owner;
    if (owner) marks[key] = writeMark({ owner });
    else delete marks[key];
  }
  return { ...next, marks };
}

export function updatePerson(map: HouseholdMap, id: PersonId, change: Partial<Omit<Person, "id" | "role" | "trusted" | "routine">>): HouseholdMap {
  return reopenChanged(map, { ...map, people: map.people.map((person) => {
    if (person.id !== id) return person;
    const accountChanged = change.account !== undefined && change.account !== person.account && change.recovery === undefined;
    return { ...person, ...change, ...(accountChanged ? { recovery: "unsure" as const } : {}) };
  }) });
}

/** Legacy lists and individual routines stay in the original browser only. */
export function portableMap(map: StoredMap): StoredMap {
  return { ...map, people: map.people.map(({ trusted, routine, ...person }) => person) };
}

/** Keep only the trusted entries that pass; an emptied list is removed, never stored. */
export function withoutTrusted<P extends Person>(person: P, keep: (t: Trusted) => boolean): P {
  if (!person.trusted) return person;
  const trusted = person.trusted.filter(keep);
  if (trusted.length === person.trusted.length) return person;
  const { trusted: _old, ...rest } = person;
  return (trusted.length ? { ...rest, trusted } : rest) as P;
}

export function setFamilyTime<K extends keyof NonNullable<StoredMap["times"]>>(
  map: HouseholdMap, field: K, value: NonNullable<StoredMap["times"]>[K] | null,
): HouseholdMap {
  const { times: previous, ...rest } = map;
  const times = { ...previous };
  if (value == null) delete times[field]; else times[field] = value;
  return reopenChanged(map, Object.keys(times).length ? { ...rest, times } : rest);
}

/** Switch the household between term time, holidays and exams. Term time is stored as no mode at all. */
export function setMode(map: HouseholdMap, mode: Mode, design: DesignChanges = DESIGN_CHANGES): HouseholdMap {
  const { mode: _old, ...rest } = map;
  const next: HouseholdMap = mode === "term" ? rest : { ...rest, mode };
  // Only on the switch itself, so a holiday time the family has cleared is not put back by pressing Holidays again.
  const school = map.times?.school;
  if (design.holidayStartsFromTerm && mode === "holiday" && map.mode !== "holiday" && !map.times?.holiday
    && school && school !== "not-decided") next.times = { ...map.times, holiday: school };
  return reopenChanged(map, next);
}

/** Add or remove a phone-free place. An empty list is removed, never stored. */
export function toggleFree(map: HouseholdMap, place: FreePlace): HouseholdMap {
  const free = toggleIn(map.free ?? [], place);
  const { free: _old, ...rest } = map;
  return free.length ? { ...rest, free } : rest;
}

/** Replace only the chosen phone. The same model can be new, and the map lists device types once. */
export function replacePhone(map: HouseholdMap, id: PersonId, phone: NewPhone, today: string, old?: Mobile): HouseholdMap {
  const person = map.people.find(p => p.id === id);
  if (!person) return map;
  const previous = old ?? person.devices.find(isMobile);
  const devices = previous ? person.devices.map(d => d === previous ? phone : d) : [...person.devices, phone];
  // A dated replacement uses the existing swap history instead of the chip editor's reset.
  let next: HouseholdMap = { ...map, people: map.people.map(p => p !== person ? p :
    { ...p, devices: [...new Set(devices)], swapped: today }) };
  for (const { key } of laterMarks(map)) {
    if (deviceCheckPerson(key) === id) next = setLater(next, key, null);
  }
  // Older completions keep their history via swapped. Same-day checks need an explicit
  // reopen so a concurrent owner edit cannot restore the old completion during sync.
  for (const { key, day } of doneMarks(map)) {
    if (day === today && deviceCheckPerson(key) === id) {
      next = changeMark(next, key, ({ reopen, owner }) => ({
        reopen: { day: today, count: Math.min(9, (reopen?.count ?? 0) + 1) }, owner,
      }));
    }
  }
  return next;
}

export function toggleIn<T extends string>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter((entry) => entry !== item) : [...items, item];
}

function keepMarks(marks: Marks, keep: (key: string) => boolean): Marks {
  return Object.fromEntries(Object.entries(marks).filter(([key]) => keep(key)));
}

function changeMark(map: HouseholdMap, key: string, change: (mark: Mark) => Mark): HouseholdMap {
  const current = readMark(map.marks[key]) ?? {};
  const marks = keepMarks(map.marks, (k) => k !== key);
  const value = writeMark(change(current));
  return { ...map, marks: value ? { ...marks, [key]: value } : marks };
}

/** Add to the household record, keeping the most recent entries. */
function record(map: HouseholdMap, entry: LogEntry): HouseholdMap {
  return { ...map, log: [...(map.log ?? []), writeLog(entry)].slice(-MAX_LOG) };
}

export function logEntries(map: StoredMap): LogEntry[] {
  return (map.log ?? []).flatMap((entry) => { const e = readLogEntry(entry); return e ? [e] : []; });
}

export function doneMarks(map: HouseholdMap): Done[] {
  return Object.entries(map.marks).flatMap(([key, value]) => { const done = readMark(value)?.done; return done ? [{ key, ...done }] : []; });
}
export function laterMarks(map: HouseholdMap): Later[] {
  return Object.entries(map.marks).flatMap(([key, value]) => { const until = readMark(value)?.until; return until ? [{ key, until }] : []; });
}
export function ownerMarks(map: HouseholdMap): Owner[] {
  return Object.entries(map.marks).flatMap(([key, value]) => { const owner = readMark(value)?.owner; return owner ? [{ key, owner }] : []; });
}
/** The adults who can take an action on: everyone on the map except children. */
export function owners(map: HouseholdMap): Person[] {
  return map.people.filter((p) => p.role !== "child");
}

/** An adult takes an action on (or nobody, with null). Recorded in the household record. */
export function setOwner(map: HouseholdMap, key: string, owner: PersonId | null, today: string): HouseholdMap {
  if (owner !== null && !canOwn(map, owner)) return map;
  const current = readMark(map.marks[key])?.owner ?? null;
  if (current === owner) return map;
  const next = changeMark(map, key, (mark) => ({ ...mark, owner: owner ?? undefined }));
  return record(next, owner ? { day: today, what: "own", key, person: owner } : { day: today, what: "free", key });
}

/** Mark an action done today, which also ends any set-aside. */
export function markDone(map: HouseholdMap, key: string, v: number, today: string): HouseholdMap {
  const next = changeMark(map, key, ({ owner, reopen }) => ({
    done: { day: today, v }, reopen: reopen?.day === today ? reopen : undefined, owner,
  }));
  // Callback practice stays in the marks slice only, without a second entry in the map log.
  return key.startsWith("practised:") ? next : record(next, { day: today, what: "done", key });
}

/** Undo a done mark. The record drops that day's "done" entry too, so it never shows something that was taken back. */
export function undoDone(map: HouseholdMap, key: string): HouseholdMap {
  const day = readMark(map.marks[key])?.done?.day;
  const next = changeMark(map, key, mark => ({ ...mark, done: undefined }));
  if (!day || !next.log) return next;
  const gone = writeLog({ day, what: "done", key });
  const at = next.log.lastIndexOf(gone);
  return at < 0 ? next : { ...next, log: next.log.filter((_, i) => i !== at) };
}

/** Set an action aside until a day (or bring it back with null). Set-asides already past are dropped at the same time. */
export function setLater(map: HouseholdMap, key: string, until: string | null, today?: string): HouseholdMap {
  let next = map;
  if (today) {
    for (const old of laterMarks(map)) if (old.until <= today) next = changeMark(next, old.key, mark => ({ ...mark, until: undefined }));
  }
  next = changeMark(next, key, mark => ({ ...mark, until: until ?? undefined }));
  return until && today ? record(next, { day: today, what: "later", key }) : next;
}

/** Drop marks for actions the plan no longer contains, so the record stays small. */
export function prune(map: HouseholdMap, liveKeys: ReadonlySet<string>): HouseholdMap {
  const marks = keepMarks(map.marks, (key) => liveKeys.has(key));
  return Object.keys(marks).length === Object.keys(map.marks).length ? map : { ...map, marks };
}

export const ROLE_ORDER: Record<Role, number> = { you: 0, adult: 1, child: 2, older: 3 };

/**
 * Who is looking at the map. With household sharing, each adult's browser says which person on the map they are
 * (lib/sync). A viewer counts only if it is an adult on the map other than the "you" entry; otherwise the "you"
 * entry is the viewer, as on a map nobody shares.
 */
export function viewerOf(map: StoredMap, viewer?: PersonId | null): PersonId {
  // An adult who said they aren't on the map: nobody is "you" (OUTSIDE_VIEWER is never a person's id).
  if (viewer === OUTSIDE_VIEWER) return OUTSIDE_VIEWER;
  const valid = viewer && map.people.some((p) => p.id === viewer && p.role !== "you" && p.role !== "child");
  return valid ? viewer : map.people.find((p) => p.role === "you")!.id;
}
/** "I'm not on this map": a sharing adult who isn't one of the people on it (never a valid person id, which starts at p1). */
export const OUTSIDE_VIEWER = "p0" as PersonId;
/**
 * Whether a sharing adult's choice of person still stands on this map: the maker (null), "not on this map", or an
 * adult or older relative who is still there. Removed by another adult, it no longer does, and they choose again.
 */
export function viewerStands(map: StoredMap, viewer: PersonId | null): boolean {
  return viewer === null || viewer === OUTSIDE_VIEWER || map.people.some((p) => p.id === viewer && p.role !== "you" && p.role !== "child");
}
/** Is this person the one looking at the map? */
export const isViewer = (map: StoredMap, person: Person, viewer?: PersonId | null) => person.id === viewerOf(map, viewer);

/** The "you" entry as another adult sees it: their partner, or the adult who made the map. */
function makerLabel(map: StoredMap, viewer: PersonId): string {
  return map.people.find((p) => p.id === viewer)?.relation === "partner" ? "Partner" : "Adult who made the map";
}

/** A label with no name in it: "You", "Partner", "Child 2, 11 to 12", "Grandparent". */
/**
 * Whether relationships can be named from the viewer's side as the maker's ("your child", "your grandparent").
 * True for the maker and a partner or co-parent; anyone else (a grandparent, a grown-up child) reads them plainly.
 */
function sharesRelations(map: StoredMap, viewer?: PersonId | null): boolean {
  const who = map.people.find((p) => p.id === viewerOf(map, viewer));
  return !who || who.role === "you" || who.relation === "partner" || who.relation === "co-parent";
}

export function personLabel(map: HouseholdMap, person: Person, viewer?: PersonId | null): string {
  if (isViewer(map, person, viewer)) return "You";
  if (person.role === "you") return makerLabel(map, viewerOf(map, viewer));
  if (person.role === "child") {
    const children = map.people.filter(({ role }) => role === "child");
    const n = children.findIndex(({ id }) => id === person.id) + 1;
    return children.length > 1 ? `Child ${n}` : sharesRelations(map, viewer) ? "Your child" : "The child";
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

/** Record a finished check-in (once a day), keeping the most recent few. */
export function finishCheckIn(map: HouseholdMap, today: string): HouseholdMap {
  const earlier = map.checkIns.filter((day) => day < today);
  return { ...map, checkIns: [...earlier, today].slice(-MAX_CHECK_INS) };
}

/** Say whether a child also spends time in another home. One home is stored as no field at all. */
export function setHomes(map: HouseholdMap, id: PersonId, homes: Homes): HouseholdMap {
  return { ...map, people: map.people.map((p) => {
    if (p.id !== id || p.role !== "child") return p;
    const { homes: _old, ...rest } = p;
    return homes === "two" ? { ...rest, homes: "two" as const } : rest;
  }) };
}

/** The adult says a child's age band is still right; it is asked again in a year. */
export function confirmBand(map: HouseholdMap, id: PersonId, today: string): HouseholdMap {
  return { ...map, people: map.people.map((p) => p.id === id && p.role === "child" ? { ...p, bandOn: today } : p) };
}

/** A child's school and spending rules, one field at a time. Null clears the choice; adults never carry these. */
export type ChildRules = Pick<Person, "schoolAi" | "schoolHome" | "spend">;
export function setChildRule<K extends keyof ChildRules>(map: HouseholdMap, id: PersonId, field: K, value: ChildRules[K] | null): HouseholdMap {
  return { ...map, people: map.people.map((p) => {
    if (p.id !== id || p.role !== "child") return p;
    const { [field]: _old, ...rest } = p;
    return (value == null ? rest : { ...rest, [field]: value }) as Person;
  }) };
}

/** The same person as a phrase inside a sentence: "your partner", "your child", "Child 2", "the other adult". */
export function personPhrase(map: HouseholdMap, person: Person, viewer?: PersonId | null): string {
  const label = personLabel(map, person, viewer);
  if (isViewer(map, person, viewer)) return "you";
  if (person.role === "you") return label === "Partner" ? "your partner" : "the adult who made the map";
  if (person.role === "child") return label === "Your child" ? "your child" : label === "The child" ? "the child" : label;
  const relation = person.relation ?? (person.role === "older" ? "other-relative" : "other-adult");
  const number = label.match(/ (\d+)$/)?.[0] ?? "";
  const whose = relation === "other-adult" || !sharesRelations(map, viewer) ? "the" : "your";
  return `${whose} ${RELATIONS[relation].replace(/^Another /, "other ").toLowerCase()}${number}`;
}
