/**
 * The longest the store app may reopen the household plan offline after the last online check (A4).
 * The one place this window is set: the server measures it on its own clock (lib/household/browser-session.ts)
 * and the app refuses any saved pass that claims longer (lib/household/browser-privacy.ts).
 * Today it equals the sign-in's own length (SESSION_MAX_AGE in lib/auth/policy.ts, one hour).
 */
export const OFFLINE_WINDOW_MS = 60 * 60 * 1000;
