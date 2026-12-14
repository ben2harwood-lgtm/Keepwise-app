"use client";

import { MAX_ANSWERS_FILE_CHARS, STORAGE_KEY, parseChoices, serialiseKeptChoices, type FirstPhoneChoices } from "./choices";

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;

export function readAnswers() {
  if (temporary) return temporary;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === null) return null;
  // A backup must not silently omit a corrupt saved record.
  if (stored.length > MAX_ANSWERS_FILE_CHARS) throw new Error("Invalid saved choices");
  const record = JSON.parse(stored);
  // Old auto-saves had just the four answers. Do not reveal them on a shared browser.
  if (parseChoices(record)) {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
  const answers = record?.keep === true && Object.keys(record).length === 2 && parseChoices(record.choices);
  if (!answers) throw new Error("Invalid saved choices");
  return answers;
}

export function answersKept() {
  return temporary === null && readAnswers() !== null;
}

/** Called only after a household restore or clear has removed the stored record atomically. */
export function restoreTemporaryAnswers(choices: FirstPhoneChoices | null) {
  temporary = choices;
}

export function setAnswers(choices: FirstPhoneChoices | null, keep = false) {
  if (choices && keep) {
    window.localStorage.setItem(STORAGE_KEY, serialiseKeptChoices(choices));
    temporary = null;
  } else {
    temporary = choices;
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
