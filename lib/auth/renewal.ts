/**
 * "Keep me signed in" (Ben, 21 Dec 2026). The provider's access token lasts an hour. When the adult ticks the box, a
 * second cookie holds the provider's renewal token, and middleware.ts swaps it for a new hour until 30 days after the
 * last emailed code. The limit is read from the token here, never from the cookie's date, and never extends.
 * Edge-safe: no Node built-ins, because middleware imports this file.
 */
import { supabaseUrl } from "../supabase-url";

/** How the names of a sign-in's three cookies start. Its id follows (SignIn, below). */
export const SESSION_COOKIE = "kw_adult_session";
export const RENEW_COOKIE = "kw_adult_renew";
/**
 * Set only by a sign-in and removed by a sign-out, never by a renewal. Its random value also starts the renewal cookie.
 * A renewal already under way when the adult signs out can put its cookies back afterwards, but not this one, so they
 * are refused.
 */
export const KEPT_COOKIE = "kw_adult_kept";
/**
 * Which sign-in this browser uses: the last one whose answer reached it. Every sign-in replaces it, and nothing removes
 * it, not even a sign-out. When two sign-ins cross, both leave their cookies here. The one this doesn't name is over for
 * good, so it can't come back when the other one ends (Astra roll-44 Q02 J01-1, Q03 J01-3). It holds only a time and a
 * random number, never whose sign-in it is, and lasts as long as any sign-in can.
 */
export const CURRENT_COOKIE = "kw_adult_current";
/** Remembers the tick from the email request until the link or code is used (path /auth, ten minutes). */
export const KEEP_COOKIE = "kw_auth_keep";
export const KEEP_SECONDS = 30 * 24 * 60 * 60;
/** Paying, restarting renewal and getting a gift code ask for a new emailed code when the last one is older than this. */
export const PAY_FRESH_SECONDS = 60 * 60;
/** Where the account download goes first when the sign-in is older than that. It needs the same proof as a payment. */
export const DOWNLOAD_AGAIN = "/sign-in?reason=pay&next=%2Faccount";
/** Renew a little early, so the token can't run out between here and the page. */
const EARLY_SECONDS = 60;
const RENEW_TIMEOUT_MS = 5000;

