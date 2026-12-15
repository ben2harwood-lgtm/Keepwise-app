import { MONTHLY_REMINDERS, YEARLY_REMINDER_TIMING } from "./notices/schedule";
import { gbpPence, isPlan, offer, plans, type Plan } from "./pricing";
import { DMCC_SUBSCRIPTIONS_START, firstRenewal, startOfUkDay, ukDate, underDmcc } from "./billing/subscription";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ownEndsAt, type AccessUser } from "./access";
import { membershipAccessDays, renewalOpen } from "./membership";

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
  const reminders = interval === "month" ? MONTHLY_REMINDERS : `We email you ${YEARLY_REMINDER_TIMING} each renewal.`;
  return {
    tier, label: tier === "system" ? name : "Membership renewal",
    price: tier === "system" ? `${price} for a ${interval}` : `${price}, one payment`,
    note: tier === "system"
      ? `One membership for the whole household. It starts the day you pay and renews automatically at ${price} a ${interval} unless you cancel. ${reminders} You can cancel any time from your account in one step.`
      : "One more year of the same household membership.",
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
  if (tier === "gift" && !SUBSCRIPTION_BILLING_READY) throw new Error("checkout_denied");
  // The tick must be in the wording in force now (startNowWording), and the checkout must close before the contract
  // rules change at the next boundary (checkoutOpenNow), so a buyer always pays under the words they were shown.
  if (startWording !== startNowWording(now).version || !checkoutOpenNow(now)) throw new Error("checkout_wording");
  const adult = await io.adult();
  if (!adult || (tier === "stay-current" && (plan !== "family-year" || !adult.hasPaidPurchase)) ||
      (tier === "system" && adult.hasPaidPurchase)) throw new Error("checkout_denied");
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

/** Only pass an adult returned by verified server auth. No browser user id enters here. */
export function databaseCheckoutIo(db: SupabaseClient, adult: AccessUser,
  createSession: CheckoutIo["createSession"], priceId: string, terminalUnpaid?: (intent: CheckoutIntent, replacement?: Plan) => Promise<string>, providerContext?: string): CheckoutIo {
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
        const intent: CheckoutIntent = { id: row.id, tier: row.tier, plan: row.plan, amountPence: row.amount_pence, currency: row.currency,
          priceId: row.price_id, sessionId: row.session_id, createdAt: row.created_at, providerContext: row.provider_context };
        const current = (tier !== "system" || row.plan === plan) && row.price_id === priceId && row.amount_pence === checkoutConfig(tier, plan).amountPence;
        // KW-A8C/KW-A8D: an abandoned renewal is retired the same way as an abandoned first purchase.
        const retirable = !attempt && !!terminalUnpaid && !!intent.sessionId;
        if (current && !retirable) return intent;
        if (!retirable) throw new Error("intent_recovery_required");
        let provider_session: string;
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

/** Live sales stay closed pending the 8 January readiness review. */
export const SUBSCRIPTION_BILLING_READY = false;
export function liveCheckoutAllowed(mode: "test" | "live" | undefined): boolean {
  return mode !== "live" || SUBSCRIPTION_BILLING_READY;
}

export const RENEWAL_REMINDER_LINE = `Reminder: we email you ${YEARLY_REMINDER_TIMING} each yearly renewal, with the date, the price and how to cancel.`;

/** The UK date for checkout and the examples in section 5 of the terms. */
export function firstRenewalDate(paidAt: Date, interval: "year" | "month" = "year"): string {
  return firstRenewal(paidAt, interval).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
}

// These terms also travel with the purchase in both formats of the durable confirmation.
export const PAYMENT_AND_SUPPLY = "Card payments only. We supply the membership online only to parents and carers aged 18 or over for one household. There is no physical delivery, delivery charge or deposit.";
export const DIGITAL_ACCESS = "You need an up-to-date web browser with JavaScript, an internet connection and access to email for your sign-in code. Use a phone, tablet or computer. Allow browser storage to save progress and use the print option to print or save a PDF. Each adult keeps their own sign-in private.";
export const PRICE_CHANGE = "If we ever change the renewal price, we tell you before your next renewal. We email the new amount and date in time for you to cancel. The new price applies only at renewal. We do not change your payment frequency.";
export const CANCEL_NOTICE = "No notice period applies. Choose “Cancel renewal” in your account before the renewal date to avoid the next charge. Access continues until the paid period ends. Any payment already due remains payable.";
export const INITIAL_RIGHT = "Your legal cooling-off period starts when you enter the contract. You can cancel without giving a reason until the end of the 14th day after the day you enter the contract.";
export const DECEMBER_CONTENT = "If you ask us to start immediately, you acknowledge that once the library and downloads open, the right to cancel does not apply to that digital content. You can still cancel the service.";
export const JANUARY_CONTENT = "Starting straight away does not affect this right for the whole membership.";
export const REMEDIES = "Under the Consumer Rights Act 2015 we must provide the service with reasonable care and skill. Digital content must be as described, of satisfactory quality and fit for its agreed purpose. You can ask us to repeat a faulty service or provide a repair or replacement for faulty digital content at no cost. If that is impossible or we cannot do it within a reasonable time without significant inconvenience, you may be entitled to a price reduction, up to a full refund.";
export const WORKING_DAY = "If the 14th day after payment falls on a weekend or a bank holiday anywhere in the UK, our full refund promise runs until the end of the next working day.";
export const CANCELLATION_EFFECT = "The law may allow a deduction for service already provided at your request. Under our promise we make no deduction. Cancellation during cooling-off ends access immediately. We refund the original card without undue delay and within 14 days of hearing from you. For an unpaid renewal, choose “End now” to cancel the payment as well.";

export function monthlyEquivalent(pence: number, interval: "year" | "month") {
  return interval === "year" ? ` (about ${gbpPence(Math.round(pence / 12))} a month)` : "";
}

// The confirmation uses the amount actually paid, even if the plan price has since changed.
export function minimumCommitment(plan: Plan, pence: number = plans[plan].pence) {
  const { interval } = plans[plan];
  return `${gbpPence(pence)} for one ${interval}${monthlyEquivalent(pence, interval)}`;
}

/**
 * The key information shown together before payment, separate from the full terms
 * (DMCC Act 2024 s256, Schedule 23). Monthly equivalents are rounded to the penny.
 */
export function keyInfo(now = new Date(), plan: Plan = "family-year"): string[] {
  const { interval, pence } = plans[plan];
  const yearly = interval === "year";
  const dmcc = underDmcc(now);
  const equivalent = monthlyEquivalent(pence, interval);
  const renews = firstRenewalDate(now, interval);
  const timing = yearly ? ", and a day later if you pay after it: always 365 days after the day you pay" : ", one calendar month after payment";
  return [
    `Today: you pay ${gbpPence(pence)} for your first ${interval}${equivalent}.`,
    `Minimum commitment: ${minimumCommitment(plan)}. You can stop renewal immediately.`,
    `Starts: today. Your membership opens as soon as the payment goes through, and your first ${interval} runs for ${yearly ? "365 days" : "one calendar month"} from then.`,
    `First renewal: ${renews} if you pay before midnight tonight (UK time)${timing}, at ${gbpPence(pence)}${equivalent}. It then renews automatically every ${interval} unless you cancel. You owe each payment on the renewal date.`,
    PRICE_CHANGE,
    yearly ? RENEWAL_REMINDER_LINE : MONTHLY_REMINDERS,
    `Cancel: any time, in one step, from your account page. ${CANCEL_NOTICE}`,
    `${INITIAL_RIGHT} ${dmcc ? JANUARY_CONTENT : DECEMBER_CONTENT}`,
    `Refunds: you can cancel within 14 days of paying, by the end of the 14th day after the day you pay (or of the next working day, if that day is a weekend or a bank holiday anywhere in the UK), and get the whole payment back, whether or not you have used it. We promise the same after every ${interval}ly renewal. This is on top of your rights under UK consumer law.`,
    // Contracts made from 1 January 2027 have the statutory renewal cooling-off period (DMCC Act 2024 s265; the
    // 2026 Regulations): stated for them (Schedule 23), and never claimed for a December contract.
    ...(yearly && dmcc ? [RENEWAL_COOLING_OFF_LINE] : []),
  ];
}

/** The day the DMCC subscription contract rules start for new contracts (UK calendar). */
export { DMCC_SUBSCRIPTIONS_START };
export const RENEWAL_COOLING_OFF_LINE = "Your legal right after each renewal: you can also cancel within 14 days after each yearly renewal (to the end of the 14th day after the renewal day) without giving a reason. Under that right a refund can be reduced for the days you have used, but our promise above means you get the whole renewal payment back.";

/** The express request to start during the cancellation period (CCR 2013 reg 36), ticked before every checkout. */
export const START_NOW_FIELD = "start_now";
/**
 * December contracts: the membership is a service (the plan, updates, account) with digital content (the library
 * and downloads) that opens at once, so the express request to start (CCR 2013 reg 36) comes with the
 * acknowledgement for digital content (reg 37), and our own promise is kept separate so nobody loses money.
 */
export const START_NOW_DECEMBER = {
  version: "2026-12-11.2",
  label: "Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel, and that once the library and downloads open, the law’s right to cancel does not apply to that digital content. KeepWise’s own promise still applies: if I cancel within the 14 days, I get the whole payment back.",
} as const;
/**
 * Contracts from 1 January 2027 (the Digital Markets, Competition and Consumers Act 2024 subscription rules and the
 * 2026 Regulations, SI 2026/1275): a waiver of the right to cancel is allowed only for a subscription that is digital
 * content alone (reg 7), and the membership mixes a service with content, so the buyer keeps the right. The tick is
 * only the request to start straight away.
 */
export const START_NOW_JANUARY = {
  version: "2027-01-01.1",
  label: "Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel. I keep my legal right to cancel within those 14 days, and KeepWise’s own promise means I get the whole payment back if I do.",
} as const;
/** The tick in force at a moment (UK calendar): the form posts its version, and checkout refuses any other. */
export function startNowWording(now = new Date()): { version: string; label: string } {
  return ukDate(now) >= DMCC_SUBSCRIPTIONS_START ? START_NOW_JANUARY : START_NOW_DECEMBER;
}
/** Every tick wording ever shown, by version (the purchase confirmation quotes the one the buyer ticked). */
export const START_NOW_VERSIONS: Readonly<Record<string, string>> = {
  [START_NOW_DECEMBER.version]: START_NOW_DECEMBER.label,
  [START_NOW_JANUARY.version]: START_NOW_JANUARY.label,
};
/** Minutes a Stripe Checkout Session must stay open at the least (Stripe: expires_at at least 30 minutes ahead). */
const MIN_SESSION_MINUTES = 45;
/**
 * The rules for a new contract change at UK midnight starting 1 January 2027. A checkout started before then must be
 * paid before then, under the words it showed: its Stripe session expires at that midnight (checkoutSessionExpiry),
 * and checkout is refused in the last 45 minutes (false), so nobody is caught across the line.
 */
export function checkoutOpenNow(now = new Date()): boolean {
  const boundary = startOfUkDay(DMCC_SUBSCRIPTIONS_START).getTime();
  return now.getTime() >= boundary || boundary - now.getTime() >= MIN_SESSION_MINUTES * 60_000;
}
/** The Stripe session expiry (unix seconds) for a session created at createdAt, when it must close early; else null. */
export function checkoutSessionExpiry(createdAt: Date): number | null {
  const boundary = startOfUkDay(DMCC_SUBSCRIPTIONS_START).getTime();
  const stripeDefault = createdAt.getTime() + 24 * 3_600_000;
  return createdAt.getTime() < boundary && stripeDefault > boundary ? Math.floor(boundary / 1000) : null;
}
