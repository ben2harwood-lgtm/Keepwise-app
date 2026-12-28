import { GIFT_SALES_READY, SUBSCRIPTION_BILLING_READY } from "./account-release.mjs";
import { appOrigin } from "./auth/policy";
import { configuredHost, isLiveHost, siteHost } from "./holding";
import { adultTag } from "./household/adult-tag";
import { monthlyReminders, yearlyReminderTiming } from "./notices/schedule";
import { gbpPence, isOfferedPlan, isPlan, offer, plans, type Plan } from "./pricing";
import { MONTHLY_BILLING } from "./offer";
import { DMCC_SUBSCRIPTIONS_START, firstRenewal, startOfUkDay, ukDate } from "./billing/subscription";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ownEndsAt, type AccessUser } from "./access";
import { claimSignedOff } from "./trust/claims";
import { accessOpen, membershipAccessDays, renewalOpen } from "./membership";

export const CHECKOUT_TIERS = ["system", "stay-current"] as const;
export type CheckoutTier = (typeof CHECKOUT_TIERS)[number];
export function isCheckoutTier(value: string): value is CheckoutTier {
  return CHECKOUT_TIERS.includes(value as CheckoutTier);
}
export function checkoutPath(tier: CheckoutTier, plan: Plan = "family-year") {
  return `/checkout/${tier}${plan === "family-year" ? "" : `?plan=${plan}`}`;
}
// A gift uses the same intent and verified payment path, but never the ordinary checkout page or POST.
export type BillingTier = CheckoutTier | "gift";
export function isBillingTier(value: string): value is BillingTier {
  return value === "gift" || isCheckoutTier(value);
}
export function checkoutConfig(tier: BillingTier, plan: Plan = "family-year") {
  if (tier === "gift") return {
    tier, label: "Gift membership", price: gbpPence(offer.giftPence), amountPence: offer.giftPence,
    note: "One payment for 365 days from redemption. No automatic renewal.", available: false,
  };
  const { name, pence, interval } = plans[plan];
  const price = gbpPence(pence);
  return {
    tier, label: tier === "system" ? name : "Membership renewal",
    price: tier === "system" ? `${price} for a ${interval}` : `${price}, one payment`,
    amountPence: pence,
    // Legacy STRIPE_PAYMENT_LINK_SYSTEM / STRIPE_PAYMENT_LINK_STAY_CURRENT cannot authenticate an adult.
    available: false,
  };
}
export interface CheckoutIntent {
  id: string; tier: BillingTier; plan?: Plan | null; amountPence: number; currency: "GBP";
  priceId: string; sessionId: string | null; createdAt: string; providerContext?: string | null;
}
export interface CheckoutIo {
  adult(): Promise<AccessUser | null>;
  createIntent(userId: string, tier: BillingTier, plan?: Plan): Promise<CheckoutIntent>;
  /** Trusted server adapter: idempotency key = intent.id; never accept browser metadata. */
  createSession(intent: CheckoutIntent): Promise<{ id: string; url: string; intentId: string; tier: BillingTier; amountPence: number; currency: "GBP" }>;
  bindSession(intentId: string, sessionId: string): Promise<void>;
  /** Records the buyer's express request to start straight away, in the wording they were shown, against the checkout. */
  noteStartNow(intentId: string, wording: string): Promise<void>;
}
/** Redirect only after durable session binding. The native adapter verifies provider mode and terms. */
export async function prepareCheckout(tier: BillingTier, io: CheckoutIo, startWording = startNowWording().version, now = new Date(), plan: Plan = "family-year"): Promise<string> {
  if (tier === "gift" && !(SUBSCRIPTION_BILLING_READY && GIFT_SALES_READY)) throw new Error("checkout_denied");
  // The tick must be in the wording in force now (startNowWording), and the checkout must close before the contract
  // rules change at the next boundary (checkoutOpenNow), so a buyer always pays under the words they were shown.
  if (!isOfferedPlan(plan)) throw new Error("checkout_denied");
  if (startWording !== startNowWording(now, plan).version || !checkoutOpenNow(now)) throw new Error("checkout_wording");
  const adult = await io.adult();
  if (!adult || (tier === "stay-current" && (plan !== "family-year" || !adult.hasPaidPurchase || adult.hasSubscriptionWindow)) ||
      // A membership of their own that has ended may be bought again. kws_create_intent decides whether it is really over.
      (tier === "system" && adult.hasPaidPurchase && !(adult.hasSubscriptionWindow && !accessOpen(ownEndsAt(adult))))) throw new Error("checkout_denied");
  // KW-A8D: with MEMBERSHIP_ACCESS_DAYS set, renewal opens only once access has ended or is within the window.
  if (tier === "stay-current" && membershipAccessDays() !== null && !renewalOpen(ownEndsAt(adult))) throw new Error("checkout_denied");
  const intent = await io.createIntent(adult.id, tier, plan);
  if (intent.tier !== tier || (tier === "system" && intent.plan !== plan) || intent.amountPence !== checkoutConfig(tier, plan).amountPence || intent.currency !== "GBP") {
    throw new Error("checkout_binding");
  }
  // Recorded before Stripe is reached, so every payment has the request on file.
  await io.noteStartNow(intent.id, startWording);
  const session = await io.createSession(intent);
  const url = new URL(session.url);
  if (session.intentId !== intent.id || session.tier !== tier || session.amountPence !== intent.amountPence ||
      session.currency !== intent.currency || !/^cs_[A-Za-z0-9_]+$/.test(session.id) || url.origin !== "https://checkout.stripe.com" || url.username || url.password) {
    throw new Error("checkout_binding");
  }
  await io.bindSession(intent.id, session.id);
  return url.href;
}

