"use client";

import { STORAGE_KEY, parseAnswersFile, serialiseChoices, type FirstPhoneChoices } from "./choices";

// Client navigation keeps this tab's answers in memory. Reloading drops them.
let temporary: FirstPhoneChoices | null = null;

export function readAnswers() {
  if (temporary) return temporary;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === null) return null;
  // A backup must not silently omit a corrupt saved record.
  const answers = parseAnswersFile(stored);
  if (!answers) throw new Error("Invalid saved choices");
  return answers;
}

export function answersKept() {
  return temporary === null;
}

/** A household restore or clear has already replaced the stored answers atomically. */
export function forgetTemporaryAnswers() {
  temporary = null;
}

export function setAnswers(choices: FirstPhoneChoices | null, keep = false) {
  if (choices && keep) {
    window.localStorage.setItem(STORAGE_KEY, serialiseChoices(choices));
    temporary = null;
  } else {
    temporary = choices;
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
