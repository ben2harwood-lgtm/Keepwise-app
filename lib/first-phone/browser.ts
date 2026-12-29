"use client";

import { KEEP_ANSWERS } from "./keep-switch";
import { MAX_ANSWERS_FILE_CHARS, STORAGE_KEY, newMark, parseChoices, parseKeptChoices, serialiseKeptChoices, type FirstPhoneChoices } from "./choices";
import { inTurn, locksHere } from "./lock";

/**
 * The first-phone answers: this tab's own, in memory, and the one record this device keeps when an adult has ticked
 * Keep. Every save gives the record a new id (choices.ts RecordMarks). A change to it is made only in the writers' turn
 * (lock.ts), and only while the record there is the one the adult was looking at. So nothing begun from an older record
 * can replace, remove or bring back anything (Astra roll-20 Q03, roll-14 Q16).
 */

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;
// Set when a removal was asked for and couldn't be confirmed, so that record is never shown again. `raw` is the record it
// was meant for, or null when the browser wouldn't say. It decides only what is shown: what is stored is always looked up.
let removalAsked: { raw: string | null } | null = null;
// The kept record this tab last saw. When it is cleared, copies of it in this tab go too.
let lastKept: { raw: string; made: string | null } | null = null;
// The kept record whose answers this tab last put on show. Only that one may be cleared without asking again.
let lastShown: string | null = null;
// Why this tab has answers of its own: they came from a file, or could not be saved over the kept ones.
let from: "file" | "unsaved" | null = null;
// For "unsaved": the kept record they were meant to replace, exactly as it was stored.
let meantToReplace: string | null = null;
// The kept record this tab's answers were once the same as, by when it was made. When that one is cleared these go too, even
// if something else was kept in between or they have changed since (roll-72 Q01 J01-12).
let copyOf: { made: string | null } | null = null;
// The children an adult said this tab's answers are for. Kept answers carry theirs in their own record.
let temporaryFor: number[] = [];
// The same, when the kept record couldn't be rewritten to hold them: for this tab, and that record only.
let namedHere: { raw: string; children: number[] } | null = null;

function checkedCopy(choices: FirstPhoneChoices | null): FirstPhoneChoices | null {
  if (choices === null) return null;
  const checked = parseChoices(choices);
  if (!checked) throw new Error("Invalid saved choices");
  return { ...checked, apps: [...checked.apps] };
}

/** Removes the saved record and looks again: "gone" only when the browser shows nothing there. Only in the writers' turn. */
function clearStoredKey(): "gone" | "kept" | "unconfirmed" {
  // Its going is this tab's own doing from here, so nothing else in this tab goes with it.
  lastKept = namedHere = null;
  if (typeof window === "undefined") return "gone";
  const before = removalAsked;
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(STORAGE_KEY); } catch { /* Unknown. */ }
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* Looking again decides. */ }
  let remaining: string | null;
  try { remaining = window.localStorage.getItem(STORAGE_KEY); } catch { removalAsked = { raw }; return "unconfirmed"; }
  if (remaining === null) { removalAsked = null; return "gone"; }
  // An old auto-save is never shown, but it is still on this device.
  if (isOldAutoSave(remaining)) { removalAsked = { raw: remaining }; return "unconfirmed"; }
  // The kept record is still on disk and still readable. Do not pretend it was withdrawn.
  removalAsked = before;
  return "kept";
}

function isOldAutoSave(stored: string): boolean {
  try { return stored.length <= MAX_ANSWERS_FILE_CHARS && parseChoices(JSON.parse(stored)) !== null; } catch { return false; }
}

// The old auto-save this tab has already asked to remove.
let sweeping: string | null = null;
/** Removes an old auto-save in the writers' turn, and only if it is still the one that was seen (Q03 J01-3, Q16 J01-6). */
function sweepOldSave(raw: string): void {
  if (sweeping === raw) return;
  sweeping = raw;
  void inTurn((alone) => {
    if ((alone || !locksHere()) && window.localStorage.getItem(STORAGE_KEY) === raw) window.localStorage.removeItem(STORAGE_KEY);
  }).catch(() => undefined);
}

/** The record was cleared, though not by this tab's doing: its copies here go too (Astra Q18 J01-11, J01-12). */
function clearedElsewhere() {
  const was = lastKept?.raw ?? null;
  const copied = copyOf !== null && copyOf.made === lastKept?.made;
  lastKept = namedHere = null;
  if (temporary && (from === "unsaved" || copied || sameChoices(contents(was)?.choices ?? null, temporary))) dropTemporary();
}