/** Longer than a slow first request can take to reach Stripe and save its session (kws_retire_unstarted agrees). */
const UNSTARTED_MS = 15 * 60_000;

/** Only pass an adult returned by verified server auth. No browser user id enters here. */
export function databaseCheckoutIo(db: SupabaseClient, adult: AccessUser,
  createSession: CheckoutIo["createSession"], priceId: string, terminalUnpaid?: (intent: CheckoutIntent, replacement?: Plan) => Promise<string>, providerContext?: string,
  confirmedInterval: "year" | "month" | null = null): CheckoutIo {
  return {
    adult: async () => adult, createSession,
    async createIntent(userId, tier, plan: Plan = "family-year") {
      if (userId !== adult.id) throw new Error("checkout_denied");
      const identity = await db.from("users").select("auth_subject").eq("id", adult.id).single();
      if (identity.error || !identity.data?.auth_subject) throw new Error("checkout_denied");
      // Return an existing opportunity unchanged; retire only after provider proof.
      for (let attempt = 0; attempt < 2; attempt++) {
        // KW-A8D: with an access period set, a renewal can be bought before the end (kwa8d_create_renewal).
        const result = tier === "system"
          ? await db.rpc("kws_create_intent", { context_digest: providerContext ?? null, subject: identity.data.auth_subject,
            selected_plan: plan, provider_price: priceId, amount: plans[plan].pence })
          : tier === "stay-current" && membershipAccessDays() !== null
          ? await db.rpc("kwa8d_create_renewal", { context_digest: providerContext ?? null, subject: identity.data.auth_subject,
            provider_price: priceId, amount: checkoutConfig(tier).amountPence })
          : await db.rpc(providerContext ? "kwa8b_create_intent" : "kw005_create_intent", { ...(providerContext ? { context_digest: providerContext } : {}), subject: identity.data.auth_subject, package: tier,
          provider_price: priceId, amount: checkoutConfig(tier).amountPence });
        const row = result.data;
        if (result.error || !row) throw new Error("checkout_unavailable");
        if (row.user_id !== adult.id || row.auth_subject !== identity.data.auth_subject || row.refunded ||
            row.tier !== tier || row.currency !== "GBP") throw new Error("checkout_binding");
        // Already paid for, so never a new session. After a membership is over, the database hands back a fresh row instead.
        if (tier === "system" && adult.hasPaidPurchase && (row.paid_at || row.payment_id)) throw new Error("checkout_denied");
        const intent: CheckoutIntent = { id: row.id, tier: row.tier, plan: row.plan, amountPence: row.amount_pence, currency: row.currency,
          priceId: row.price_id, sessionId: row.session_id, createdAt: row.created_at, providerContext: row.provider_context };
        // Old sessions remain readable for terminal proof, but cannot take a new acceptance.
        const sameOffer = tier !== "system" || (row.plan === plan && (row.provider_context ?? null) === (providerContext ?? null));
        const current = sameOffer && row.price_id === priceId && row.amount_pence === checkoutConfig(tier, plan).amountPence;
        // KW-A8C/KW-A8D: an abandoned renewal is retired the same way as an abandoned first purchase.
        const retirable = !attempt && !!terminalUnpaid && !!intent.sessionId;
        // No session id was ever saved, so nobody was sent to pay. Past Stripe's retry window, or for another plan or price,
        // the row can never be used again: set it aside and start afresh. The database checks this for itself.
        const age = Date.now() - Date.parse(intent.createdAt);
        if (!attempt && !intent.sessionId && !row.paid_at && !row.payment_id && age > (current ? 23 * 3_600_000 : UNSTARTED_MS)) {
          const cleared = await db.rpc("kws_retire_unstarted", { intent: intent.id });
          if (cleared.error) throw new Error("intent_recovery_required");
          continue;
        }
        if (current && !retirable) return intent;
        if (!retirable) throw new Error("intent_recovery_required");
        let provider_session: string;
        // A legacy POST may omit the plan and default to yearly. Never let that retire a monthly session.
        if (tier === "system" && isPlan(intent.plan) && plans[intent.plan].interval !== plans[plan].interval &&
            confirmedInterval !== plans[plan].interval) throw new Error("checkout_interval");
        const changingPlan = tier === "system" && isPlan(intent.plan) && intent.plan !== plan;
        if (changingPlan && (row.paid_at || row.payment_id)) throw new Error("intent_recovery_required");
        try { provider_session = await terminalUnpaid(intent, changingPlan ? plan : undefined); } catch (error) {
          // Today's price, session not proven expired+unpaid (open or paid): reuse it unchanged.
          if (current && error instanceof Error && error.message === "intent_recovery_required") return intent;
          throw error;
        }
        // Only retire the exact binding verified by Stripe.
        if (provider_session !== intent.sessionId) throw new Error("intent_recovery_required");
        const retired = await db.rpc("kwa8b_retire_intent", { intent: intent.id, provider_session });
        if (retired.error) throw new Error("intent_recovery_required");
      }
      throw new Error("intent_recovery_required");
    },
    async noteStartNow(intent, wording) {
      const result = await db.rpc("kws_note_start_now", { intent, wording });
      if (result.error || result.data?.noted !== true) throw new Error("checkout_unavailable");
    },
    async bindSession(intent, provider_session) {
      const result = await db.rpc("kw005_bind_session", { intent, provider_session });
      if (result.error) throw new Error("checkout_unavailable");
    },
  };
}

