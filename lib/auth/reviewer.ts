import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * App-store review sign-in (docs/mobile/SUBMISSION.md, Q06 J01-16). Apple and Google reviewers cannot read an inbox, so a
 * few fixed accounts sign in with a fixed code that lives only in Worker secrets. Each account holds one fixed state, set
 * by scripts/reviewer-accounts.mjs (never by the website):
 *  - none:    never had a membership (REVIEWER_NONE_EMAIL, REVIEWER_NONE_CODE);
 *  - expired: an Apple membership that has ended (REVIEWER_EXPIRED_EMAIL, REVIEWER_EXPIRED_CODE);
 *  - active:  a membership that is running; the Google Play reviewer uses this one (REVIEWER_ACTIVE_EMAIL, REVIEWER_ACTIVE_CODE).
 *  - deletion: never had a membership; the one reviewers delete to try account deletion (REVIEWER_DELETION_EMAIL, REVIEWER_DELETION_CODE).
 * A fifth account, a second adult in a shared household, waits until household sharing is released.
 *
 * It is deliberately narrow:
 *  - sign-in is off unless REVIEWER_SIGN_IN is exactly "1" (a separate switch, off by default; turning it on is Ben's call).
 *    There is no end date: Apple and Google want accounts that work at all times while an app is in review or published;
 *  - every address is review-<eight or more random letters and digits>@keepwise.uk: ours, never a staff mailbox by a slip, and
 *    not guessable, because anyone who knew one could keep it locked. Two slots can't share an address or a code;
 *  - each code is ten digits, compared in constant time, and the real provider still issues the session;
 *  - wrong guesses are counted per account (kws_reviewer_lock_per_account.sql): five lock that account for six hours;
 *  - every address of the form review-<random>@keepwise.uk is barred from real payments for good, whatever the settings say,
 *    so an old account stays barred after its slot moves to a new address (isReviewerAddress);
 *  - and the account itself is remembered in the database (kwa_reviewers, kwa_r106_fixes.sql), so it also stays barred if its address changes.
 * No email is sent for these accounts, and signing in grants nothing: what each account holds was written beforehand.
 */
export const REVIEWER_DOMAIN = "@keepwise.uk";
// Roll-92 Q03 J01-2: "deletion" never had a membership either; reviewers delete it to try account deletion, so the others stay
// ready for every review. It can't start a test purchase.
export const REVIEWER_SLOTS = ["none", "expired", "active", "deletion"] as const;
export type ReviewerSlot = (typeof REVIEWER_SLOTS)[number];
/** Only these two may start a test purchase while KEEPWISE_REVIEW_PURCHASE is on (lib/apple-iap/review.ts). */
const PURCHASE_SLOTS: readonly ReviewerSlot[] = ["none", "expired"];

export interface ReviewerAccount { slot: ReviewerSlot; email: string; code: string }
/**
 * The made-up Apple records scripts/reviewer-accounts.mjs writes (marked Sandbox, own account only) start with this. Apple's
 * own numbers are digits, so these can never be a real purchase, and Apple is never asked about them.
 */
export const REVIEW_RECORD_PREFIX = "kwreview-";
export const isReviewRecord = (original: string) => original.startsWith(REVIEW_RECORD_PREFIX);

const ADDRESS = /^review-[a-z0-9]{8,30}@keepwise\.uk$/;
const env = (name: string) => process.env[name]?.trim() ?? "";
const prefix = (slot: ReviewerSlot) => `REVIEWER_${slot.toUpperCase()}`;
const slotCode = (slot: ReviewerSlot) => env(`${prefix(slot)}_CODE`);
const normal = (email: string | undefined | null) => email?.trim().toLowerCase() ?? "";

/** Each slot's address, whether or not sign-in is on. A slot whose address is invalid or used twice has none. */
export function reviewerAddresses(): { slot: ReviewerSlot; email: string }[] {
  const all = REVIEWER_SLOTS.map((slot) => ({ slot, email: env(`${prefix(slot)}_EMAIL`).toLowerCase() }))
    .filter(({ email }) => ADDRESS.test(email));
  return all.filter(({ email }) => all.filter((other) => other.email === email).length === 1);
}

export const reviewerSignInOn = () => process.env.REVIEWER_SIGN_IN === "1";

/** The reviewer account for this address, only while sign-in is on and the slot has a valid address and code. */
export function reviewerAccount(email: string | undefined | null): ReviewerAccount | null {
  if (!reviewerSignInOn() || !email) return null;
  const found = reviewerAddresses().find((account) => account.email === normal(email));
  if (!found) return null;
  const code = slotCode(found.slot);
  // A code set for two accounts would let one reviewer into the other's: neither works.
  const shared = REVIEWER_SLOTS.some((slot) => slot !== found.slot && slotCode(slot) === code);
  return /^[0-9]{10}$/.test(code) && !shared ? { ...found, code } : null;
}

export const isReviewerEmail = (email: string | undefined | null): boolean => reviewerAccount(email) !== null;

/**
 * A reviewer address that may not sign in now: the switch is off, or its slot has moved on. Checked at sign-in and on every
 * page, so turning the switch off ends a review that is already signed in (roll-113 G02 J01-7). Only the reserved form counts,
 * so no other address of ours is ever shut out by a mistyped setting.
 */
export const reviewerSignInOver = (email: string | undefined | null): boolean => ADDRESS.test(normal(email)) && !isReviewerEmail(email);

/** A reviewer account that may start a test purchase in Apple's test shop: "never had" and "expired" only. */
export const isReviewPurchaser = (email: string | undefined | null): boolean => {
  const account = reviewerAccount(email);
  return !!account && PURCHASE_SLOTS.includes(account.slot);
};

/** The addresses that may have a test purchase now, for kwa_apply (lib/billing/apple/record.ts). */
export const reviewPurchaserAddresses = (): string[] => PURCHASE_SLOTS.flatMap((slot) => {
  const email = reviewerAddresses().find((account) => account.slot === slot)?.email;
  return email && isReviewPurchaser(email) ? [email] : [];
});

/** Every address of ours in a reviewer setting, even one that is mistyped or used twice: sign-in refuses those, the bar doesn't. */
export const barredAddresses = (): string[] => [...REVIEWER_SLOTS.map((slot) => `${prefix(slot)}_EMAIL`), "REVIEWER_EMAIL"]
  .map((name) => env(name).toLowerCase()).filter((address) => address.endsWith(REVIEWER_DOMAIN));

/**
 * Every reviewer address, with no switch and no end date, so a reviewer account never takes a real payment, during a
 * review or after it. The reserved form is enough: no setting has to stay. The older single REVIEWER_EMAIL is barred while set.
 */
export const isReviewerAddress = (email: string | undefined | null): boolean => ADDRESS.test(normal(email)) || barredAddresses().includes(normal(email));

export function isReviewerCode(email: string | undefined | null, code: string): boolean {
  const account = reviewerAccount(email);
  if (!account) return false;
  const a = Buffer.from(code), b = Buffer.from(account.code);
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

/** Count each guess at this account's code before comparison. Only a valid reservation permits the fixed-code path. */
export async function reserveReviewerAttempt(db: SupabaseClient, slot: ReviewerSlot): Promise<number | null> {
  try {
    const { data, error } = await db.rpc("kws_reviewer_reserve", { p_slot: slot });
    return !error && Number.isSafeInteger(data) && data > 0 ? data : null;
  } catch { return null; }
}

export async function reviewerRightCode(db: SupabaseClient, slot: ReviewerSlot, attempt: number): Promise<void> {
  // The reservation stays on failure, so the account may lock after a right code: say so for whoever looks into it.
  try {
    const { error } = await db.rpc("kws_reviewer_reset", { p_slot: slot, p_attempt: attempt });
    if (error) console.error("reviewer_lock_not_reset");
  } catch { console.error("reviewer_lock_not_reset"); }
}
