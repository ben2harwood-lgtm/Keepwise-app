/**
 * Local test stack settings. DEVELOPMENT ONLY: every script in this folder imports this file first,
 * and it exits at once under NODE_ENV=production. The keys below are made up, grant nothing outside
 * this Mac and are not secrets.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.NODE_ENV === "production") {
  console.error("scripts/local-stack is for development only and does not run with NODE_ENV=production.");
  process.exit(1);
}

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const STACK_DIR = path.join(ROOT, ".local-stack");
export const PG_PORT = Number(process.env.LOCAL_STACK_PG_PORT ?? 54329);
export const API_PORT = Number(process.env.LOCAL_STACK_API_PORT ?? 54321);
/** The stand-in listens on this Mac only. The made-up events are sent here and nowhere else. */
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const KEYS = {
  anon: "local-stack-anon-key",
  service: "local-stack-service-role-key",
  jwtSecret: "local-stack-made-up-signing-secret",
};
/** The database is built from these, in this order. The hosted service needs the same list. */
export const SQL_FILES = [
  "supabase/schema.sql",
  "supabase/migrations/kw002_core_contracts.sql",
  "supabase/migrations/kw005_billing_events.sql",
  "supabase/migrations/kwa8_intent_amount.sql",
  "supabase/migrations/kwa8b_billing_mode.sql",
  "supabase/migrations/kwa8d_membership_renewal.sql",
  "supabase/migrations/kwa8e_account_data_api_grants.sql",
  "supabase/migrations/kwe_account_erasure.sql",
  "supabase/migrations/kws_subscriptions.sql",
  "supabase/migrations/kws_start_now.sql",
  "supabase/migrations/kws_erasure.sql",
  "supabase/migrations/kws_retention.sql",
  "supabase/migrations/kwn_notices.sql",
  "supabase/migrations/kwsync_household.sql",
  "supabase/migrations/kwsync_leave_everywhere.sql",
  "supabase/migrations/kws_household_access.sql",
  "supabase/migrations/kws_household_leave.sql",
  "supabase/migrations/kws_inactive_retention.sql",
  "supabase/migrations/kws_retention_cover.sql",
  "supabase/migrations/kwn_confirmation.sql",
  "supabase/migrations/kwn_renewal_support.sql",
  "supabase/migrations/kwn_ack.sql",
  "supabase/migrations/kwn_cancellation.sql",
  "supabase/migrations/kws_retention_followup.sql",
  "supabase/migrations/kwn_cancellation_dates.sql",
  "supabase/migrations/kws_gift.sql",
  "supabase/migrations/kws_family_plans.sql",
  "supabase/migrations/kws_plus_upgrade.sql",
  "supabase/migrations/kws_gift_confirmation.sql",
  "supabase/migrations/kw_funnel.sql",
  "supabase/migrations/kw_plus_interest.sql",
  "supabase/migrations/kwe_deletion_queue.sql",
  "supabase/migrations/kw_founding_families.sql",
  "supabase/migrations/kws_reviewer_lock.sql",
  "supabase/migrations/kws_reviewer_lock_per_account.sql",
  "supabase/migrations/kws_reviewer_lock_deletion.sql",
  "supabase/migrations/kwn_reminder_rules.sql",
  "supabase/migrations/kws_renewal_grace.sql",
  "supabase/migrations/kws_rejoin.sql",
  "supabase/migrations/kws_gift_email.sql",
  "supabase/migrations/kws_gift_refund.sql",
  "supabase/migrations/kwe_delete_by_email.sql",
  "supabase/migrations/kws_short_retention.sql",
  "supabase/migrations/kwn_claim_token.sql",
  "supabase/migrations/kwn_late_receipts.sql",
  "supabase/migrations/kwe_delete_requests.sql",
  "supabase/migrations/kws_buying_fixes.sql",
  "supabase/migrations/kwn_sending_fixes.sql",
  "supabase/migrations/kws_gift_fixes.sql",
  "supabase/migrations/kwa_apple.sql",
  "supabase/migrations/kwsync_set_recovery.sql",
  "supabase/migrations/kwsync_recovery_revision.sql",
  "supabase/migrations/kws_r80_payments.sql",
  "supabase/migrations/kwn_r80_emails.sql",
  "supabase/migrations/kws_r80_gifts.sql",
  "supabase/migrations/kwa_r85_fixes.sql",
  "supabase/migrations/kwa_r106_fixes.sql",
  "supabase/migrations/kws_r106_fixes.sql",
  "supabase/migrations/kwa_r113_fixes.sql",
  "supabase/migrations/kwe_r113_fixes.sql",
  "supabase/migrations/kwl_r113_signin.sql",
  "supabase/migrations/kws_r113_buying.sql",
  "supabase/migrations/kwn_r113_notices.sql",
];