/** Live sales stay closed pending the 8 January readiness review (lib/account-release.mjs). */
export { GIFT_SALES_READY, SUBSCRIPTION_BILLING_READY };
/**
 * Test keys never sell on the real address: a public test card would open a real membership. Rehearse on another one.
 * Both the address this site is set up for and the one asked for must be known not to be it. A caller without a request
 * (a page built in advance) is judged by the first alone.
 */
export function liveCheckoutAllowed(mode: "test" | "live" | undefined, host?: string | null): boolean {
  if (mode === "test") return appOrigin() !== null && !isLiveHost(configuredHost()) && !isLiveHost(siteHost(host));
  return mode === "live" && SUBSCRIPTION_BILLING_READY;
}

export const renewalReminderLine = () => `Reminder: we email you ${yearlyReminderTiming("each yearly renewal")}, with the date, the price and how to cancel.`;

/** The UK date for checkout and the examples in section 5 of the terms. */
export function firstRenewalDate(paidAt: Date, interval: "year" | "month" = "year"): string {
  return firstRenewal(paidAt, interval).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
}

export const CANCEL_NOTICE = "No minimum notice is needed. Cancel before the renewal date to avoid the next payment.";
export const PRICE_CHANGES = "Price changes apply only at renewal. We email you the new price in time to cancel.";
export const MINIMUM_COMMITMENT = "Minimum commitment is the first paid period, subject to your cancellation and refund rights.";

/**
 * The key information shown together before payment, separate from the full terms
 * (DMCC Act 2024 s256, Schedule 23). Monthly equivalents are rounded to the penny.
 */