function dropTemporary() {
  temporary = from = meantToReplace = copyOf = null;
  temporaryFor = [];
}

// Answers that aren't kept never outlive the visit: a page brought back by Back or Forward has none, as after a reload,
// whichever page it was. They may have been cleared since (Astra roll-29 Q03 J01-2).
if (typeof window !== "undefined") window.addEventListener?.("pagehide", dropTemporary);

type Stored = { state: "none" | "damaged" | "blocked"; raw: string | null }
  | { state: "withdrawn"; raw: string; asked: boolean }
  | { state: "kept"; raw: string; choices: FirstPhoneChoices; children: number[]; made: string | null };

/**
 * What this device holds. "blocked" means the browser wouldn't say, which is never the same as nothing saved, or as
 * something damaged: a good record may be there (Astra roll-6 J01-2). "withdrawn" means that a record is there after a
 * removal that couldn't be confirmed: never shown, and never treated as absent (Q18 J01-2). `asked` is true when it is
 * certainly the record the adult asked to remove.
 */
export function storedAnswers(): Stored {
  if (typeof window === "undefined" || !KEEP_ANSWERS) return { state: "none", raw: null };
  let raw: string | null;
  try { raw = window.localStorage.getItem(STORAGE_KEY); } catch { return { state: "blocked", raw: null }; }
  if (raw === null) {
    removalAsked = null;
    if (lastKept !== null) clearedElsewhere();
    return { state: "none", raw };
  }
  if (namedHere && namedHere.raw !== raw) namedHere = null;
  if (removalAsked) {
    // Another record than the one to be removed was saved since, on purpose.
    if (removalAsked.raw !== null && removalAsked.raw !== raw) removalAsked = null;
    else return { state: "withdrawn", raw, asked: removalAsked.raw === raw };
  }
  // Old auto-saves had just the four answers. Do not reveal them on a shared browser. Reading only hides them.
  if (isOldAutoSave(raw)) { sweepOldSave(raw); return { state: "none", raw: null }; }
  if (raw.length > MAX_ANSWERS_FILE_CHARS) return { state: "damaged", raw };
  const kept = contents(raw);
  if (!kept) return { state: "damaged", raw };
  // Cleared and saved again since this tab last looked: nothing of the earlier record lives on (Q03 J01-5).
  if (lastKept && lastKept.made !== kept.made) clearedElsewhere();
  lastKept = { raw, made: kept.made };
  return { state: "kept", raw, ...kept };
}

/** Whether the kept record that a page began from has been cleared, even if other answers have been kept since. */
export function clearedSince(started: string | null): boolean {
  if (started === null) return false;
  const stored = storedAnswers();
  return stored.state === "none" || (stored.state === "withdrawn" && stored.asked) || (stored.state === "kept" && stored.made !== (contents(started)?.made ?? null));
}

/** Which record the kept answers are in, for a page that must notice when another takes its place. */
export const answersMark = (): string | null => contents(answersNow().record)?.made ?? null;

/** Where answers taken from this record came from. Null when it isn't one. */
function copyFrom(raw: string | null): typeof copyOf {
  const kept = contents(raw);
  return kept && { made: kept.made };
}

/** What a stored record holds, or null when it isn't one. */
function contents(raw: string | null) {
  try { return raw === null ? null : parseKeptChoices(JSON.parse(raw)); } catch { return null; }
}

export interface AnswersNow {
  choices: FirstPhoneChoices | null;
  /** The children an adult said these answers are for. */
  children: number[];
  /** The kept record that changing them would replace: null when nobody asked to keep these, or nothing is kept. */
  started: string | null;
  problem: "damaged" | "blocked" | null;
  /** The readable kept record, whatever this tab shows. */
  record: string | null;
  /** Why this tab's answers differ from the kept ones. Null when they are the kept ones, or nothing is kept. */
  beside: "file" | "unsaved" | "elsewhere" | null;
}
/** What this tab shows, from one look at the storage. Two looks could find two records (Q16 J01-1, second reading J01-3). */
export function answersNow(): AnswersNow {
  // Looked at first, always: another tab may have cleared the record that this tab's answers are a copy of.
  const stored = storedAnswers();
  const record = stored.state === "kept" ? stored.raw : null;
  if (temporary) {
    return { choices: { ...temporary, apps: [...temporary.apps] }, children: [...temporaryFor], started: from === "unsaved" ? meantToReplace : null,
      problem: null, record, beside: record === null ? null : from ?? "elsewhere" };
  }
  if (stored.state === "kept") {
    return { choices: stored.choices, children: namedHere ? [...namedHere.children] : stored.children, started: stored.raw, problem: null, record, beside: null };
  }
  return { choices: null, children: [], started: null, problem: stored.state === "none" || stored.state === "withdrawn" ? null : stored.state, record, beside: null };
}

