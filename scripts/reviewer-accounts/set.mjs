/**
 * Sets the store-reviewer accounts' fixed states (Q06 J01-16; lib/auth/reviewer.ts, docs/mobile/SUBMISSION.md). The core
 * of scripts/reviewer-accounts.mjs, kept apart so the tests can run it against a stand-in database.
 *
 * For each reviewer slot whose address is set (REVIEWER_NONE_EMAIL, REVIEWER_EXPIRED_EMAIL, REVIEWER_ACTIVE_EMAIL, REVIEWER_DELETION_EMAIL):
 *  - makes sure the sign-in account and its adult row exist (so it also brings back an account a reviewer deleted);
 *  - "expired" and "active": writes a made-up Apple record through kwa_apply, marked Sandbox and for that account only
 *    (own_only), with ids starting "kwreview-". Apple's own ids are digits, so these can never be a real purchase.
 *    "expired" ended on 1 December 2026; "active" runs to the end of 2099 and does not renew, so nothing is ever charged;
 *  - "none": writes nothing, and reports a problem if the account has any Apple record (delete the account in the app,
 *    then run this again).
 * An account that already holds a different state is reported and not written to. Then it reads each account back (kwa_standing) and reports any account that isn't in its state. Running it again
 * gives the same result. It refuses any address that is not one of those settings, and any that isn't review-<random>@keepwise.uk.
 * Delete the old account in the app before giving a slot a new address: this script only ever touches the addresses set now,
 * so an old "active" account would stay a member.
 */

export const SLOTS = ["none", "expired", "active", "deletion"];
// Roll-92 Q03 J01-2: "deletion" is the account reviewers delete to try account deletion. Like "none" it holds no record, so
// the next sign-in brings it back as it should be, and the other accounts keep their states for every review.
const EMPTY = new Set(["none", "deletion"]);
export const RECORD_PREFIX = "kwreview-";
const ADDRESS = /^review-[a-z0-9]{8,30}@keepwise\.uk$/;

/** Made-up, fixed dates, so a second run writes exactly what the first did. */
const STATES = {
  expired: { status: "expired", purchased_at: "2026-11-01T00:00:00.000Z", expires_at: "2026-12-01T00:00:00.000Z" },
  active: { status: "active", purchased_at: "2026-12-01T00:00:00.000Z", expires_at: "2099-12-31T00:00:00.000Z" },
};

/** The same rule as reviewerAddresses() in lib/auth/reviewer.ts: valid review-<random>@keepwise.uk addresses, each used by one slot only. */
export function reviewerAddresses(env) {
  const all = SLOTS.map((slot) => ({ slot, email: (env[`REVIEWER_${slot.toUpperCase()}_EMAIL`] ?? "").trim().toLowerCase() }))
    .filter(({ email }) => ADDRESS.test(email));
  return all.filter(({ email }) => all.filter((other) => other.email === email).length === 1);
}

export class NotAReviewer extends Error {
  constructor() { super("not_a_reviewer_address"); this.name = "NotAReviewer"; }
}

/** Only an address set for that very slot. Anything else is refused before the database is touched. */
export function checkAddress(env, slot, email) {
  const address = String(email ?? "").trim().toLowerCase();
  if (!SLOTS.includes(slot) || !ADDRESS.test(address) || !reviewerAddresses(env).some((a) => a.slot === slot && a.email === address)) {
    throw new NotAReviewer();
  }
  return address;
}

/** The made-up Apple record for a slot, in kwa_apply's shape (supabase/migrations/kwa_r106_fixes.sql). */
export function madeUpRecord(slot, adult, now, email = "") {
  const state = STATES[slot];
  // The account's own number is in it, so a new address, or the same one after a deletion, never meets an older account's record.
  const original = `${RECORD_PREFIX}${slot}-${adult}`;
  return {
    original, environment: "Sandbox", own_only: true, plan: "family-year", status: state.status, auto_renew: false,
    grace_until: null, signed_at: now.toISOString(), token: adult,
    transactions: [{ id: `${original}-1`, token: adult, purchased_at: state.purchased_at, expires_at: state.expires_at,
      price_milli: null, currency: null, signed_at: now.toISOString(), revoked_at: null, replaced: false }],
    notification: null, claimer: null, restore: false, fresh: false, test_buyers: [email],
  };
}