export function keyInfo(now = new Date(), plan: Plan = "family-year"): string[] {
  const { interval, pence } = plans[plan];
  const yearly = interval === "year";
  const equivalent = yearly ? ` (about ${gbpPence(Math.round(pence / 12))} a month)` : "";
  const renews = firstRenewalDate(now, interval);
  const timing = yearly
    ? `${renews} if you pay before midnight tonight (UK time), and a day later if you pay after it: always 365 days after the day you pay`
    : `${renews} (UK time) if you start now`;
  return [
    `Today: you pay ${gbpPence(pence)} for your first ${interval}${equivalent}.`,
    `Starts: today. Your membership opens when your confirmation email arrives, or as soon as you save the copy on screen. Your first ${interval} lasts ${yearly ? "365 days" : "one calendar month from the start of your subscription"}. ${MINIMUM_COMMITMENT}`,
    `First renewal: ${timing}, at ${gbpPence(pence)}${equivalent}. It then renews automatically every ${interval} unless you cancel.`,
    `If we ever change the renewal price, we tell you before your next renewal. ${PRICE_CHANGES}`,
    ...(yearly ? [renewalReminderLine()] : [MONTHLY_BILLING, monthlyReminders()]),
    `Cancel: any time, in one step, from your account page. ${CANCEL_NOTICE} Your membership then runs to the end of the ${interval} you have paid for and is not renewed.`,
    `Refunds: you can cancel within 14 days of paying, by the end of the 14th day after the day you pay (or of the next working day, if that day is a weekend or a bank holiday anywhere in the UK), and get the whole payment back, whether or not you have used it. We promise the same after every ${interval}ly renewal. This is on top of your rights under UK consumer law.`,
    // The first cancellation right is every plan's, and comes before the one after each renewal.
    ...(claimSignedOff("CLM-400-217") && ukDate(now) >= DMCC_SUBSCRIPTIONS_START ? [INITIAL_CANCELLATION_LINE] : []),
    // Contracts made from 1 January 2027 have the statutory renewal cooling-off period (DMCC Act 2024 s265; the
    // 2026 Regulations): stated for them (Schedule 23), and never claimed for a December contract.
    ...(yearly && ukDate(now) >= DMCC_SUBSCRIPTIONS_START ? [RENEWAL_COOLING_OFF_LINE] : []),
  ];
}
/** Useful, but not one of the things the law lists, so it stays out of the key information (Schedule 23). */
export const HOUSEHOLD_LINE = "Household: one membership covers your household. Each adult keeps their own sign-in private, and children use the material with an adult.";

/** The day the DMCC subscription contract rules start for new contracts (UK calendar). */
export { DMCC_SUBSCRIPTIONS_START };
/** The initial right to cancel, for contracts from 1 January 2027 (Schedule 23 para 11). A December contract may lose it for digital content. */
export const INITIAL_CANCELLATION_LINE = "Your legal right to cancel starts on the day you enter into the contract and normally ends at the end of the 14th day afterwards. Our refund promise may give you longer. The full pre-contract information explains your cancellation rights and how to use them.";
export const RENEWAL_COOLING_OFF_LINE = "Your legal right after each renewal: you can also cancel within 14 days after each yearly renewal (to the end of the 14th day after the renewal day) without giving a reason. Under that right a refund can be reduced for the days you have used, but our promise above means you get the whole renewal payment back.";

/**
 * Whose checkout page this was, and for a renewal which membership it would extend. A form left open is refused once another
 * adult has signed in, or the membership has changed. The server works it out again from the sign-in and never trusts it.
 */
export const BUYER_FIELD = "buyer";
export function buyerTag(tier: CheckoutTier, adult: AccessUser): string {
  return adultTag(tier === "stay-current" ? `${adult.id}:${ownEndsAt(adult) ?? ""}` : adult.id, `checkout-${tier}`);
}

/** The express request to start during the cancellation period (CCR 2013 reg 36), ticked before every checkout. */
export const START_NOW_FIELD = "start_now";
/**
 * December contracts: the membership is a service (the plan, updates, account) with digital content (the library
 * and downloads) that opens at once, so the express request to start (CCR 2013 reg 36) comes with the
 * acknowledgement for digital content (reg 37), and our own promise is kept separate so nobody loses money.
 */
const originalDecember = {
  version: "2026-12-11.2",
  label: "Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel, and that once the library and downloads open, the law’s right to cancel does not apply to that digital content. KeepWise’s own promise still applies: if I cancel within the 14 days, I get the whole payment back.",
} as const;
/**
 * Contracts from 1 January 2027 (the Digital Markets, Competition and Consumers Act 2024 subscription rules and the
 * 2026 Regulations, SI 2026/1275): a waiver of the right to cancel is allowed only for a subscription that is digital
 * content alone (reg 7), and the membership mixes a service with content, so the buyer keeps the right. The tick is
 * only the request to start straight away.
 */
const originalJanuary = {
  version: "2027-01-01.1",
  label: "Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel. I keep my legal right to cancel within those 14 days, and KeepWise’s own promise means I get the whole payment back if I do.",
} as const;
/** Since 22 December 2026 the plan ticks say when the membership really opens: once the confirmation is delivered or
 * saved (lib/notices/waiting.ts). An upgrade is already open, so it keeps the original wording. */
