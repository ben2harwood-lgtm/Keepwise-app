"use client";

import { KEEP_ANSWERS } from "./keep-switch";
import { MAX_ANSWERS_FILE_CHARS, STORAGE_KEY, parseChoices, parseKeptChoices, serialiseKeptChoices, type FirstPhoneChoices } from "./choices";

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;
// Set when a removal was asked for and couldn't be confirmed, so that record is never shown again. `raw` is the record it
// was meant for, or null when the browser wouldn't say. It decides only what is shown: what is stored is always looked up.
let removalAsked: { raw: string | null } | null = null;
// The kept record this tab last saw. When it goes, copies of it in this tab go too.
let lastKept: string | null = null;
// The kept record whose answers this tab last put on show. Only that one may be cleared without asking again.
let lastShown: string | null = null;
// Why this tab has answers of its own: they came from a file, or could not be saved over the kept ones.
let from: "file" | "unsaved" | null = null;
// For "unsaved": the kept record they were meant to replace, exactly as it was stored.
let meantToReplace: string | null = null;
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

/** Removes the saved record and looks again: "gone" only when the browser shows nothing there. */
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

/** The record has gone, though not by this tab's doing: its copies here go too (Astra Q18 J01-11, J01-12). */
function clearedElsewhere() {
  const was = lastKept;
  lastKept = namedHere = null;
  if (temporary && (from === "unsaved" || sameRecord(was, serialiseKeptChoices(temporary)))) dropTemporary();
}

function dropTemporary() {
  temporary = from = meantToReplace = null;
  temporaryFor = [];
}

// While answers can't be kept, they never outlive the visit: a page brought back by Back or Forward has none, as after a
// reload, whichever page it was (Astra roll-29 Q03 J01-2).
if (!KEEP_ANSWERS && typeof window !== "undefined") window.addEventListener?.("pagehide", dropTemporary);

type Stored = { state: "none" | "damaged" | "blocked"; raw: string | null }
  | { state: "withdrawn"; raw: string; asked: boolean }
  | { state: "kept"; raw: string; choices: FirstPhoneChoices; children: number[] };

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
  // Old auto-saves had just the four answers. Do not reveal them on a shared browser.
  if (isOldAutoSave(raw)) return clearStoredKey() === "gone" ? { state: "none", raw: null } : { state: "withdrawn", raw, asked: true };
  if (removalAsked) {
    // Another record than the one to be removed was saved since, on purpose.
    if (removalAsked.raw !== null && removalAsked.raw !== raw) removalAsked = null;
    else return { state: "withdrawn", raw, asked: removalAsked.raw === raw };
  }
  if (raw.length > MAX_ANSWERS_FILE_CHARS) return { state: "damaged", raw };
  try {
    const kept = parseKeptChoices(JSON.parse(raw));
    if (kept) { lastKept = raw; return { state: "kept", raw, ...kept }; }
  } catch { /* Damaged. */ }
  return { state: "damaged", raw };
}

/**
 * What this tab shows, from one look at the storage. Two looks could disagree, and a failed one would then pass for "no
 * answers". `started` is the kept record that changing them would replace, to hand back to changeAnswers: null when this
 * tab has answers of its own that nobody asked to keep, or nothing is kept.
 */
export function answersNow(): { choices: FirstPhoneChoices | null; started: string | null; problem: "damaged" | "blocked" | null } {
  // Looked at first, always: another tab may have cleared the record that this tab's answers are a copy of.
  const stored = storedAnswers();
  if (temporary) return { choices: { ...temporary, apps: [...temporary.apps] }, started: from === "unsaved" ? meantToReplace : null, problem: null };
  if (stored.state === "kept") return { choices: stored.choices, started: stored.raw, problem: null };
  return { choices: null, started: null, problem: stored.state === "none" || stored.state === "withdrawn" ? null : stored.state };
}

