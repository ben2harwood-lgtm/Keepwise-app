"use client";

import { MAX_ANSWERS_FILE_CHARS, STORAGE_KEY, parseChoices, serialiseKeptChoices, type FirstPhoneChoices } from "./choices";

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;
// Set when a saved record could not be removed, so it is never shown as if it were cleared.
let storageClearFailed = false;
// Why this tab has answers of its own: they came from a file, or could not be saved over the kept ones.
let from: "file" | "unsaved" | null = null;
// For "unsaved": the kept record they were meant to replace, exactly as it was stored.
let meantToReplace: string | null = null;

function checkedCopy(choices: FirstPhoneChoices | null): FirstPhoneChoices | null {
  if (choices === null) return null;
  const checked = parseChoices(choices);
  if (!checked) throw new Error("Invalid saved choices");
  return { ...checked, apps: [...checked.apps] };
}

/** Removes the saved record and looks again: "gone" only when the browser shows nothing there. */
function clearStoredKey(): "gone" | "kept" | "unconfirmed" {
  if (typeof window === "undefined") return "gone";
  const before = storageClearFailed;
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* Looking again decides. */ }
  let remaining: string | null;
  try { remaining = window.localStorage.getItem(STORAGE_KEY); } catch { storageClearFailed = true; return "unconfirmed"; }
  if (remaining === null) { storageClearFailed = false; return "gone"; }
  // An old auto-save is never shown, but it is still on this device.
  if (isOldAutoSave(remaining)) { storageClearFailed = true; return "unconfirmed"; }
  // The kept record is still on disk and still readable. Do not pretend it was withdrawn.
  storageClearFailed = before;
  return "kept";
}

function isOldAutoSave(stored: string): boolean {
  try { return stored.length <= MAX_ANSWERS_FILE_CHARS && parseChoices(JSON.parse(stored)) !== null; } catch { return false; }
}

type Stored = { state: "none" | "damaged" | "blocked"; raw: string | null } | { state: "kept"; raw: string; choices: FirstPhoneChoices };

/**
 * What this device holds. "blocked" means the browser wouldn't say, which is never the same as nothing saved, or as
 * something damaged: a good record may be there (Astra roll-6 J01-2).
 */
export function storedAnswers(): Stored {
  if (typeof window === "undefined") return { state: "none", raw: null };
  let raw: string | null;
  try { raw = window.localStorage.getItem(STORAGE_KEY); } catch { return { state: storageClearFailed ? "none" : "blocked", raw: null }; }
  if (raw === null) storageClearFailed = false;
  if (raw === null || storageClearFailed) return { state: "none", raw: null };
  if (raw.length > MAX_ANSWERS_FILE_CHARS) return { state: "damaged", raw };
  try {
    const record = JSON.parse(raw);
    // Old auto-saves had just the four answers. Do not reveal them on a shared browser.
    if (parseChoices(record)) { clearStoredKey(); return { state: "none", raw: null }; }
    const choices = record?.keep === true && Object.keys(record).length === 2 && parseChoices(record.choices);
    if (choices) return { state: "kept", raw, choices: { ...choices, apps: [...choices.apps] } };
  } catch { /* Damaged. */ }
  return { state: "damaged", raw };
}

/** This tab's answers, or the kept ones. Throws if the kept record is damaged. */
export function readAnswers() {
  if (temporary) return { ...temporary, apps: [...temporary.apps] };
  const stored = storedAnswers();
  if (stored.state === "damaged") throw new Error("Invalid saved choices");
  return stored.state === "kept" ? stored.choices : null;
}

export function answersKept() {
  return temporary === null && readAnswers() !== null;
}

/**
 * Why this tab's answers differ from the kept ones: they came from a file, could not be saved, or were made before
 * another tab kept some ("elsewhere"). Null when nothing else is kept.
 */
export function besideKept(): "file" | "unsaved" | "elsewhere" | null {
  return temporary && keptOnDevice() ? from ?? "elsewhere" : null;
}

/**
 * For a backup: the kept answers come first, because this tab's own may be in a file already. Throws when the browser
 * won't say what is kept, so a backup never holds other answers in their place without a word.
 */
export function answersToBackUp() {
  const stored = storedAnswers();
  if (stored.state === "blocked") throw new Error("Could not read saved choices");
  return stored.state === "kept" ? stored.choices : readAnswers();
}

/** True when this device holds a readable kept record (the parent ticked Keep), whatever this tab shows. */
export function keptOnDevice(): boolean {
  return storedAnswers().state === "kept";
}

/** Something may be saved here that can't be read, so it must never be treated as nothing (Astra R10 J01-2). */
export function savedUnreadable(): boolean {
  const { state } = storedAnswers();
  return state === "damaged" || state === "blocked" || storageClearFailed;
}

/**
 * The kept record that answers being changed now would replace, to hand back to changeAnswers. Null when this tab has
 * answers of its own that nobody asked to keep, or nothing is kept.
 */
export function startingRecord(): string | null {
  if (temporary) return from === "unsaved" ? meantToReplace : null;
  const stored = storedAnswers();
  return stored.state === "kept" ? stored.raw : null;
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
  temporary = next;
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
  if (choices && keep) {
    window.localStorage.setItem(STORAGE_KEY, serialiseKeptChoices(choices));
    storageClearFailed = false;
    temporary = from = meantToReplace = null;
    return;
  }
  const next = checkedCopy(choices);
  const cleared = clearStoredKey();
  if (cleared !== "kept" || !next) {
    temporary = next;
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
  temporary = checkedCopy(choices);
  from = why;
  meantToReplace = null;
  if (unreadable) throw new Error("Could not read saved choices");
}

/**
 * Changed answers. `started` is startingRecord() from when the parent began. The kept answers are replaced only when
 * they are the very ones the parent began from. Answers from a file, answers nobody asked to keep, and answers begun
 * before another tab kept or changed some, stay in this tab: only the parent's own choice saves them (Astra R10 J01-1,
 * roll-6 J01-1).
 */
export function changeAnswers(choices: FirstPhoneChoices, started: string | null) {
  if (temporary && from !== "unsaved") {
    temporary = checkedCopy(choices);
    return;
  }
  const stored = storedAnswers();
  if (started === null || stored.state !== "kept" || stored.raw !== started) return setTabAnswers(choices, null);
  try { setAnswers(choices, true); } catch {
    temporary = checkedCopy(choices);
    from = "unsaved";
    meantToReplace = started;
  }
}
