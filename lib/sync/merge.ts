/**
 * Three-way merge of the synced household record (docs/sync/G3-SYNC-DESIGN.md §5).
 *
 * `base` is this device's last-synced copy, `local` what this browser holds now, `remote` the
 * latest from another adult. Pure and deterministic. The result is re-read with Team 3's strict
 * readers; if it fails, the remote record is kept whole and the screen says so.
 */
import { checkSubject, readHouseholdMap, readHouseholdMarks, readMark, writeMark, isPersonId, withoutTrusted, MAX_CHECK_INS, type StoredMap, type StoredMarks } from "../household/state";

export interface SyncedHousehold { map: StoredMap; marks: StoredMarks }
export type Notice = "mode-conflict" | "person-kept-theirs" | "kept-theirs";
/** `renames` lists this browser's own additions that moved to a fresh id (from, to), in order. */
export interface Merged { value: SyncedHousehold; notices: Notice[]; renames: Array<[string, string]> }

export const MAX_LOG = 20;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const DAY = /^(\d{4}-\d{2}-\d{2})/;

/** Compare days first. On one day each swap beats the preceding check, then its own recheck wins. */
function markScore(mark: ReturnType<typeof readMark>): string {
  if (!mark) return "";
  const day = mark.done?.day ?? mark.reopen?.day ?? "0000-00-00";
  const score = `${day}|${mark.reopen?.count ?? 0}|${mark.done ? 1 : 0}|${mark.until ?? ""}`;
  // Break ties between two edits to the same reopen consistently in either direction.
  return mark.reopen ? `${score}|${writeMark(mark)}` : score;
}