/** This tab's answers, or the kept ones. Throws if the kept record is damaged. */
export function readAnswers() {
  const stored = storedAnswers();
  if (temporary) return { ...temporary, apps: [...temporary.apps] };
  if (stored.state === "damaged") throw new Error("Invalid saved choices");
  return stored.state === "kept" ? stored.choices : null;
}

export function answersKept() {
  return readAnswers() !== null && temporary === null;
}

/**
 * Why this tab's answers differ from the kept ones: they came from a file, could not be saved, or were made before
 * another tab kept some ("elsewhere"). Null when nothing else is kept.
 */
export function besideKept(): "file" | "unsaved" | "elsewhere" | null {
  return keptOnDevice() && temporary ? from ?? "elsewhere" : null;
}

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
export function answersFor(): number[] {
  const stored = storedAnswers();
  if (temporary) return [...temporaryFor];
  if (stored.state !== "kept") return [];
  return namedHere?.raw === stored.raw ? [...namedHere.children] : stored.children;
}

/**
 * The adult says that these answers are for this child too. Kept answers remember it, or this tab does if they can't.
 * Call it in the lock (lock.ts) to change the kept record; with store off, only this tab remembers.
 * False, with nothing changed, when the answers here are no longer these ones: another tab has kept others.
 */
export function answersAreFor(child: number, choices: FirstPhoneChoices, store = true): boolean {
  if (!sameChoices(answersNow().choices, choices)) return false;
  if (temporary) {
    temporaryFor = [...new Set([...temporaryFor, child])];
    return true;
  }
  const stored = storedAnswers();
  if (stored.state !== "kept" || !sameChoices(stored.choices, choices)) return false;
  // Saving looks at the kept record itself: a name this tab only remembers still has to be saved.
  if ((store ? stored.children : answersFor()).includes(child)) return true;
  const children = [...new Set([...answersFor(), child])];
  if (!store) { namedHere = { raw: stored.raw, children }; return true; }
  const record = serialiseKeptChoices(stored.choices, children);
  try {
    window.localStorage.setItem(STORAGE_KEY, record);
    if (lastShown === stored.raw) lastShown = record;
  } catch { namedHere = { raw: stored.raw, children }; }
  return true;
}

/** The same four answers, whoever they are for. */
export function sameChoices(a: FirstPhoneChoices | null, b: FirstPhoneChoices | null): boolean {
  return a !== null && b !== null && JSON.stringify(parseChoices(a)) === JSON.stringify(parseChoices(b));
}

/** Whether two kept records, as stored, hold the same answers. */
function sameRecord(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return false;
  try { return a === b || sameChoices(parseKeptChoices(JSON.parse(a))?.choices ?? null, parseKeptChoices(JSON.parse(b))?.choices ?? null); }
  catch { return false; }
}

