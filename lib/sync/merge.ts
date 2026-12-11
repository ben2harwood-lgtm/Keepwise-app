/**
 * Three-way merge of the synced household record (docs/sync/G3-SYNC-DESIGN.md §5).
 *
 * `base` is this device's last-synced copy, `local` what this browser holds now, `remote` the
 * latest from another adult. Pure and deterministic. The result is re-read with Team 3's strict
 * readers; if it fails, the remote record is kept whole and the screen says so.
 */
import { readHouseholdMap, readHouseholdMarks, isPersonId, MAX_CHECK_INS, type StoredMap, type StoredMarks } from "../household/state";

export interface SyncedHousehold { map: StoredMap; marks: StoredMarks }
export type Notice = "person-kept-theirs" | "kept-theirs";
/** `renames` lists this browser's own additions that moved to a fresh id (from, to), in order. */
export interface Merged { value: SyncedHousehold; notices: Notice[]; renames: Array<[string, string]> }

export const MAX_LOG = 20;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const DAY = /^(\d{4}-\d{2}-\d{2})/;

/** Which side wins when both sides changed the same mark: later done day, then later "until" day, then theirs. */
function markScore(value: string | undefined): string {
  if (value === undefined) return "";
  const done = /^(\d{4}-\d{2}-\d{2})\//.exec(value)?.[1] ?? "0000-00-00";
  const until = />(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] ?? "0000-00-00";
  return `${done}|${until}`;
}

function three<T>(base: T | undefined, local: T | undefined, remote: T | undefined): { value: T | undefined; clash: boolean } {
  if (same(local, remote)) return { value: local, clash: false };
  if (same(local, base)) return { value: remote, clash: false };
  if (same(remote, base)) return { value: local, clash: false };
  return { value: remote, clash: true };
}

function mergeSet<T>(base: readonly T[], local: readonly T[], remote: readonly T[]): T[] {
  const inBase = new Set(base); const inLocal = new Set(local); const inRemote = new Set(remote);
  const keep = (item: T) => (inLocal.has(item) && inRemote.has(item)) || (inLocal.has(item) && !inBase.has(item)) || (inRemote.has(item) && !inBase.has(item));
  return [...new Set([...remote, ...local])].filter(keep);
}

/** Person ids a log entry or mark refers to ("<kind>:<pN>[:app]", " <pN>", "@<pN>"). */
function personsIn(text: string): string[] {
  return (text.match(/(?<![A-Za-z0-9])p[1-9]\d?(?![A-Za-z0-9])/g) ?? []).filter(isPersonId);
}

const PERSON = (id: string) => new RegExp(`(?<![A-Za-z0-9])${id}(?![A-Za-z0-9])`, "g");
/** Give one person a new id everywhere it appears: the person, links to them, mark keys and owners, log entries. */
function renumber(value: SyncedHousehold, from: string, to: string): SyncedHousehold {
  const swap = (text: string) => text.replace(PERSON(from), to);
  const link = <T>(target: T) => (target === from ? to : target) as T;
  const map = { ...value.map } as StoredMap & { log?: string[] };
  map.people = value.map.people.map((person) => ({
    ...person, id: link(person.id), recovery: link(person.recovery), checksWith: link(person.checksWith),
  }));
  if (Array.isArray(map.log)) map.log = map.log.map(swap);
  const marks: Record<string, string> = {};
  for (const [key, mark] of Object.entries(value.marks.marks)) marks[swap(key)] = swap(mark);
  return { map, marks: { ...value.marks, marks } };
}

/**
 * Whether two copies with the same id, both missing from the base, are one person: by their tags when both have
 * one (an edited copy is still the same person; two people added with identical answers are not), otherwise only
 * when every field matches.
 */
function samePerson(a: StoredMap["people"][number], b: StoredMap["people"][number]): boolean {
  if (a.k !== undefined && b.k !== undefined) return a.k === b.k;
  return same(a, b);
}

/**
 * Two adults who each add someone from the same base both get the first free id (lib/household/state.ts
 * nextPersonId). Those are different people: this browser's addition moves to a fresh id first.
 */
function separateAdditions(base: SyncedHousehold, local: SyncedHousehold, remote: SyncedHousehold): { value: SyncedHousehold; renames: Array<[string, string]> } {
  const taken = new Set<string>([...base.map.people, ...local.map.people, ...remote.map.people].map(({ id }) => id));
  const inBase = new Set(base.map.people.map(({ id }) => id));
  const theirs = new Map(remote.map.people.map((person) => [person.id, person]));
  let out = local;
  const renames: Array<[string, string]> = [];
  for (const person of local.map.people) {
    const other = theirs.get(person.id);
    if (inBase.has(person.id) || !other || samePerson(other, person)) continue;
    let n = 1;
    while (taken.has(`p${n}`)) n += 1;
    const to = `p${n}`; taken.add(to);
    out = renumber(out, person.id, to);
    renames.push([person.id, to]);
  }
  return { value: out, renames };
}

/** Apply renames from a merge to this browser's own copy (each target id is checked free by the caller). */
export function renumberAll(value: SyncedHousehold, renames: ReadonlyArray<readonly [string, string]>): SyncedHousehold {
  return renames.reduce((out, [from, to]) => renumber(out, from, to), value);
}

/**
 * `sent` is what this browser last sent without hearing back (lost answer or failed save): for a tagged person on
 * both sides but missing from the base, their copy there is the common ancestor, so later edits on either side
 * are told apart.
 */
