/**
 * Unsubscribe links for the opt-in emails. The link carries the adult's id, which email, and an HMAC
 * over both with NOTICES_TOKEN_SECRET (32+ characters), so nobody can unsubscribe someone else.
 * Without the secret no link is made and no opt-in email is sent.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** "recheck" is the yearly re-check reminder (KW-RECHECK, dark): only sent while lib/recheck/flag.ts is on. */
export type OptInKind = "checkin" | "radar" | "recheck";
export const OPT_IN_KINDS: readonly OptInKind[] = ["checkin", "radar", "recheck"];
/** KW-CIRCLE2: Circle practice reminders reuse the same signed link; "circle" switches that adult's reminders off. */
export type UnsubscribeKind = OptInKind | "circle";
export const UNSUBSCRIBE_KINDS: readonly UnsubscribeKind[] = [...OPT_IN_KINDS, "circle"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function secret(env: Record<string, string | undefined>): string | null {
  const value = env.NOTICES_TOKEN_SECRET ?? "";
  return value.length >= 32 ? value : null;
}

export function unsubscribeToken(userId: string, kind: UnsubscribeKind, env: Record<string, string | undefined> = process.env): string | null {
  const key = secret(env);
  if (!key || !UUID.test(userId) || !UNSUBSCRIBE_KINDS.includes(kind)) return null;
  return createHmac("sha256", key).update(`kw-unsub-v1:${userId}:${kind}`).digest("base64url");
}

/** The adult and email a link names, when its token is genuine; otherwise null. */
export function readUnsubscribe(params: { u?: unknown; k?: unknown; t?: unknown }, env: Record<string, string | undefined> = process.env):
  { userId: string; kind: UnsubscribeKind } | null {
  const { u, k, t } = params;
  if (typeof u !== "string" || typeof k !== "string" || typeof t !== "string" || t.length > 64) return null;
  if (!UUID.test(u) || !(UNSUBSCRIBE_KINDS as readonly string[]).includes(k)) return null;
  const expected = unsubscribeToken(u, k as UnsubscribeKind, env);
  if (!expected) return null;
  const a = Buffer.from(expected); const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b) ? { userId: u, kind: k as UnsubscribeKind } : null;
}

export function unsubscribeQuery(userId: string, kind: UnsubscribeKind, env: Record<string, string | undefined> = process.env): string | null {
  const token = unsubscribeToken(userId, kind, env);
  return token ? new URLSearchParams({ u: userId, k: kind, t: token }).toString() : null;
}