/** The children already named for exactly these answers. Any other answers belong to nobody yet. */
export function childrenFor(choices: FirstPhoneChoices): number[] {
  return sameChoices(answersNow().choices, choices) ? answersFor() : [];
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
export function keptRecord(): string | null {
  const stored = storedAnswers();
  return stored.state === "kept" ? stored.raw : null;
}

/**
 * Keeps the answers on show, or stops keeping them, only while the device still holds the record this page last saw
 * (keptRecord). "changed", with nothing written, when another tab has kept others since: the adult chooses first.
 * "gone" when the answers on show were cleared since: they don't come back.
 */
export function keepAnswersFrom(choices: FirstPhoneChoices, keep: boolean, seen: string | null): "done" | "changed" | "gone" {
  const stored = storedAnswers();
  if (stored.state === "blocked" || (stored.state === "withdrawn" && !stored.asked)) throw new Error("Could not read saved choices");
  if (stored.state === "none" && seen !== null && !temporary) return "gone";
  if (stored.state === "kept" && stored.raw !== seen && !sameChoices(stored.choices, choices)) {
    setTabAnswers(choices, null); // They are in no record now, so this tab holds them.
    return "changed";
  }
  setAnswers(choices, keep);
  return "done";
}

/**
 * Clears this tab's answers and the kept record, the record only while it is still the one that was last on show.
 * "changed", with the record left alone, when another tab has saved another since: the adult sees it and decides again (Astra Q18 J01-10). When the
 * browser won't say what is kept, only this tab's answers go, and it throws.
 */
export function clearAnswersFrom(seen: string | null): "done" | "changed" {
  // While answers can't be kept, an earlier record is never shown, so Clear must not remove it unseen: it may be for
  // another child (Astra roll-24 Q04 J01-11). Only this tab's answers go.
  if (!KEEP_ANSWERS) {
    dropTemporary();
    return "done";
  }
  const stored = storedAnswers();
  if (stored.state === "kept" && stored.raw !== seen) {
    dropTemporary(); // The adult asked for these to go, and the saved ones can only be shown without them.
    return "changed";
  }
  if (stored.state === "blocked" || (stored.state === "withdrawn" && !stored.asked)) {
    dropTemporary();
    namedHere = null;
    removalAsked ??= { raw: seen };
    throw new Error("Could not confirm that saved choices were cleared");
  }
  setAnswers(null);
  return "done";
}

/** The answers this device keeps, whatever this tab shows. Null when there are none that can be read. */
export function keptChoices(): FirstPhoneChoices | null {
  const stored = storedAnswers();
  return stored.state === "kept" ? stored.choices : null;
}

/**
 * Called after a household restore, a clear or a sign-out. By default it also removes any saved record, so none can
 * come back. A restore passes keepStored: it has already dealt with the saved record, and the file holds no Keep tick,
 * so its answers last for this tab only (practice check A08 F3).
 * Throws when a record it was asked to remove may still be there.
 */
export function restoreTemporaryAnswers(choices: FirstPhoneChoices | null, { keepStored = false } = {}) {
  const next = checkedCopy(choices);
  const cleared = keepStored ? "gone" : clearStoredKey();
  // The caller has dealt with the record itself, so its going is not another tab's doing.
  lastKept = namedHere = null;
  temporary = next;
  temporaryFor = [];
  from = next && "file";
  meantToReplace = null;
  if (cleared !== "gone") throw new Error("Could not confirm that saved choices were cleared");
}

/**
 * With keep, the answers are written straight over whatever is kept, in one step: if that fails, the earlier ones are
 * still there (Astra roll-6 J01-4).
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
    const stored = storedAnswers();
    const children = stored.state === "kept" && sameChoices(stored.choices, choices) ? stored.children : [];
    const record = serialiseKeptChoices(choices, [...new Set([...childrenFor(choices), ...children])]);
    window.localStorage.setItem(STORAGE_KEY, record);
    removalAsked = namedHere = null;
    lastKept = lastShown = record;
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
    from = meantToReplace = null;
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
  temporaryFor = childrenFor(choices);
  temporary = checkedCopy(choices);
  from = why;
  meantToReplace = null;
  if (unreadable) throw new Error("Could not read saved choices");
}

/**
 * Changed answers. `started` is from answersNow(), when the parent began. The kept answers are replaced only when the
 * record is exactly the one the parent began from, its children included (Astra Q18 J01-1), and this tab holds the lock
 * (`alone`): this save is automatic, so nobody has been asked. Answers from a file, answers nobody asked to keep, and
 * answers begun before another tab kept or changed some, stay in this tab: only the parent's own choice saves them
 * (Astra R10 J01-1, roll-6 J01-1).
 */
export function changeAnswers(choices: FirstPhoneChoices, started: string | null, alone = true) {
  const stored = storedAnswers();
  if (temporary && from !== "unsaved") {
    temporaryFor = childrenFor(choices);
    temporary = checkedCopy(choices);
    return;
  }
  if (started === null || stored.state !== "kept" || stored.raw !== started) return setTabAnswers(choices, null);
  try {
    if (!alone) throw new Error("Another tab may be writing");
    setAnswers(choices, true);
  } catch {
    temporaryFor = childrenFor(choices);
    temporary = checkedCopy(choices);
    from = "unsaved";
    meantToReplace = started;
  }
}