/** This tab's answers, or the kept ones. Throws if the kept record is damaged. */
export function readAnswers() {
  const { choices, problem } = answersNow();
  if (problem === "damaged") throw new Error("Invalid saved choices");
  return choices;
}

export function answersKept() {
  return readAnswers() !== null && temporary === null;
}

/** AnswersNow.beside, for a caller that needs nothing else. */
export const besideKept = () => answersNow().beside;

/**
 * For a backup: the kept answers come first, because this tab's own may be in a file already. This tab's own are used
 * only when nothing is certainly kept, so a backup never holds them in place of others without a word (Q18 J01-2).
 */
export function answersToBackUp() {
  const stored = storedAnswers();
  if (stored.state === "kept") return stored.choices;
  if (stored.state !== "none") throw new Error("Could not read saved choices");
  return readAnswers();
}

/** The children an adult said the answers on show are for. Empty until they have. New answers start empty again. */
export const answersFor = (): number[] => answersNow().children;

/** The children already named for exactly these answers. Any other answers belong to nobody yet. */
export function childrenFor(choices: FirstPhoneChoices): number[] {
  const now = answersNow();
  return sameChoices(now.choices, choices) ? now.children : [];
}

/**
 * The adult says that these answers are for this child too. "saved" when the kept record, or this tab's own answers,
 * now say so. "here" when the kept record couldn't be changed, or store is off: only this tab remembers, until it is
 * reloaded. Call it in the writers' turn (lock.ts) to change the kept record.
 * False, with nothing changed, when the answers here are no longer these ones: another tab has kept others.
 * `seen` is the kept record the page began from. Another record with the same answers may be another child's, so nobody is
 * named on it (Astra roll-72 Q02 J01-2).
 */
export function answersAreFor(child: number, choices: FirstPhoneChoices, store = true, seen?: string | null): "saved" | "here" | false {
  const now = answersNow();
  if (!sameChoices(now.choices, choices)) return false;
  if (seen !== undefined && !temporary && (contents(seen)?.made ?? null) !== (contents(now.started)?.made ?? null)) return false;
  const children = [...new Set([...now.children, child])];
  if (temporary) { temporaryFor = children; return "saved"; }
  const kept = contents(now.record);
  if (!kept || now.record === null) return false;
  // Saving looks at the kept record itself: a name this tab only remembers still has to be saved.
  if (kept.children.includes(child)) return "saved";
  if (!store) { namedHere = { raw: now.record, children }; return "here"; }
  try {
    const record = write(kept.choices, children, kept.made);
    if (lastShown === now.record) lastShown = record;
    return "saved";
  } catch { namedHere = { raw: now.record, children }; return "here"; }
}

/** The one place that saves the record: straight over what is there, so a save that fails leaves it as it was. */
function write(choices: FirstPhoneChoices, children: readonly number[], made: string | null): string {
  const record = serialiseKeptChoices(choices, children, { id: newMark(), ...(made !== null && { made }) });
  window.localStorage.setItem(STORAGE_KEY, record);
  if (window.localStorage.getItem(STORAGE_KEY) !== record) throw new Error("Browser storage did not change");
  removalAsked = namedHere = null;
  lastKept = { raw: record, made };
  return record;
}

/** Whether two are the same record as it was kept, not cleared and kept again: every record begun has its own mark. */
const sameRecord = (a: string | null, b: string | null) => a === b || (contents(a)?.made ?? null) === (contents(b)?.made ?? undefined);

/** The same four answers, whoever they are for. */
export function sameChoices(a: FirstPhoneChoices | null, b: FirstPhoneChoices | null): boolean {
  return a !== null && b !== null && JSON.stringify(parseChoices(a)) === JSON.stringify(parseChoices(b));
}

/**
 * Whether two records say the same to a family: the same answers, for the same children, and one a later version of the
 * other. Saved again after a clear is another record, even with the same words: nobody here has seen it (roll-72 Q01 J01-11).
 */
export function sameContents(a: string | null, b: string | null): boolean {
  if (a === b) return true;
  const [one, two] = [contents(a), contents(b)];
  return !!one && !!two && one.made === two.made && sameChoices(one.choices, two.choices) && [...one.children].sort().join() === [...two.children].sort().join();
}

/** True when this device holds a readable kept record (the parent ticked Keep), whatever this tab shows. */
export function keptOnDevice(): boolean {
  return storedAnswers().state === "kept";
}

