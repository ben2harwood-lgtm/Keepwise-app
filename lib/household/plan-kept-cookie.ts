import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Plan reminders (lib/household/reminders-switch.ts). Set by the server, unreadable by page scripts, and only after the
 * adult turned reminders on and has saved choices here. It says only that this browser held saved choices for this
 * adult, so a page can say when they are missing (Safari's storage rule, webkit.org/?p=10218, removes what pages keep,
 * but not cookies the server set).
 *
 * Astra A08 J06-6: no plain digest of the account id. Each browser gets a fresh random value, and the cookie holds that
 * value with a keyed MAC (HMAC-SHA256 with PLAN_KEPT_SECRET, known only to the server) over it and the account id. The
 * same adult's cookies in two browsers share nothing, and nobody without the key can link one to an account. Only a
 * yes or no ever goes back to the page (lib/household/browser-session.ts).
 */
export const PLAN_KEPT_COOKIE = "kw_plan_kept";
/** The longest it lasts: a year, and never past the year the adult turned reminders on for (storage-keep.ts). */
export const PLAN_KEPT_SECONDS = 365 * 24 * 60 * 60;

type Env = Record<string, string | undefined>;
/** At least 32 characters, and never another service's key. Without one, no cookie is set. */
function secret(env: Env): string | null {
  const value = env.PLAN_KEPT_SECRET ?? "";
  return value.trim().length >= 32 && value !== env.SUPABASE_SERVICE_ROLE_KEY ? value : null;
}
const mac = (key: string, nonce: string, userId: string) =>
  createHmac("sha256", key).update(`keepwise:plan-kept:v2:${nonce}:${userId}`).digest("base64url");
const VALUE = /^v2\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;

/** A new value for this adult in this browser, or null without the server key. */
export function newPlanKeptValue(userId: string, env: Env = process.env): string | null {
  const key = secret(env);
  if (!key || !userId) return null;
  const nonce = randomBytes(16).toString("base64url");
  return `v2.${nonce}.${mac(key, nonce, userId)}`;
}

/** Whether a cookie value was made for this adult. Another adult's, an older digest or a damaged value: no. */
export function planKeptFor(value: string | undefined, userId: string, env: Env = process.env): boolean {
  const key = secret(env);
  const parts = value ? VALUE.exec(value) : null;
  if (!key || !parts || !userId) return false;
  const expected = Buffer.from(mac(key, parts[1], userId));
  const given = Buffer.from(parts[2]);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