/** The sign-in account's id: found through a link that is generated and never sent, or made if it is missing. */
async function signInAccount(db, email) {
  const found = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (!found.error && found.data?.user?.id) {
    if (String(found.data.user.email ?? "").toLowerCase() !== email) throw new Error("sign_in_account_unavailable");
    return found.data.user.id;
  }
  const created = await db.auth.admin.createUser({ email, email_confirm: true });
  if (created.error || !created.data?.user?.id) throw new Error("sign_in_account_unavailable");
  return created.data.user.id;
}

/** The adult row the website uses for this sign-in (the same row lib/auth/session.ts identityStore makes). */
async function adultRow(db, subject, email) {
  const found = await db.from("users").select("id,auth_subject,email").eq("auth_subject", subject).maybeSingle();
  if (found.error) throw new Error("adult_unavailable");
  if (found.data) {
    if (String(found.data.email ?? "").toLowerCase() !== email) throw new Error("adult_email_differs");
    return found.data.id;
  }
  const made = await db.from("users").insert({ auth_subject: subject, email, is_admin: false, marketing_consent: false })
    .select("id").single();
  if (made.error || !made.data?.id) throw new Error("adult_unavailable");
  return made.data.id;
}

/** True when the account's Apple standing is what its slot should hold. */
function inState(slot, standing) {
  if (EMPTY.has(slot)) return standing === null;
  if (!standing) return false;
  return slot === "active" ? standing.open === true && standing.status === "active" : standing.open === false && standing.status === "expired";
}

/**
 * Sets one slot. Returns { slot, email, ok, problem? }. Throws NotAReviewer for any other address, before any database call.
 */
export async function setAccount(db, env, slot, email, now = new Date()) {
  const address = checkAddress(env, slot, email);
  const subject = await signInAccount(db, address);
  const adult = await adultRow(db, subject, address);
  // Remembered by account, so it can never pay for real, whatever its address is later.
  if ((await db.rpc("kwa_mark_reviewer", { adult })).error) return { slot, email: address, ok: false, problem: "not_marked" };
  const held = await db.rpc("kwa_standing", { adult });
  if (held.error) return { slot, email: address, ok: false, problem: "standing_unreadable" };
  // An account that already holds another state (two addresses swapped by mistake) is reported and left as it is.
  if (!EMPTY.has(slot) && held.data && !inState(slot, held.data)) return { slot, email: address, ok: false, problem: "not_in_state" };
  if (!EMPTY.has(slot)) {
    const { data, error } = await db.rpc("kwa_apply", { e: madeUpRecord(slot, adult, now, address) });
    if (error || data?.outcome !== "recorded") return { slot, email: address, ok: false, problem: "record_not_written" };
  }
  const { data: standing, error } = await db.rpc("kwa_standing", { adult });
  if (error) return { slot, email: address, ok: false, problem: "standing_unreadable" };
  if (!inState(slot, standing ?? null)) {
    return { slot, email: address, ok: false, problem: EMPTY.has(slot) ? "has_a_membership_record" : "not_in_state" };
  }
  return { slot, email: address, ok: true };
}

/** Every slot whose address is set. A slot with no address is skipped and named. */
export async function setReviewerAccounts(db, env, now = new Date()) {
  const set = reviewerAddresses(env);
  const results = [];
  for (const { slot, email } of set) {
    try { results.push(await setAccount(db, env, slot, email, now)); }
    catch (error) { results.push({ slot, email, ok: false, problem: error instanceof Error ? error.message : "failed" }); }
  }
  const skipped = SLOTS.filter((slot) => !set.some((a) => a.slot === slot));
  return { results, skipped };
}