const opens = (label: string) => label.replace("it opens as soon as I pay, inside", "it opens once my confirmation has reached me, or I have saved it, inside");
// Keep each recorded label immutable. The database accepts date.revision values only.
// These are the choices the buyer ticked, including the billing period for Family.
function planTicks(choice: string, december: string, january: string) {
  return {
    december: { version: december, label: `${choice} ${opens(originalDecember.label)}` },
    january: { version: january, label: `${choice} ${opens(originalJanuary.label)}` },
  };
}
const ticks = {
  "family-year": planTicks("I choose KeepWise Family for a year.", "2026-12-22.1", "2027-01-01.6"),
  "family-month": planTicks("I choose KeepWise Family for a month.", "2026-12-22.2", "2027-01-01.7"),
  "plus-year": planTicks("I choose KeepWise Family Plus for a year.", "2026-12-22.3", "2027-01-01.8"),
};
/** From when CLM-400-218 is approved. The confirmation can arrive late, so these no longer promise that the membership opens
 * inside the 14 days. The database knows these versions too (kwn_start_wording_fits in kwn_sending_fixes.sql). */
const startNow = "Please start my membership straight away, without waiting for my 14 days to cancel to end. I understand that it opens when you record delivery of my confirmation email or I confirm that I have saved my copy.";
const newTicks = (choice: string, december: string, january: string) => ({
  december: { version: december, label: `${choice} ${startNow} I also understand that once the library and downloads open, the law’s right to cancel does not apply to that digital content. KeepWise’s own promise still applies: if I cancel within the 14 days, I get the whole payment back.` },
  january: { version: january, label: `${choice} ${startNow} I keep my legal right to cancel within those 14 days, and KeepWise’s own promise means I get the whole payment back if I do.` },
});
const openingTicks = {
  "family-year": newTicks("I choose KeepWise Family for a year.", "2026-12-28.1", "2027-01-01.9"),
  "family-month": newTicks("I choose KeepWise Family for a month.", "2026-12-28.2", "2027-01-01.10"),
  "plus-year": newTicks("I choose KeepWise Family Plus for a year.", "2026-12-28.3", "2027-01-01.11"),
};
export const START_NOW_DECEMBER = ticks["family-year"].december;
export const START_NOW_JANUARY = ticks["family-year"].january;

/** An upgrade changes the existing subscription. Its express request keeps the original wording. */
export function upgradeStartWording(now: Date) {
  return ukDate(now) >= DMCC_SUBSCRIPTIONS_START ? originalJanuary : originalDecember;
}

/** The tick in force for this plan at a moment (UK calendar). */
export function startNowWording(now = new Date(), plan: Plan = "family-year") {
  const pair = (claimSignedOff("CLM-400-218") ? openingTicks : ticks)[plan];
  return ukDate(now) >= DMCC_SUBSCRIPTIONS_START ? pair.january : pair.december;
}
/** The plan ticks used before 22 December 2026, never on a live sale. */
const earlierTicks = [
  ["I choose KeepWise Family for a year.", "2026-12-13.1", "2027-01-01.2"],
  ["I choose KeepWise Family for a month.", "2026-12-13.2", "2027-01-01.3"],
  ["I choose KeepWise Family Plus for a year.", "2026-12-13.3", "2027-01-01.4"],
].flatMap(([choice, december, january]) => [
  { version: december, label: `${choice} ${originalDecember.label}` }, { version: january, label: `${choice} ${originalJanuary.label}` },
]);
/** Purchase confirmations must still quote the original, pre-plan wording. */
export const START_NOW_VERSIONS: Readonly<Record<string, string>> = Object.fromEntries(
  [originalDecember, originalJanuary, ...earlierTicks, ...[...Object.values(ticks), ...Object.values(openingTicks)].flatMap(pair => [pair.december, pair.january])]
    .map(({ version, label }) => [version, label]),
);
/** Minutes a Stripe Checkout Session must stay open at the least (Stripe: expires_at at least 30 minutes ahead). */
const MIN_SESSION_MINUTES = 45;
/**
 * The rules for a new contract change at UK midnight starting 1 January 2027. A checkout started before then must be
 * paid before then, under the words it showed: its Stripe session expires at that midnight (checkoutSessionExpiry),
 * and checkout is refused from 45 minutes before it (false), so nobody is caught across the line.
 */
export function checkoutOpenNow(now = new Date()): boolean {
  const boundary = startOfUkDay(DMCC_SUBSCRIPTIONS_START).getTime();
  return now.getTime() >= boundary || boundary - now.getTime() > MIN_SESSION_MINUTES * 60_000;
}
/** The Stripe session expiry (unix seconds) for a session created at createdAt, when it must close early; else null. */
export function checkoutSessionExpiry(createdAt: Date): number | null {
  const boundary = startOfUkDay(DMCC_SUBSCRIPTIONS_START).getTime();
  const stripeDefault = createdAt.getTime() + 24 * 3_600_000;
  return createdAt.getTime() < boundary && stripeDefault > boundary ? Math.floor(boundary / 1000) : null;
}