/** Something may be saved here that can't be read, so it must never be treated as nothing (Astra R10 J01-2). */
export function savedUnreadable(): boolean {
  const { state } = storedAnswers();
  return state !== "none" && state !== "kept";
}

/** The kept record this tab last put on show, which may have been replaced since. */
export const shownRecord = () => lastShown;
/** Only for a page that has just put this record's answers in front of the parent: reading a record isn't showing it. */
export const markShown = (raw: string | null) => { lastShown = raw; };

/** The kept record as stored, to hand back to keepAnswersFrom or clearAnswersFrom. Null when nothing readable is kept. */
export const keptRecord = (): string | null => answersNow().record;

/** Throws unless a saved record may be removed now: in the writers' turn, or in a browser where nothing can ever be saved. */
export function mayRemove(alone: boolean): void {
  if (!alone && locksHere()) throw new Error("Another tab may be writing");
}

/**
 * Keeps the answers on show, or stops keeping them, only while the device still holds the record this page last saw
 * (keptRecord). "changed", with nothing written, when another tab has kept others since, or has said that they are for
 * another child: the adult chooses first (Q03 J01-1). "gone" when the answers on show were cleared since: they don't
 * come back. Call it through inTurn, and pass on what that says.
 */
export function keepAnswersFrom(choices: FirstPhoneChoices, keep: boolean, seen: string | null, alone = true): "done" | "changed" | "gone" {
  if (keep && !alone) throw new Error("Another tab may be writing");
  mayRemove(alone);
  const own = temporary !== null;
  const stored = storedAnswers();
  // This tab's own answers have just gone with a clear made elsewhere: what is kept now, even the same four answers, is another record.
  if (own && !temporary) return "gone";
  if (stored.state === "blocked" || (stored.state === "withdrawn" && !stored.asked)) throw new Error("Could not read saved choices");
  if (!temporary && clearedSince(seen)) return "gone";
  if (stored.state === "kept" && stored.raw !== seen) {
    if (!sameChoices(stored.choices, choices)) {
      const was = temporary ? copyOf : copyFrom(seen);
      setTabAnswers(choices, null); // They are in no record now, so this tab holds them.
      copyOf = was;
      return "changed";
    }
    if (!keep && (!sameRecord(stored.raw, seen) || !sameContents(stored.raw, seen))) return "changed";
  }
  setAnswers(choices, keep);
  return "done";
}

/**
 * Clears this tab's answers and the kept record, the record only while it is still the one that was last on show.
 * "changed", with the record left alone, when another tab has saved another since, or named another child on it: the adult
 * sees it and decides again (Astra Q18 J01-10, Q03 J01-1). When the browser won't say what is kept, or it isn't this
 * tab's turn, only this tab's answers go, and it throws.
 */
export function clearAnswersFrom(seen: string | null, alone = true): "done" | "changed" {
  // While answers can't be kept, an earlier record is never shown, so Clear must not remove it unseen: it may be for
  // another child (Astra roll-24 Q04 J01-11). Only this tab's answers go.
  if (!KEEP_ANSWERS) {
    dropTemporary();
    return "done";
  }
  const stored = storedAnswers();
  // The same answers kept again after a clear are a new record, which nobody has asked to clear (Astra roll-72 Q02 J01-3).
  if (stored.state === "kept" && (!sameRecord(stored.raw, seen) || !sameContents(stored.raw, seen))) {
    dropTemporary(); // The adult asked for these to go, and the saved ones can only be shown without them.
    return "changed";
  }
  if (stored.state === "blocked" || (stored.state === "withdrawn" && !stored.asked)) {
    dropTemporary();
    namedHere = null;
    removalAsked ??= { raw: seen };
    throw new Error("Could not confirm that saved choices were cleared");
  }
  try { mayRemove(alone); } catch (error) { dropTemporary(); throw error; }
  setAnswers(null);
  return "done";
}

/** The answers this device keeps, whatever this tab shows. Null when there are none that can be read. */
export function keptChoices(): FirstPhoneChoices | null {
  const stored = storedAnswers();
  return stored.state === "kept" ? stored.choices : null;
}

/**
 * Called after a household restore, a clear or a sign-out, which have dealt with the saved record themselves, in the
 * writers' turn. This never touches it: a record found there by now is another tab's (Q03 J01-3). The file holds no
 * Keep tick, so its answers last for this tab only (practice check A08 F3).
 */
export function restoreTemporaryAnswers(choices: FirstPhoneChoices | null) {
  const next = checkedCopy(choices);
  // The caller has dealt with the record itself, so its going is not another tab's doing.
  lastKept = namedHere = null;
  temporary = next;
  temporaryFor = [];
  copyOf = null;
  from = next && "file";
  meantToReplace = null;
}