function mergeMark(base: string | undefined, local: string | undefined, remote: string | undefined) {
  const merged = three(base, local, remote);
  if (!merged.clash) return merged.value;
  const left = readMark(local);
  const right = readMark(remote);
  const takeLeft = markScore(left) > markScore(right);
  const winner = takeLeft ? left : right;
  const other = takeLeft ? right : left;
  // Keep an independent assignment (or unassignment) without copying the old phone's check.
  if (winner?.reopen && other && winner.owner === readMark(base)?.owner) {
    return writeMark({ ...winner, owner: other.owner });
  }
  return takeLeft ? local : remote;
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
    ...(person.trusted ? { trusted: person.trusted.map(link) } : {}),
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

function moveReplaced(base: SyncedHousehold, mine: SyncedHousehold, remote: SyncedHousehold) {
  const at = (value: SyncedHousehold, id: string) => value.map.people.find((person) => person.id === id);
  const taken = new Set<string>([...base.map.people, ...mine.map.people, ...remote.map.people].map(({ id }) => id));
  const fresh = () => { let n = 1; while (taken.has(`p${n}`) && n < 99) n += 1; const id = `p${n}`; taken.add(id); return id; };
  for (const person of base.map.people) {
    const local = at(mine, person.id); const other = at(remote, person.id);
    const mineReplaced = local && local.k !== person.k;
    const theirsReplaced = other && other.k !== person.k;
    if (!mineReplaced && !theirsReplaced) continue;
    const ghost = fresh();
    base = renumber(base, person.id, ghost);
    if (local && !mineReplaced) mine = renumber(mine, person.id, ghost);
    if (other && !theirsReplaced) remote = renumber(remote, person.id, ghost);
  }
  return { base, mine, remote };
}

/**
 * `gone` holds the tags of people removed from the shared plan (lib/sync/client.ts Contents). A person only this browser
 * holds, absent from the base, whose tag is on it, was added here, landed with a send whose answer was lost, and was
 * then removed by another adult: they stay removed (Astra roll-93 Q02 J01-1).
 */
export function mergeHousehold(base: SyncedHousehold | null, mine: SyncedHousehold, remote: SyncedHousehold, sent?: SyncedHousehold | null,
  gone?: ReadonlySet<string>): Merged {
  const notices = new Set<Notice>();
  let b = base ?? { map: { ...remote.map, people: [], shared: [], checkIns: [] }, marks: { version: 1, marks: {} } };
  // A different tag at the same id (even if the old person had no tag) means the old person was removed and a new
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
    // The remote tag confirms that a send whose reply was lost landed. Its copy is the ancestor even
    // when this browser has since removed the person. A local-only addition may never have landed.
    const l = lp.get(id); const r = rp.get(id);
    if (!inBase && !r && l?.k !== undefined && gone?.has(l.k)) continue;
    const ancestor = !inBase && r?.k !== undefined
      ? sent?.map.people.find((person) => person.k === r.k) : undefined;
    if (ancestor && !l) continue;
    // Merge the replacement day independently, only after resolving removals and reused ids.
    const start = ancestor ? { ...ancestor, id } : bp.get(id);
    const swapped = l && r && l.k === r.k ? [l.swapped, r.swapped].filter(Boolean).sort().at(-1) : undefined;
    const withDay = (p: typeof l) => p && swapped ? { ...p, swapped } : p;
    const merged = three(withDay(start), withDay(l), withDay(r));
    if (merged.clash) notices.add("person-kept-theirs");
    if (merged.value) people.push(merged.value);
  }
  const ids = new Set<string>(people.map(({ id }) => id));
  const present = (text: string) => personsIn(text).every((id) => ids.has(id));
  // A trusted grown-up removed by either side leaves every child's list (an emptied list is dropped).
  const grownUps = new Set<string>(people.filter(({ role }) => role !== "child").map(({ id }) => id));
  for (const [index, person] of people.entries()) {
    people[index] = {
      ...withoutTrusted(person, (t) => !isPersonId(t) || grownUps.has(t)),
      recovery: isPersonId(person.recovery) && !ids.has(person.recovery) ? "unsure" : person.recovery,
      checksWith: isPersonId(person.checksWith) && !ids.has(person.checksWith) ? "unsure" : person.checksWith,
    };
  }

  const map: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(remote.map), ...Object.keys(local.map)]);
  for (const key of keys) {
    const at = (value: SyncedHousehold) => (value.map as Record<string, unknown>)[key];
    if (key === "people") map.people = people;
    else if (key === "free") {
      const free = mergeSet(b.map.free ?? [], local.map.free ?? [], remote.map.free ?? []);
      if (free.length) map.free = free;
    }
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
      if (merged.clash && (key === "mode" || key === "times")) notices.add("mode-conflict");
      if (merged.value !== undefined) map[key] = merged.value;
    }
  }

  const readMap = readHouseholdMap(map);
  if (!readMap) return { value: theirs, notices: ["kept-theirs"], renames: [] };
  const marks: Record<string, string> = {};
  const [bm, lm, rm] = [b.marks.marks, local.marks.marks, remote.marks.marks];
  for (const key of new Set([...Object.keys(rm), ...Object.keys(lm)])) {
    if (!present(key)) continue;
    const subject = checkSubject(readMap, key);
    const matches = (branch: SyncedHousehold) => checkSubject(branch.map, key) === subject;
    let merged = mergeMark(bm[key], lm[key], rm[key]);
    if (!matches(local) || !matches(remote) || !matches(b)) {
      // Never promote a tick or deferral from the other subject. Merge the owner independently.
      const owner = three(readMark(bm[key])?.owner, readMark(lm[key])?.owner, readMark(rm[key])?.owner).value;
      // Two same-day replacements can return to the original model. A later explicit
      // reopen is a reset, never evidence of completion on the other device.
      const winner = readMark(merged);
      const evidence = matches(local) && matches(remote) ? mergeMark(undefined, lm[key], rm[key])
        : matches(local) ? lm[key] : matches(remote) ? rm[key] : undefined;
      const valid = readMark(evidence);
      // A reset can invalidate both branches, but a deferral is specific to its own device.
      merged = writeMark(winner?.reopen && !winner.done
        ? { reopen: winner.reopen, until: valid?.until, owner }
        : { ...valid, owner }) || undefined;
    }
    if (merged === undefined) continue;
    const owner = /@(p\d+)$/.exec(merged)?.[1];
    marks[key] = owner && !ids.has(owner) ? merged.slice(0, -(owner.length + 1)) : merged;
    if (marks[key] === "") delete marks[key];
  }

  const readMarks = readHouseholdMarks({ version: 1, marks });
  if (!readMarks) return { value: theirs, notices: ["kept-theirs"], renames: [] };
  return { value: { map: readMap, marks: readMarks }, notices: [...notices], renames };
}
