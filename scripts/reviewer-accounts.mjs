// Store-reviewer accounts (Ben's terminal only; docs/mobile/SUBMISSION.md, Q06 J01-16). Sets each reviewer account's fixed
// state: "none" (never had a membership), "expired" (an Apple membership that has ended), "active" (a running membership,
// for the Google Play reviewer), "deletion" (never had one; the account reviewers delete). It writes made-up records marked Sandbox for those addresses only, and refuses any other.
// Safe to run again; running it again brings back an account a reviewer deleted.
//
// Needs, in this shell only (never in a file or in chat): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the reviewer
// addresses REVIEWER_NONE_EMAIL, REVIEWER_EXPIRED_EMAIL, REVIEWER_ACTIVE_EMAIL, REVIEWER_DELETION_EMAIL (the codes aren't needed here).
//   node scripts/reviewer-accounts.mjs            says what it would do, and changes nothing
//   node scripts/reviewer-accounts.mjs --write    sets the accounts
// It never turns review sign-in on (REVIEWER_SIGN_IN) and never touches any other account.
import { createClient } from "@supabase/supabase-js";
import { reviewerAddresses, setReviewerAccounts, SLOTS } from "./reviewer-accounts/set.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--write")) { console.error("The only option is --write. Addresses come from the REVIEWER_*_EMAIL settings."); process.exit(2); }
const write = args.includes("--write");

const accounts = reviewerAddresses(process.env);
if (!accounts.length) { console.error("No reviewer address is set (REVIEWER_NONE_EMAIL, REVIEWER_EXPIRED_EMAIL, REVIEWER_ACTIVE_EMAIL, REVIEWER_DELETION_EMAIL), or none looks like review-<eight or more random letters and digits>@keepwise.uk."); process.exit(2); }
for (const slot of SLOTS) {
  const account = accounts.find((a) => a.slot === slot);
  console.log(`${slot}: ${account ? account.email : "NOT SET"}`);
}
// Roll-122 store Q02 J01-3: the stores get all four accounts, so all four must be set, each its own address.
const distinct = new Set(accounts.map((a) => a.email.toLowerCase())).size;
if (SLOTS.some((slot) => !accounts.some((a) => a.slot === slot)) || distinct !== SLOTS.length) {
  console.error(`\nAll ${SLOTS.length} reviewer addresses must be set, each different. Nothing changed.`);
  process.exit(2);
}
if (!write) { console.log("\nNothing changed. Run again with --write to set these accounts."); process.exit(0); }

const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell first."); process.exit(2); }
// The same rule as lib/supabase-url.ts: the key never leaves over plain http, except to this computer.
if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$)/.test(url)) { console.error("SUPABASE_URL must start with https://."); process.exit(2); }
const db = createClient(url, key, { auth: { persistSession: false } });

const { results } = await setReviewerAccounts(db, process.env);
for (const result of results) console.log(`${result.slot}: ${result.ok ? "set" : `NOT SET (${result.problem})`}`);
// All four must be set: one that wasn't, or a missing answer, fails the run.
process.exit(results.length === SLOTS.length && SLOTS.every((slot) => results.some((r) => r.slot === slot && r.ok)) ? 0 : 1);