/**
 * Only in the writers' turn. With keep, the answers are written straight over whatever is kept, in one step: if that
 * fails, the earlier ones are still there (Astra roll-6 J01-4).
 * Without keep, any saved record must go too. Throws when it did not, or when the browser won't say: the parent is
 * never told answers were removed when that failed. When the browser won't say, the new answers still last for
 * this tab, so blocked storage doesn't stop a plan being made (Astra A05 J03-8). Clearing (null) always drops this
 * tab's own answers, even when the saved ones won't go (roll-6 J01-5).
 */
export function setAnswers(choices: FirstPhoneChoices | null, keep = false) {
  if (choices && !KEEP_ANSWERS) return setTabAnswers(choices, null);
  if (choices && keep) {
    // Ticking Keep on the answers already on show doesn't change whose they are.
    // Nor does it undo another tab's word on whose the same answers are.
    const now = answersNow();
    const kept = contents(now.record);
    // Only answers that came from this very record carry on in it. Answers from a file, or given here on their own, don't say
    // whose they are, so they take nobody from the record they replace, and begin a new one (Astra roll-72 Q02 J01-2, roll-102 Q03 J01-1).
    const same = kept !== null && (!temporary || (from === "unsaved" ? sameRecord(now.record, meantToReplace) : copyOf !== null && copyOf.made === kept.made));
    const theirs = same && sameChoices(kept.choices, choices) ? kept.children : [];
    const children = new Set([...(sameChoices(now.choices, choices) ? now.children : []), ...theirs]);
    lastShown = write(choices, [...children], same ? kept.made : newMark());
    dropTemporary();
    return;
  }
  const next = checkedCopy(choices);
  // Asked before the record goes: whose these are is remembered in it.
  const children = next ? childrenFor(next) : [];
  const cleared = clearStoredKey();
  if (cleared !== "kept" || !next) {
    temporary = next;
    temporaryFor = children;
    from = meantToReplace = copyOf = null;
  }
  if (cleared === "kept") throw new Error("Could not clear saved choices");
  if (cleared === "unconfirmed") throw new Error("Could not confirm that saved choices were cleared");
}

/**
 * Answers for this tab only. Whatever this device has saved stays as it is (Astra A05 J03-9). Throws when something is
 * saved that can't be read, so the parent is told; the answers still last for this tab.
 */
export function setTabAnswers(choices: FirstPhoneChoices, why: "file" | null = "file") {
  const unreadable = savedUnreadable();
  temporaryFor = why === "file" ? [] : childrenFor(choices);
  temporary = checkedCopy(choices);
  from = why;
  meantToReplace = copyOf = null;
  if (unreadable) throw new Error("Could not read saved choices");
}

/**
 * Changed answers. `started` is from answersNow(), when the parent began. The kept answers are replaced only when the
 * record is exactly the one the parent began from, its children included (Astra Q18 J01-1), and this tab holds the lock
 * (`alone`): this save is automatic, so nobody has been asked. Answers from a file, answers nobody asked to keep, and
 * answers begun before another tab kept or changed some, stay in this tab: only the parent's own choice saves them
 * (Astra R10 J01-1, roll-6 J01-1).
 * Returns what a next change starts from, found in the same turn (Q03 J01-2). "gone" when the answers they began from
 * were cleared while this waited: nothing is saved or shown again (Q03 J01-4).
 */
export function changeAnswers(choices: FirstPhoneChoices, started: string | null, alone = true): { started: string | null } | "gone" {
  const stored = storedAnswers();
  if (clearedSince(started)) return "gone";
  const inTab = (why: "unsaved" | null) => {
    temporaryFor = childrenFor(choices);
    temporary = checkedCopy(choices);
    from = why;
    meantToReplace = why && started;
    return { started: meantToReplace };
  };
  if (temporary && from !== "unsaved") return inTab(from as null);
  if (started === null || stored.state !== "kept" || stored.raw !== started) {
    // Another record kept since, even with the same answers, may be another child's: nobody named on it is named here.
    const theirs = !temporary && stored.state === "kept" && !sameRecord(stored.raw, started);
    const was = temporary ? copyOf : copyFrom(started);
    setTabAnswers(choices, null);
    copyOf = was;
    if (theirs) temporaryFor = [];
    return { started: null };
  }
  try {
    if (!alone) throw new Error("Another tab may be writing");
    setAnswers(choices, true);
    return { started: lastShown };
  } catch { return inTab("unsaved"); }
}
