// The settings families need on the day, each asked of the site's own code (Astra H09 J01-2, J01-3 and J01-4). It reads the
// environment release:ready is run in, so the Worker's settings still have to be the same (HOW-TO-SWITCH-ON). A list of names
// only: no value is ever printed.
import { APPLE_SALES_READY, GIFT_SALES_READY } from "../../lib/account-release.mjs";
import { erasureReceipt } from "../../lib/account-erasure";
import { appOrigin } from "../../lib/auth/policy";
import { authConfigured } from "../../lib/auth/session";
import { appleStore } from "../../lib/billing/apple/store";
import { stripeConfig, stripePriceId } from "../../lib/billing/fulfilment";
import { newPlanKeptValue } from "../../lib/household/plan-kept-cookie";
import { PLAN_REMINDERS } from "../../lib/household/reminders-switch";
import { senderSettings } from "../../lib/notices/provider";
import { unsubscribeToken } from "../../lib/notices/tokens";
import { isOfferedPlan, plans, type Plan } from "../../lib/pricing";
import { supabaseUrl } from "../../lib/supabase-url";

const SITE = "https://keepwise.uk";
const NOBODY = "00000000-0000-4000-8000-000000000000";
const PRICES: Record<Plan, string> = { "family-year": "STRIPE_PRICE_SYSTEM", "family-month": "STRIPE_PRICE_MONTH", "plus-year": "STRIPE_PRICE_PLUS_YEAR" };
const works = (make: () => unknown) => { try { return !!make(); } catch { return false; } };

/** Every setting that is missing or wrong, by name. Empty once sign-in, deletion, emails and buying can work. */
export function missingSettings(): string[] {
  const env = process.env, live = { ...env, NODE_ENV: "production" };
  const list: string[] = [];
  const need = (ok: unknown, ...names: string[]) => { if (!ok) list.push(...names.filter(name => !list.includes(name))); };
  const set = (name: string) => !!env[name]?.trim();

  // One exact address: sign-in links, and the check that a form came from our own page, both use it.
  need(appOrigin() === SITE, "APP_URL");
  need(env.NEXT_PUBLIC_APP_URL === SITE, "NEXT_PUBLIC_APP_URL");

  need(supabaseUrl(live), "SUPABASE_URL");
  need(set("SUPABASE_ANON_KEY") || set("NEXT_PUBLIC_SUPABASE_ANON_KEY"), "SUPABASE_ANON_KEY");
  need(set("SUPABASE_SERVICE_ROLE_KEY"), "SUPABASE_SERVICE_ROLE_KEY");
  if (!list.length) need(authConfigured(), "sign-in (lib/auth/session.ts)");

  // An adult deleting their own account. The timer's deletion has its own key, checked with the notice.
  need(works(() => erasureReceipt(NOBODY)), "ERASURE_RECEIPT_SECRET");
  // With one key for both, no run could count as the timer's (app/api/ops/retention/route.ts).
  need(!set("RETENTION_JOB_SECRET") || env.RETENTION_JOB_SECRET !== env.RETENTION_TIMER_SECRET, "RETENTION_JOB_SECRET");

  if (senderSettings(live)?.kind !== "resend") {
    const before = list.length;
    need(env.NOTICES_SENDER?.trim() === "resend", "NOTICES_SENDER");
    for (const name of ["NOTICES_FROM", "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"]) need(set(name), name);
    if (list.length === before) list.push("NOTICES_FROM, NOTICES_REPLY_TO, RESEND_API_KEY or RESEND_WEBHOOK_SECRET (one isn't in the right form)");
  }
  need(unsubscribeToken(NOBODY, "checkin"), "NOTICES_TOKEN_SECRET");
  need((env.NOTICES_JOB_SECRET ?? "").length >= 32, "NOTICES_JOB_SECRET");
  need(!PLAN_REMINDERS || works(() => newPlanKeptValue(NOBODY)), "PLAN_KEPT_SECRET");

  if (stripeConfig()?.mode !== "live") {
    const before = list.length;
    need(env.BILLING_MODE === "live", "BILLING_MODE");
    for (const name of ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]) need(set(name), name);
    if (list.length === before) list.push("STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET (one isn't a live key in the right form)");
  }
  for (const plan of Object.keys(plans) as Plan[]) need(!isOfferedPlan(plan) || stripePriceId("system", plan), PRICES[plan]);
  need(!GIFT_SALES_READY || stripePriceId("gift"), "STRIPE_PRICE_GIFT");

  need(!APPLE_SALES_READY || env.KEEPWISE_APPLE_IAP === "1", "KEEPWISE_APPLE_IAP");
  if ((APPLE_SALES_READY || env.KEEPWISE_APPLE_IAP === "1") && appleStore(live)?.world !== "Production") {
    const before = list.length;
    need(env.APPLE_IAP_ENVIRONMENT?.trim() === "Production", "APPLE_IAP_ENVIRONMENT");
    for (const name of ["APPLE_IAP_APP_ID", "APPLE_IAP_KEY_ID", "APPLE_IAP_ISSUER_ID", "APPLE_IAP_KEY"]) need(set(name), name);
    if (list.length === before) list.push("APPLE_IAP_APP_ID, APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER_ID or APPLE_IAP_KEY (one isn't in the right form)");
  }
  return list;
}