export function tokenClaims(token: string): Record<string, unknown> | null {
  if (token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every(Boolean)) return null;
  try {
    const bytes = Uint8Array.from(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === "object" && !Array.isArray(claims) ? claims as Record<string, unknown> : null;
  } catch { return null; }
}
const time = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
export const tokenTime = (token: string, field: "iat" | "exp"): number | null => time(tokenClaims(token)?.[field]);

/** The provider's names for a sign-in with an emailed link or code (supabase.com/docs/guides/auth/jwt-fields). */
const EMAIL_METHODS: ReadonlySet<unknown> = new Set(["otp", "magiclink", "email/signup", "invite", "recovery", "email_change"]);
/**
 * When the adult last proved the email address was theirs, in seconds. Renewal gives a token a new issue time, so
 * anything that needs a recent sign-in must use this and never `iat`. Null when the provider did not say.
 */
export function provedAt(token: string): number | null {
  const claims = tokenClaims(token);
  if (!claims || !Array.isArray(claims.amr)) return null;
  const times = claims.amr.flatMap(entry => entry && typeof entry === "object" && EMAIL_METHODS.has(entry.method)
    ? time(entry.timestamp) ?? [] : []);
  return times.length ? Math.max(...times) : null;
}
/** Seconds of the 30 days left; 0 when they are over, or when the sign-in time is missing or in the future. */
export function keepSecondsLeft(token: string, now = Date.now()): number {
  const proved = provedAt(token);
  const seconds = Math.floor(now / 1000);
  if (proved === null || proved > seconds + EARLY_SECONDS) return 0;
  return Math.max(0, Math.min(KEEP_SECONDS, proved + KEEP_SECONDS - seconds));
}
export function recentlyProved(at: number | undefined, withinSeconds: number, now = Date.now()): boolean {
  if (!at || !Number.isSafeInteger(at)) return false;
  const age = now - at * 1000;
  return age >= 0 && age < withinSeconds * 1000;
}

const validRenewToken = (value: string | undefined): value is string => !!value && /^[A-Za-z0-9._~-]{8,4096}$/.test(value);
export function needsRenewal(session: string | undefined, renew: string | undefined, now = Date.now()): boolean {
  if (!renew) return false;
  const expires = session ? tokenTime(session, "exp") : null;
  return expires === null || expires * 1000 <= now + EARLY_SECONDS * 1000;
}

export type Renewal =
  | { status: "renewed"; session: string; renew: string; sessionSeconds: number; keepSeconds: number }
  /** Signed out elsewhere, account deleted, or the 30 days are over. */
  | { status: "ended" }
  /** The provider could not be reached, or its answer can't be used. Keep the cookie and try again on the next page. */
  | { status: "unavailable" };

/**
 * The sign-in service's answers that end this renewal token for good (supabase/auth internal/tokens/service.go and
 * internal/api/errorcodes.go): the token is gone or was reused, its session ended, or the account is banned.
 */
export const ENDED_RENEWAL_CODES = new Set([
  "refresh_token_not_found", "refresh_token_already_used", "session_not_found", "session_expired", "user_banned",
]);

/**
 * True only when the sign-in service itself says this token is finished. A page from a proxy or firewall, a complaint
 * about our key, or any other error code (rate limits, validation, an outage it names) can carry the same status, and
 * must not sign anyone out. The code is `error_code` in the unversioned format and `code` in the 2024-01-01 one.
 */
async function refused(response: Response): Promise<boolean> {
  if (![400, 401, 403, 404, 422].includes(response.status)) return false;
  const body = await response.json().catch(() => null) as { error_code?: unknown; code?: unknown; error?: unknown } | null;
  const code = typeof body?.error_code === "string" ? body.error_code : typeof body?.code === "string" ? body.code : null;
  return (code !== null && ENDED_RENEWAL_CODES.has(code)) || body?.error === "invalid_grant";
}

/**
 * One exchange with the provider. Supabase accepts the token before the current one, at any time, and answers with the
 * current one, so tabs renewing together and a lost answer are both safe. It accepts older ones for ten seconds. Any
 * other reuse ends the session (supabase.com/docs/guides/auth/sessions, read 21 Dec 2026).
 */
export async function renewSession(renew: string, env = process.env, now = Date.now()): Promise<Renewal> {
  if (!validRenewToken(renew)) return { status: "ended" };
  const url = supabaseUrl(env);
  const key = env.SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { status: "unavailable" };
  try {
    const target = new URL("/auth/v1/token?grant_type=refresh_token", url);
    // Never follow a redirect with a token. Cloudflare refuses the "error" setting, so a redirect comes back as a 3xx,
    // which is not ok (tests/worker/outbound.test.ts).
    const response = await fetch(target, {
      method: "POST", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(RENEW_TIMEOUT_MS),
      headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: renew }),
    });
    if (!response.ok) return { status: await refused(response) ? "ended" : "unavailable" };
    const body = await response.json() as { access_token?: unknown; refresh_token?: unknown };
    if (typeof body.access_token !== "string" || typeof body.refresh_token !== "string" || !validRenewToken(body.refresh_token)) {
      return { status: "unavailable" };
    }
    const expires = tokenTime(body.access_token, "exp");
    const sessionSeconds = expires === null ? 0 : Math.min(3600, Math.floor(expires - now / 1000));
    const proved = provedAt(body.access_token);
    // An answer that doesn't say when the adult signed in, or how long it lasts, doesn't show that the 30 days are over
    // (R69 J01-4). Its tokens are refused and never stored. The cookie here still works: the provider takes the token
    // before the current one at any time, so the next page asks again. The cookie's own date still ends it at 30 days,
    // the adult has no session until an answer is right, and signing in with a new code replaces it at once.
    if (proved === null || proved > now / 1000 + EARLY_SECONDS) return { status: "unavailable" };
    if (sessionSeconds <= 0) return { status: "unavailable" };
    const keepSeconds = keepSecondsLeft(body.access_token, now);
    if (keepSeconds <= 0) {
      // The provider has just renewed a sign-in that is over here, so end it there too.
      await fetch(new URL("/auth/v1/logout?scope=local", url), {
        method: "POST", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(RENEW_TIMEOUT_MS),
        headers: { apikey: key, Authorization: `Bearer ${body.access_token}` },
      }).catch(() => null);
      return { status: "ended" };
    }
    return { status: "renewed", session: body.access_token, renew: body.refresh_token,
      sessionSeconds: Math.min(sessionSeconds, keepSeconds), keepSeconds };
  } catch { return { status: "unavailable" }; }
}

