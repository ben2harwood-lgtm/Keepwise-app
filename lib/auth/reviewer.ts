import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * App-store review sign-in (docs/mobile/SUBMISSION.md). Apple and Google reviewers cannot read an inbox, so one
 * synthetic address can sign in with a fixed code that lives only in server settings. It is deliberately narrow:
 *  - off unless REVIEWER_EMAIL, REVIEWER_CODE and REVIEWER_UNTIL are all set and valid;
 *  - the address must be on our own domain (keepwise.uk), so it can never be a real person's account;
 *  - it switches itself off at REVIEWER_UNTIL, which can be at most 45 days ahead (set a new date for each review);
 *  - the code is ten digits, compared in constant time, and the real provider still issues the session.
 * No email is sent for it, and it grants no membership: it is an ordinary adult sign-in.
 */
const MAX_WINDOW_MS = 45 * 24 * 3600 * 1000;
export const REVIEWER_DOMAIN = "@keepwise.uk";

export interface ReviewerConfig { email: string; code: string; until: number }

export function reviewerConfig(now = Date.now()): ReviewerConfig | null {
  const email = process.env.REVIEWER_EMAIL?.trim().toLowerCase();
  const code = process.env.REVIEWER_CODE?.trim();
  const until = Date.parse(process.env.REVIEWER_UNTIL?.trim() ?? "");
  if (!email || !code || !Number.isFinite(until)) return null;
  if (!/^[a-z0-9._-]{3,40}@keepwise\.uk$/.test(email) || !/^[0-9]{10}$/.test(code)) return null;
  if (until <= now || until - now > MAX_WINDOW_MS) return null;
  return { email, code, until };
}

export function isReviewerEmail(email: string | undefined | null, now = Date.now()): boolean {
  const config = reviewerConfig(now);
  return !!config && !!email && email.trim().toLowerCase() === config.email;
}

/** The same address with no end date, so what must never be true of that account stays so after the review. */
export function reviewerAddress(): string | null {
  const email = process.env.REVIEWER_EMAIL?.trim().toLowerCase() ?? "";
  return email.endsWith(REVIEWER_DOMAIN) ? email : null;
}
export const isReviewerAddress = (email: string | undefined | null) => !!email && email.trim().toLowerCase() === reviewerAddress();

export function isReviewerCode(email: string | undefined | null, code: string, now = Date.now()): boolean {
  const config = reviewerConfig(now);
  if (!config || !email || email.trim().toLowerCase() !== config.email) return false;
  const a = Buffer.from(code), b = Buffer.from(config.code);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A real provider session for the reviewer address (created on first use, so a reviewer who deletes it can sign in again). */
export async function reviewerAccessToken(client: SupabaseClient, db: SupabaseClient, email: string): Promise<string | null> {
  const link = () => db.auth.admin.generateLink({ type: "magiclink", email });
  let { data, error } = await link();
  if (error || !data?.properties?.hashed_token) {
    const created = await db.auth.admin.createUser({ email, email_confirm: true });
    if (created.error) return null;
    ({ data, error } = await link());
  }
  const hash = data?.properties?.hashed_token;
  if (error || !hash) return null;
  const verified = await client.auth.verifyOtp({ token_hash: hash, type: "email" });
  return verified.error ? null : verified.data.session?.access_token ?? null;
}

/** Count each guess before comparison. Only a valid reservation permits the fixed-code path. */
export async function reserveReviewerAttempt(db: SupabaseClient): Promise<number | null> {
  try {
    const { data, error } = await db.rpc("kws_reviewer_reserve");
    return !error && Number.isSafeInteger(data) && data > 0 ? data : null;
  } catch { return null; }
}

export async function reviewerRightCode(db: SupabaseClient, attempt: number): Promise<void> {
  try { await db.rpc("kws_reviewer_reset", { p_attempt: attempt }); } catch { /* keep the reservation on failure */ }
}
