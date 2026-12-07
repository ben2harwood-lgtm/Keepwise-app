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
export interface Merged { value: SyncedHousehold; notices: Notice[] }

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

export function mergeHousehold(base: SyncedHousehold | null, local: SyncedHousehold, remote: SyncedHousehold): Merged {
  const notices = new Set<Notice>();
  const b = base ?? { map: { ...remote.map, people: [], shared: [], checkIns: [] }, marks: { version: 1, marks: {} } };

  // People: per id. A removal on either side wins over an edit (a person who left stays gone).
  const byId = (list: StoredMap["people"]) => new Map(list.map((person) => [person.id, person]));
  const [bp, lp, rp] = [byId(b.map.people), byId(local.map.people), byId(remote.map.people)];
  const people: StoredMap["people"] = [];
  for (const id of new Set([...rp.keys(), ...lp.keys()])) {
    const inBase = bp.has(id);
    if (inBase && (!lp.has(id) || !rp.has(id))) continue;
    const merged = three(bp.get(id), lp.get(id), rp.get(id));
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
  if (!readMap || !readMarks) return { value: remote, notices: ["kept-theirs"] };
  return { value: { map: readMap, marks: readMarks }, notices: [...notices] };
}