const MARK = /^[a-f0-9]{32}$/;
const random = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
export const newKeptMark = () => random(16);
export const renewCookieValue = (mark: string, token: string) => `${mark}.${token}`;

type RequestCookies = { getAll(): { name: string; value: string }[] };
/**
 * One sign-in in this browser. Its three cookies carry its own id in their names, so an answer that arrives late can
 * remove or renew only the sign-in it was about, never one that began since (Astra Q12 J01-11).
 */
export interface SignIn { id: string; session?: string; renew?: string; kept?: string }
const NAMED = /^kw_adult_(session|renew|kept)-([a-f0-9]{36})$/;
/** The part of an id that says whose sign-in it is: the start of the adult's opaque name (lib/household/adult-tag.ts). */
const whose = (tag: string) => { try { return hex(Uint8Array.from(atob(tag).slice(0, 8), c => c.charCodeAt(0))); } catch { return ""; } };
/** When it began, then something random, then whose it is. Ids sort by time. */
export const newSignInId = (tag: string, now = Date.now()) => now.toString(16).padStart(12, "0") + random(4) + whose(tag);
/** What CURRENT_COOKIE holds for it: the id without whose it is. */
export const currentMark = (id: string) => id.slice(0, 20);
/** Whether this sign-in is that adult's, read from its name. The server put it there once it had checked them. */
export const belongsTo = (signIn: SignIn, tag: string) => tag.length === 44 && signIn.id.slice(20) === whose(tag);

/** Every sign-in whose cookies are here, newest first. More than one only after answers crossed, and signInHere picks one. */
export function signIns(cookies: RequestCookies): SignIn[] {
  const found = new Map<string, SignIn>();
  for (const { name, value } of cookies.getAll()) {
    const [, part, id] = NAMED.exec(name) ?? [];
    if (id && value) found.set(id, { ...found.get(id), id, [part]: value });
  }
  return [...found.values()].sort((a, b) => (a.id < b.id ? 1 : -1));
}
/** The provider's renewal token and the sign-in it belongs to. */
function readRenewCookie(value: string | undefined): { mark: string; token: string } | null {
  if (!value || !MARK.test(value.slice(0, 32)) || value[32] !== ".") return null;
  return { mark: value.slice(0, 32), token: value.slice(33) };
}
/** True when a renewal cookie is here without the mark it came with: this browser has signed out since. */
export const signedOutSince = (signIn: SignIn): boolean =>
  !!signIn.renew && readRenewCookie(signIn.renew)?.mark !== (signIn.kept ?? "");
/** True when this sign-in can never be used here again: this browser has signed out since, or another sign-in replaced it. */
export function overHere(cookies: RequestCookies, signIn: SignIn): boolean {
  return cookies.getAll().find(({ name }) => name === CURRENT_COOKIE)?.value !== currentMark(signIn.id) || signedOutSince(signIn);
}
/** The sign-in this browser uses now. Never an older one, nor one that a late renewal put back after a sign-out. */
export const signInHere = (cookies: RequestCookies): SignIn | null =>
  signIns(cookies).find(signIn => (signIn.session || signIn.renew) && !overHere(cookies, signIn)) ?? null;
/** What middleware.ts may renew. Null when the adult did not ask to stay signed in, or has signed out since. */
export const keptSignIn = (signIn: SignIn | null): { mark: string; token: string } | null =>
  signIn && !signedOutSince(signIn) ? readRenewCookie(signIn.renew) : null;
/**
 * A token the provider will accept for ending a sign-in. When the hour is over it renews once, only in memory: the
 * new cookies are never sent, because the browser is being signed out. Null when there is none to be had. It takes
 * cookies left by a late renewal too, so signing out again ends those as well.
 */
export async function tokenToRevoke(signIn: SignIn): Promise<string | null> {
  const renew = readRenewCookie(signIn.renew)?.token;
  if (!renew || !needsRenewal(signIn.session, renew)) return signIn.session ?? null;
  const renewal = await renewSession(renew);
  return renewal.status === "renewed" ? renewal.session : null;
}
