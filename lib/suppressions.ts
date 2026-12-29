import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resend keeps its own list of addresses it won't send to: one that bounced, or that marked our email as spam. When an account
 * goes, its address has to leave that list too. We look up that one address before our own copy goes, keep only Resend's id for
 * the entry, and remove it by that id once the account has gone. Server only. We never read the whole list.
 *
 * Endpoints: https://resend.com/docs/api-reference/suppressions/get-suppression and .../remove-suppression (read 28 December 2026).
 * RESEND_SUPPRESSIONS_KEY has to be a key with full access. The key that sends our email can only send, and Resend refuses it
 * here. Without the first one the second is tried, so a site that sends through Resend finds out that it is missing.
 */
type Env = Record<string, string | undefined>;
const LIST = "https://api.resend.com/suppressions";
const TIMEOUT_MS = 8_000;
const ENTRY = /^[A-Za-z0-9_-]{8,64}$/;

const key = (env: Env) => env.RESEND_SUPPRESSIONS_KEY?.trim() || env.RESEND_API_KEY?.trim() || null;
/** False on a site that sends nothing through Resend, such as a test copy. There is then no list to ask about. A site set to
 * send through it that has lost its keys still has a list, so it counts, and every question about it is refused below. */
export const usesResend = (env: Env = process.env) => !!key(env) || env.NOTICES_SENDER?.trim() === "resend";

/** "refused": Resend answered, and asking again won't help (no key, a wrong one, one that can only send, or an address it can't read).
 * "unavailable": anything else that isn't a clear answer. */
export class SuppressionUnknown extends Error {
  constructor(readonly why: "refused" | "unavailable") { super("suppression_unknown"); }
}

/** A redirect is never followed, because the address would go with it. */
async function ask(method: "GET" | "DELETE", which: string, env: Env, fetcher: typeof fetch): Promise<Response> {
  if (!key(env)) throw new SuppressionUnknown("refused");
  let response: Response;
  try {
    response = await fetcher(`${LIST}${which}`, { method, headers: { Authorization: `Bearer ${key(env)}` },
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch { throw new SuppressionUnknown("unavailable"); }
  if ([400, 401, 403, 422].includes(response.status)) throw new SuppressionUnknown("refused");
  return response;
}
const body = async (response: Response) => await response.json().catch(() => null) as Record<string, unknown> | null;
/** Only Resend's own "not found" counts as an answer. */
const missing = async (response: Response) => response.status === 404 && (await body(response))?.name === "not_found";

/** Resend's id for this address's entry, or null when it has none. Throws when we can't tell. */
export async function suppressionEntry(email: string, env: Env = process.env, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (!usesResend(env)) return null;
  const wanted = email.trim().toLowerCase();
  const response = await ask("GET", `/${encodeURIComponent(wanted)}`, env, fetcher);
  if (response.status !== 200) {
    if (await missing(response)) return null;
    throw new SuppressionUnknown("unavailable");
  }
  const found = await body(response);
  if (found?.object !== "suppression" || typeof found.id !== "string" || !ENTRY.test(found.id) ||
      typeof found.email !== "string" || found.email.trim().toLowerCase() !== wanted) throw new SuppressionUnknown("unavailable");
  return found.id;
}

/** True once the entry has gone, now or before. */
export async function removeSuppression(entry: string, env: Env = process.env, fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!usesResend(env) || !ENTRY.test(entry)) return false;
  try {
    const response = await ask("DELETE", `/${entry}`, env, fetcher);
    if (response.status === 200) { const gone = await body(response); return gone?.deleted === true && gone.id === entry; }
    return await missing(response);
  } catch { return false; }
}

/** Whether this key may use the list at all, so a key that can only send is found out within hours, not at the first deletion. */
export async function suppressionsReachable(env: Env = process.env, fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const response = await ask("GET", "?limit=1", env, fetcher);
    await response.body?.cancel(); // never read: it can hold somebody's address
    return response.status === 200;
  } catch { return false; }
}

/**
 * Removes entries whose accounts have gone, and forgets each one Resend says it no longer has. The number left, which the clean-up
 * tries again. Support may have put an account on hold since the entry was noted, so that is asked straight before: a held one stays
 * on the list and isn't counted. If it can't be asked, nothing is removed.
 */
export async function forgetSuppressions(db: SupabaseClient, entries: string[], env: Env = process.env, fetcher: typeof fetch = fetch): Promise<number> {
  const free = await db.rpc("kwe_unheld_entries", { entries });
  if (free.error || !Array.isArray(free.data)) return entries.length;
  const mine = entries.filter((entry) => (free.data as unknown[]).includes(entry)), gone: string[] = [];
  for (const entry of mine) if (await removeSuppression(entry, env, fetcher)) gone.push(entry);
  if (gone.length && (await db.rpc("kwe_suppressions_removed", { entries: gone })).error) return mine.length;
  return mine.length - gone.length;
}
