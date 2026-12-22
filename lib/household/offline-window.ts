/**
 * How long the store app may reopen the household plan offline after the last online check (A4). The server measures
 * the time left on its own clock (lib/household/browser-session.ts) and the app counts from when it asked.
 * An hour, the sign-in's own length (SESSION_MAX_AGE in lib/auth/policy.ts), unless the adult ticked "Keep me signed in".
 */
export const OFFLINE_WINDOW_MS = 60 * 60 * 1000;
/** With the tick, 7 days (Ben, 21 Dec 2026). The server also ends it 30 days after the last emailed link or code. */
export const OFFLINE_KEPT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