function moveReplaced(base: SyncedHousehold, mine: SyncedHousehold, remote: SyncedHousehold) {
  const tag = (value: SyncedHousehold, id: string) => value.map.people.find((person) => person.id === id)?.k;
  const taken = new Set<string>([...base.map.people, ...mine.map.people, ...remote.map.people].map(({ id }) => id));
  const fresh = () => { let n = 1; while (taken.has(`p${n}`) && n < 99) n += 1; const id = `p${n}`; taken.add(id); return id; };
  for (const person of base.map.people) {
    if (person.k === undefined) continue;
    const mineK = tag(mine, person.id); const theirsK = tag(remote, person.id);
    const mineReplaced = mineK !== undefined && mineK !== person.k;
    const theirsReplaced = theirsK !== undefined && theirsK !== person.k;
    if (!mineReplaced && !theirsReplaced) continue;
    const ghost = fresh();
    base = renumber(base, person.id, ghost);
    if (!mineReplaced && mineK !== undefined) mine = renumber(mine, person.id, ghost);
    if (!theirsReplaced && theirsK !== undefined) remote = renumber(remote, person.id, ghost);
  }
  return { base, mine, remote };
}

export function mergeHousehold(base: SyncedHousehold | null, mine: SyncedHousehold, remote: SyncedHousehold, sent?: SyncedHousehold | null): Merged {
  const notices = new Set<Notice>();
  let b = base ?? { map: { ...remote.map, people: [], shared: [], checkIns: [] }, marks: { version: 1, marks: {} } };
  // A tagged person whose id now holds someone with a different tag on one side was removed there, and a new
  // person was given the id. The old person moves to an unused id in the base and on the side that still has
  // them, so the merge sees a removal (their marks and history go with them) and the new person as an addition:
  // nothing done for one child is ever recorded against another.
  const theirs = remote;
  ({ base: b, mine, remote } = moveReplaced(b, mine, remote));
  const separated = base ? separateAdditions(b, mine, remote) : { value: mine, renames: [] as Array<[string, string]> };
  const local = separated.value; const renames = separated.renames;

  // People: per id. A removal on either side wins over an edit (a person who left stays gone).
  const byId = (list: StoredMap["people"]) => new Map(list.map((person) => [person.id, person]));
  const [bp, lp, rp] = [byId(b.map.people), byId(local.map.people), byId(remote.map.people)];
  const people: StoredMap["people"] = [];
  for (const id of new Set([...rp.keys(), ...lp.keys()])) {
    const inBase = bp.has(id);
    if (inBase && (!lp.has(id) || !rp.has(id))) continue;
    // The same tagged person on both sides but not in the base (this browser's base lagged behind a send): the
    // copy last sent is their common ancestor. With no such copy, nothing says which is newer: this browser's
    // copy is kept only when the other side still matches it, otherwise theirs, with a notice.
    const l = lp.get(id); const r = rp.get(id);
    const ancestor = !inBase && l && r && l.k !== undefined && l.k === r.k
      ? sent?.map.people.find((person) => person.k === l.k) : undefined;
    const merged = three(ancestor ? { ...ancestor, id } : bp.get(id), l, r);
    if (merged.clash) notices.add("person-kept-theirs");
    if (merged.value) people.push(merged.value);
  }
  const ids = new Set<string>(people.map(({ id }) => id));
  const present = (text: string) => personsIn(text).every((id) => ids.has(id));
  for (const [index, person] of people.entries()) {
    people[index] = {
      ...person,
      recovery: isPersonId(person.recovery) && !ids.has(person.recovery) ? "unsure" : person.recovery,
      checksWith: isPersonId(person.checksWith) && !ids.has(person.checksWith) ? "unsure" : person.checksWith,
    };
  }

  const map: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(remote.map), ...Object.keys(local.map)]);
  for (const key of keys) {
    const at = (value: SyncedHousehold) => (value.map as Record<string, unknown>)[key];
    if (key === "people") map.people = people;
    else if (key === "shared") map.shared = mergeSet(b.map.shared, local.map.shared, remote.map.shared);
    else if (key === "checkIns") map.checkIns = [...new Set([...local.map.checkIns, ...remote.map.checkIns])].sort().slice(-MAX_CHECK_INS);
    else if (key === "madeOn") map.madeOn = [local.map.madeOn, remote.map.madeOn].sort()[0];
    else if (key === "log") {
      const entries = [...new Set([...(at(local) as string[] | undefined ?? []), ...(at(remote) as string[] | undefined ?? [])])];
      const kept = entries.filter(present)
        .map((entry, order) => ({ entry, order, day: DAY.exec(entry)?.[1] ?? "" }))
        .sort((x, y) => x.day.localeCompare(y.day) || x.order - y.order).map(({ entry }) => entry).slice(-MAX_LOG);
      if (kept.length) map.log = kept;
    } else {
      const merged = three(at(b), at(local), at(remote));
      if (merged.value !== undefined) map[key] = merged.value;
    }
  }

  const marks: Record<string, string> = {};
  const [bm, lm, rm] = [b.marks.marks, local.marks.marks, remote.marks.marks];
  for (const key of new Set([...Object.keys(rm), ...Object.keys(lm)])) {
    if (!present(key)) continue;
    let merged = three(bm[key], lm[key], rm[key]).value;
    const clash = three(bm[key], lm[key], rm[key]).clash;
    if (clash) merged = markScore(lm[key]) > markScore(rm[key]) ? lm[key] : rm[key];
    if (merged === undefined) continue;
    const owner = /@(p\d+)$/.exec(merged)?.[1];
    marks[key] = owner && !ids.has(owner) ? merged.slice(0, -(owner.length + 1)) : merged;
    if (marks[key] === "") delete marks[key];
  }

  const readMap = readHouseholdMap(map);
  const readMarks = readHouseholdMarks({ version: 1, marks });
  if (!readMap || !readMarks) return { value: theirs, notices: ["kept-theirs"], renames: [] };
  return { value: { map: readMap, marks: readMarks }, notices: [...notices], renames };
}
