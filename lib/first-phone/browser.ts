"use client";

import { MAX_ANSWERS_FILE_CHARS, STORAGE_KEY, parseChoices, serialiseKeptChoices, type FirstPhoneChoices } from "./choices";

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;
// Set when a saved record could not be removed, so it is never shown as if it were cleared.
let storageClearFailed = false;

function checkedCopy(choices: FirstPhoneChoices | null): FirstPhoneChoices | null {
  if (choices === null) return null;
  const checked = parseChoices(choices);
  if (!checked) throw new Error("Invalid saved choices");
  return { ...checked, apps: [...checked.apps] };
}

function clearStoredKey(): boolean {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    storageClearFailed = false;
    return true;
  } catch {
    storageClearFailed = true;
    return false;
  }
}

export function readAnswers() {
  if (temporary) return { ...temporary, apps: [...temporary.apps] };
  return readStored();
}

/** The answers kept on this device, ignoring this tab's answers. Throws if the kept record can't be read. */
function readStored() {
  if (storageClearFailed || typeof window === "undefined") return null;
  let stored: string | null;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (stored === null) return null;
  // A backup must not silently omit a corrupt saved record.
  if (stored.length > MAX_ANSWERS_FILE_CHARS) throw new Error("Invalid saved choices");
  const record = JSON.parse(stored);
  // Old auto-saves had just the four answers. Do not reveal them on a shared browser.
  if (parseChoices(record)) {
    clearStoredKey();
    return null;
  }
  const answers = record?.keep === true && Object.keys(record).length === 2 && parseChoices(record.choices);
  if (!answers) throw new Error("Invalid saved choices");
  return { ...answers, apps: [...answers.apps] };
}

export function answersKept() {
  return temporary === null && readAnswers() !== null;
}

/** True when this device holds a readable kept record (the parent ticked Keep), whatever this tab shows. */
export function keptOnDevice(): boolean {
  try { return readStored() !== null; } catch { return false; }
}

/**
 * Called after a household restore, a clear or a sign-out. By default it also removes any saved record, so none can
 * come back. A restore passes keepStored: the file holds no Keep tick, so its answers last for this tab only, and the
 * answers this device was keeping stay until the parent's own Keep tick replaces them (practice check A08 F3).
 */
export function restoreTemporaryAnswers(choices: FirstPhoneChoices | null, { keepStored = false } = {}) {
  const next = checkedCopy(choices);
  if (!keepStored) clearStoredKey();
  temporary = next;
}

export function setAnswers(choices: FirstPhoneChoices | null, keep = false) {
  if (choices && keep) {
    window.localStorage.setItem(STORAGE_KEY, serialiseKeptChoices(choices));
    storageClearFailed = false;
    temporary = null;
  } else {
    const next = checkedCopy(choices);
    const previousClearFailed = storageClearFailed;
    if (!clearStoredKey()) {
      let stillKept = false;
      try {
        const remaining = window.localStorage.getItem(STORAGE_KEY);
        if (remaining !== null) {
          let legacy = false;
          try {
            legacy = remaining.length <= MAX_ANSWERS_FILE_CHARS && parseChoices(JSON.parse(remaining)) !== null;
          } catch { /* a corrupt record counts as still stored */ }
          // An old auto-save is already hidden, so it does not block saving temporary answers.
          stillKept = !legacy;
        }
      } catch { /* unreadable */ }
      if (stillKept) {
        // The kept record is still on disk and still readable. Do not pretend it was withdrawn.
        storageClearFailed = previousClearFailed;
        throw new Error("Could not clear saved choices");
      }
    }
    temporary = next;
  }
}
