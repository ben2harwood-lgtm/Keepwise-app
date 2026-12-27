import type { FirstConcern, PersonId } from "./state";

/**
 * Set-up's concern, for this tab's memory only. Cleared on reload; never written to storage or sent. Its own module, so
 * the household page's clear and restore can forget it without importing the plan (Astra B05 J05-21).
 */
let remembered: { concern: FirstConcern; person: PersonId } | null = null;
export function rememberConcern(concern: FirstConcern | null, person?: PersonId) {
  remembered = concern && person ? { concern, person } : null;
}
export const setupConcern = () => remembered;
