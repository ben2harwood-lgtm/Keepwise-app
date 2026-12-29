/**
 * Team 2: the scheduled notices run (POST /api/ops/notices, once a day). For each kind of notice it
 * asks the database what is due, claims each send in the ledger, renders it, sends it through the
 * configured EmailSender, and records the outcome. A delivered notice is never repeated. One the provider refused
 * is retried on a later run; one whose outcome is unknown is retried inside the provider's 24-hour
 * idempotency window under the same key, so it can't go twice. Opt-in emails stop there (5 attempts).
 * Notices the law requires (OPTIONAL has the rest) are never given up
 * on: no cap, and past the window under a new key (a second copy does no harm, a missing one does).
 *
 * Order matters: statutory notices (renewal reminders, the cooling-off notice) go first, so the daily
 * cap of the free sending plan is spent on them before any opt-in email.
 */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { expectedPence, isPlan } from "../pricing";
import { stripeConfig } from "../billing/fulfilment";
import { cancelDeadlines, lastCancellationDay, reminderDays } from "../billing/subscription";
import { ukDate } from "../billing/uk-days.mjs";
import { checkMessage, SendFailed, type EmailSender, type SendResult } from "./provider";
import { ackDeadline } from "./ack-deadline";
import type { RequestBudget } from "./request-budget";
import { acknowledgement, checkInReminder, coolingOffNotice, giftCancelled, giftPurchaseConfirmation, paymentFailed, purchaseConfirmation, radarEmail, renewalReminder, yearlyRecheckReminder, type Plan, type Rendered } from "./templates";
import { unsubscribeQuery, type OptInKind } from "./tokens";
import { COOLING_OFF_WITHIN_DAYS } from "./schedule";
import { ukQuarter, ukWeek } from "./periods";
import { radarIssueFor } from "./radar";
import { claimSignedOff } from "../trust/claims";
import { PAYMENT_FAILED_CLAIMS } from "./wording";
import { yearlyRecheckOn } from "../recheck/flag";
import { RECHECK_WINDOW_DAYS } from "../recheck/schedule";
import type { RadarIssue } from "./templates";

export type NoticeKind = "purchase_confirmation" | "gift_confirmation" | "acknowledgement" | "renewal_early" | "renewal_late" | "renewal_monthly" | "cooling_off" | "payment_failed" | "checkin" | "radar" | "recheck";

/** Resend's free plan allows 100 a day; keep a margin for anything sent by hand. */
export const DEFAULT_DAILY_CAP = 90;
/** Emails to our own support inbox share the provider's 100. These few places come out of the margin above the cap. */
export const SUPPORT_EMAILS_A_DAY = 6;
/** A place for one support email. False when today's `most` have gone: the run's own answer still says what needs doing. */
export async function supportPlace(db: SupabaseClient, sender: EmailSender, request: string, now: Date, most = SUPPORT_EMAILS_A_DAY): Promise<boolean> {
  if (sender.name !== "resend") return true;
  const { data, error } = await db.rpc("kwn_support_place", { request, at: now.toISOString(), most });
  if (error || typeof data !== "boolean") throw new Error("notices_kwn_support_place");
  return data;
}
/** Emails no law requires stop once half the day's places are gone, so a quarter's first morning leaves room for the rest. */
const optionalCap = (cap: number) => Math.floor(cap / 2);
const LEASE_MINUTES = 15;
/** Resend keeps an idempotency key for 24 hours; an attempt with an unknown outcome is retried only within 23. */
const IDEMPOTENCY_WINDOW_HOURS = 23;

export interface RunOptions {
  origin: string;
  now: Date;
  dryRun: boolean;
  cap?: number;
  /** At most this many provider calls in this run, so one run fits the host's request limit. The rest wait for the next. */
  batch?: number;
  /** Counts the run's calls. `db` must be the one it counts. `keep` calls are left for whatever the caller does next. */
  budget?: RequestBudget;
  keep?: number;
  env?: Record<string, string | undefined>;
  radarIssues?: readonly RadarIssue[];
  /** Quick runs after a payment or one successful membership action. Default: everything. */
  only?: "confirmations" | "renewals" | { acknowledgement: string | null };
}
type ExceptionReason = "batched" | "capped" | "claimed" | "nearMidnight" | "expired" | "failed" | "badRecord" | "ledger" | "providerStopped" | "senderOff" | "overdue" | "sentLate";
export interface RunReport {
  dryRun: boolean;
  due: Record<NoticeKind, number>;
  sent: Record<NoticeKind, number>;
  /** Unsent after this run. On dry runs, projected overflow assuming every claim and send succeeds. */
  backlog: Record<NoticeKind, number>;
  exceptions: { kind: NoticeKind; key: string; lastSafeDay: string; reason: ExceptionReason }[];
  failed: Record<NoticeKind, number>;
  /** Undelivered reminders needing support, including previous runs. Omitted on confirmation-only runs. */
  renewalSupport?: { kind: NoticeKind; unresolved: number }[];
  /** Emails the provider accepted after another run had taken the send over, not known to have arrived. Daily run only. */
  lateReceipts?: { kind: NoticeKind; key: string; provider_id: string; accepted_at: string }[];
  /** The daily run could not clear or read the late receipts, so some may be kept past their 30 days. */
  receiptsNotCleared?: true;
  /** The provider refused everything (its key, or its rate or daily limit), so the run stopped. */
  providerRefused?: string;
  skipped: { capped: number; batched: number; claimed: number; noUnsubscribeLink: number; noRadarIssue: boolean; nearMidnight: number; expired: number };
}

export interface NoticeDates {
  contract_made: string;
  dispatched_at: string | null;
  cancel_info_at: string | null;
  info_duty_met: boolean | null;
  /** The first compliant correction on record. */
  info_corrected_at?: string | null;
}

// A retry uses any proven earlier dispatch, even if the original has not yet arrived.
function noticeTiming(row: NoticeDates, basis: Date) {
  return { contractMade: new Date(row.contract_made), asOf: basis, infoDutyMet: row.info_duty_met,
    // When the duty was found not met, an earlier send can't be its own correction. Only a recorded one, or this first notice, is.
    ...(row.info_corrected_at ? { correctedAt: new Date(row.info_corrected_at) } : row.info_duty_met === false && row.dispatched_at ? { correctedAt: null } : {}),
    dispatchedAt: row.dispatched_at ? new Date(row.dispatched_at) : basis,
    deliveredAt: row.cancel_info_at ? new Date(row.cancel_info_at) : basis };
}

/** Tells two emails apart without keeping any of either. Everything the provider is given counts, as it does for Resend. */
const fingerprint = (sender: EmailSender, d: Due, r: Rendered, headers?: Record<string, string>) =>
  createHash("sha256").update(JSON.stringify([sender.identity ?? null, d.key, d.email, r.subject, r.text, r.html, headers ?? null])).digest("hex");

interface Due { kind: NoticeKind; userId: string; email: string; key: string; lastSafeDay?: string;
  /** After the last safe day, a late one still helps until this day. */
  lastUsefulDay?: string;
  /** The moment the law gives, where it is not the end of a day. */
  deadline?: Date; render: (basis: Date) => Rendered | null; optIn?: OptInKind;
  /** What the ledger must know before this one is claimed. */
  note?: () => Promise<unknown>;
  /** What the ledger can forget once this one is recorded as sent. */
  settled?: () => Promise<unknown> }

const zero = (): Record<NoticeKind, number> =>
  ({ purchase_confirmation: 0, gift_confirmation: 0, acknowledgement: 0, renewal_early: 0, renewal_late: 0, renewal_monthly: 0, cooling_off: 0, payment_failed: 0, checkin: 0, radar: 0, recheck: 0 });

async function rpc<T>(db: SupabaseClient, name: string, args: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await db.rpc(name, args);
  // An empty list is still a list. No answer at all is a fault, or a required notice would be missed in silence.
  if (error || !Array.isArray(data)) throw new Error(`notices_${name}`);
  return data as T[];
}

async function rpcValue<T>(db: SupabaseClient, name: string, args: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(`notices_${name}`);
  return (data ?? null) as T | null;
}

const plan = (value: string): Plan => {
  if (!isPlan(value)) throw new Error("notices_plan");
  return value;
};

/** The exception key when a whole list could not be read. The notices route then answers with an error, so support is told. */
export const UNREADABLE = "list-unreadable";
function unreadable(report: RunReport, kind: NoticeKind, now: Date) {
  report.backlog[kind] += 1;
  report.exceptions.push({ kind, key: UNREADABLE, lastSafeDay: ukDate(now), reason: "failed" });
}

/** One record whose facts can't be read. It is reported (with its key) and the others still go. */
function readable<T extends { key: string }>(report: RunReport, now: Date, kind: NoticeKind, rows: T[], build: (row: T) => Due | null): Due[] {
  return rows.flatMap((row) => {
    try {
      const d = build(row);
      return d ? [d] : [];
    } catch {
      report.backlog[kind] += 1;
      report.exceptions.push({ kind, key: String(row.key), lastSafeDay: ukDate(now), reason: "badRecord" });
      return [];
    }
  });
}

/** A cancelled gift has no subscription, so its record is known by this key (kws_gift_refund.sql). */
const GIFT_ACK = "gift:";
/** Gifts of the kind this site takes payment for. With billing off, only real ones, so a test gift is never taken for one. */
export const giftMode = () => stripeConfig()?.mode ?? "live";

export async function runNotices(db: SupabaseClient, sender: EmailSender | null, options: RunOptions): Promise<RunReport> {
  const { origin, now, dryRun } = options;
  const env = options.env ?? process.env;
  const at = now.toISOString();
  const report: RunReport = { dryRun, due: zero(), sent: zero(), failed: zero(), backlog: zero(), exceptions: [],
    skipped: { capped: 0, batched: 0, claimed: 0, noUnsubscribeLink: 0, noRadarIssue: false, nearMidnight: 0, expired: 0 } };
  const due: Due[] = [];
  // Each list is read apart, so a fault in one never holds back the others. Support is told (UNREADABLE).
  const listOf = <T,>(kind: NoticeKind, name: string, args: Record<string, unknown>) => rpc<T>(db, name, args).catch(() => {
    unreadable(report, kind, now);
    return [] as T[];
  });

  // 0. Purchase confirmations (CCR reg 16; not a choice), first: they are due at once.
  if (!options.only || options.only === "confirmations") {
    const bought = await listOf<NoticeDates & { user_id: string; email: string; plan: string; amount_pence: number; paid_at: string; renews_at: string;
      key: string; refunded: boolean; membership: string; membership_until: string | null; upgrade_family_end: string | null;
      start_wording: string | null; start_requested_at: string | null }>("purchase_confirmation", "kwn_due_confirmations", { at });
    due.push(...readable(report, now, "purchase_confirmation", bought, (r) => ({ kind: "purchase_confirmation", userId: r.user_id, email: r.email, key: r.key,
      lastSafeDay: ukDate(new Date(r.paid_at)), render: (basis) => confirmationFor(origin, r, basis) })));
    const gifts = await listOf<{ user_id: string; email: string; key: string; amount_pence: number; paid_at: string; payment_until: string; ordered_at?: string }>(
      "gift_confirmation", "kwn_due_gift_confirmations", { at, mode: giftMode() });
    due.push(...readable(report, now, "gift_confirmation", gifts, (r) => ({ kind: "gift_confirmation", userId: r.user_id, email: r.email, key: r.key,
      lastSafeDay: ukDate(new Date(r.paid_at)), render: (basis) => giftPurchaseConfirmation({ origin, reference: r.key, pence: r.amount_pence,
        paidAt: new Date(r.paid_at), ...(r.ordered_at ? { orderedAt: new Date(r.ordered_at) } : {}), refundUntil: new Date(r.payment_until), asOf: basis }) })));
    if (options.only === "confirmations") return send(db, sender, due, report, options);
  }

  if (options.only === "renewals") {
    await renewalNotes(db, due, report, options);
    return send(db, sender, due, report, options);
  }

  // Cancellation acknowledgements (CCR reg 32(4), DMCC s261) go at once, even after access has ended.
  // A run for these alone answers with the error itself.
  type Ack = { user_id: string; email: string; key: string; action: "cancel" | "end-now" | "refund";
    ends_at: string; past_due: boolean; amount_pence: number | null;
    ended_on?: string | null; upgrade?: boolean; family_end?: string | null; family_kept?: boolean | null; later_payments?: boolean;
    notified_at?: string | null; channel?: string | null; gift_ordered_at?: string | null; gift_paid_at?: string | null };
  const ackArgs = { at, only_key: options.only?.acknowledgement ?? null, mode: giftMode() };
  const acks = options.only ? await rpc<Ack>(db, "kwn_due_acks", ackArgs) : await listOf<Ack>("acknowledgement", "kwn_due_acks", ackArgs);
  // Owed is written before the first goes, and only taken back once one that says how it settled has gone. A run that sends
  // nothing never takes it back, so at worst the member gets the settled record twice.
  const outcomeNote = (r: Ack): Pick<Due, "note" | "settled"> => {
    const open = (r.family_kept ?? null) === null && !!r.family_end && Date.parse(r.family_end) > Date.parse(r.ends_at);
    // False means there is no such record, so nothing would send the second one. The first then waits (roll-80 Q06 J01-3).
    const tell = async () => { if (await rpcValue(db, "kwn_note_outcome", { request_key: r.key, owed: open }) !== true) throw new Error("notices_kwn_note_outcome"); };
    return open ? { note: tell } : { settled: tell };
  };
  for (const r of acks) {
    const deadline = r.notified_at && Number.isFinite(Date.parse(r.notified_at)) ? ackDeadline(r.channel, new Date(r.notified_at)) : undefined;
    due.push({ kind: "acknowledgement", userId: r.user_id, email: r.email, key: r.key,
      ...(deadline ? { deadline, lastSafeDay: ukDate(deadline) } : {}),
      // Written before a Plus refund settled, it can only say "if" about Family. Then a second one follows (kwn_due_acks).
      ...(r.upgrade === true && !r.key.endsWith(":outcome") ? outcomeNote(r) : {}),
    render: () => r.key.startsWith(GIFT_ACK) ? giftCancelled({ reference: r.key.slice(GIFT_ACK.length), askedAt: new Date(r.ends_at), pence: r.amount_pence,
        orderedAt: r.gift_ordered_at ? new Date(r.gift_ordered_at) : null, paidAt: r.gift_paid_at ? new Date(r.gift_paid_at) : null })
      : acknowledgement({ action: r.action, endsAt: new Date(r.ends_at), pastDue: r.past_due, amountPence: r.amount_pence,
        ...(r.ended_on ? { endedOn: new Date(r.ended_on) } : {}), laterPayments: r.later_payments === true,
        upgrade: r.upgrade === true ? { familyEnd: r.family_end ? new Date(r.family_end) : null, kept: r.family_kept ?? null } : null }) });
  }
  if (options.only) return send(db, sender, due, report, options);

  // 1. Renewal reminders (statutory for contracts from 1 Jan 2027, our promise before; not a choice).
  const renewals = await listOf<{ user_id: string; email: string; plan: string; renews_at: string; kind: NoticeKind; key: string; contract_made: string;
    price_pence: number | null; previous_renewed_at: string | null; previous_pence: number | null; anchor_at: string | null }>("renewal_late",
    "kwn_due_renewals", { at });
  due.push(...readable(report, now, "renewal_late", renewals, (r) => {
    const p = plan(r.plan);
    const stage = r.kind === "renewal_early" ? "early" : r.kind === "renewal_late" ? "late" : "monthly";
    const renewsAt = new Date(r.renews_at);
    // The price agreed at checkout. An upgrade changes it, and Stripe's price for Plus is checked against ours at every event.
    const pence = r.price_pence ?? expectedPence(p);
    return { kind: r.kind, userId: r.user_id, email: r.email, key: r.key,
      lastSafeDay: reminderDays(stage === "early" ? "early" : "final", renewsAt).last,
      // A final reminder that is late still leaves time to cancel. It is reported, and noted as missed (kwn_note_missed).
      ...(stage === "early" ? {} : { lastUsefulDay: lastCancellationDay(renewsAt) }),
      render: () => renewalReminder({ origin, plan: p, renewsAt, pence, stage, contractMade: new Date(r.contract_made),
        // A renewal nobody paid for still cost its price.
        previousRenewal: r.previous_renewed_at ? { pence: r.previous_pence ?? pence } : null,
        // Monthly checkout verifies the cycle anchor against subscription creation. Capture may be later.
        anchor: p === "family-month" ? new Date(r.contract_made) : r.anchor_at ? new Date(r.anchor_at) : null }) };
  }));
  await renewalNotes(db, due, report, options).catch(() => unreadable(report, "cooling_off", now));
  await paymentNotes(db, due, report, options).catch(() => unreadable(report, "payment_failed", now));
  // 3. Opt-in: quarterly check-in reminder.
  const quarter = ukQuarter(now);
  const checkins = await listOf<{ user_id: string; email: string; key: string }>("checkin", "kwn_due_optin",
    { at, what: "checkin", period_start: quarter.start.toISOString(), period_key: quarter.key });
  for (const r of checkins) {
    due.push({ kind: "checkin", optIn: "checkin", userId: r.user_id, email: r.email, key: r.key, render: () => {
      const q = unsubscribeQuery(r.user_id, "checkin", env);
      return q ? checkInReminder({ origin, unsubscribe: `${origin}/emails/unsubscribe?${q}` }) : null;
    } });
  }
  // 4. Opt-in: weekly radar, only when this week's issue exists.
  const week = ukWeek(now);
  const issue = radarIssueFor(week.key, options.radarIssues);
  if (!issue) report.skipped.noRadarIssue = true;
  else {
    const readers = await listOf<{ user_id: string; email: string; key: string }>("radar", "kwn_due_optin",
      { at, what: "radar", period_start: week.start.toISOString(), period_key: week.key });
    for (const r of readers) {
      due.push({ kind: "radar", optIn: "radar", userId: r.user_id, email: r.email, key: r.key, render: () => {
        const q = unsubscribeQuery(r.user_id, "radar", env);
        return q ? radarEmail({ origin, unsubscribe: `${origin}/emails/unsubscribe?${q}`, issue }) : null;
      } });
    }
  }

  // 5. Opt-in, dark: the yearly re-check reminder (KW-RECHECK, lib/recheck). Not even asked for while the flag is off.
  if (yearlyRecheckOn(env)) {
    const yearly = await listOf<{ user_id: string; email: string; key: string }>("recheck", "kwn_due_recheck", { at, window_days: RECHECK_WINDOW_DAYS });
    for (const r of yearly) {
      due.push({ kind: "recheck", optIn: "recheck", userId: r.user_id, email: r.email, key: r.key, render: () => {
        const q = unsubscribeQuery(r.user_id, "recheck", env);
        return q ? yearlyRecheckReminder({ origin, unsubscribe: `${origin}/emails/unsubscribe?${q}` }) : null;
      } });
    }
  }

  // While a list of required emails can't be read, nobody knows how many places it needs. The optional ones wait.
  const held = report.exceptions.some((e) => e.key === UNREADABLE && !OPTIONAL.has(e.kind));
  const ready = held ? due.filter((d) => !OPTIONAL.has(d.kind)) : due;
  for (const d of due) if (held && OPTIONAL.has(d.kind)) report.backlog[d.kind] += 1;
  // Two calls follow, and support's email takes up to five more.
  const done = await send(db, sender, ready, report, { ...options, keep: (options.keep ?? 0) + 2 });
  // Check the ledger after sending, including bounces and expired windows that are no longer due.
  try { done.renewalSupport = await rpc(db, "kwn_renewal_support", { at, lease_minutes: LEASE_MINUTES }); } catch { unreadable(report, "renewal_late", now); }
  // This also clears receipts after 30 days. A fault here must not undo a run that has sent its emails, so it is told
  // apart, and the route answers with an error: the timer tries again and tells support (Astra Q11 J01-8).
  if (!dryRun) {
    try {
      const { data, error } = await db.rpc("kwn_late_receipts", { at });
      if (error || !Array.isArray(data)) throw new Error("notices_kwn_late_receipts");
      done.lateReceipts = data;
    } catch { done.receiptsNotCleared = true; console.error("notice_late_receipts_unreadable"); }
  }
  return done;
}

/** No law requires these (kwn_required has the same split). Only the opt-in ones carry an unsubscribe link. */
const OPTIONAL = new Set<NoticeKind>(["checkin", "radar", "recheck", "payment_failed"]);

/**
 * A declined renewal's own email about paying, never part of the notice of the 14 days (DMCC s266(3)(b)). No law asks for
 * it, so it waits for its wording to be approved.
 */
async function paymentNotes(db: SupabaseClient, due: Due[], report: RunReport, options: RunOptions): Promise<void> {
  if (!PAYMENT_FAILED_CLAIMS.every(claimSignedOff)) return;
  const failed = await rpc<{ user_id: string; email: string; plan: string; renewed_at: string; key: string }>(db, "kwn_due_payment_failed",
    { at: options.now.toISOString() });
  due.push(...readable(report, options.now, "payment_failed", failed, (r) => {
    const p = plan(r.plan); const renewedAt = new Date(r.renewed_at);
    return { kind: "payment_failed", userId: r.user_id, email: r.email, key: r.key,
      render: () => paymentFailed({ origin: options.origin, plan: p, renewedAt, pence: expectedPence(p) }) };
  }));
}

/**
 * Renewal cooling-off notices, from the renewal date (statutory for yearly contracts from 1 Jan 2027). The timer also
 * runs these alone outside the day's hours, so an evening renewal still gets its note on the day it renews, or just after.
 */
async function renewalNotes(db: SupabaseClient, due: Due[], report: RunReport, options: RunOptions): Promise<void> {
  const { origin, now } = options;
  const at = now.toISOString();
  const renewed = await rpc<NoticeDates & { user_id: string; email: string; plan: string; renewed_at: string; period_end: string; amount_pence: number | null;
    paid_at: string | null; key: string }>(db, "kwn_due_cooling_off",
    { at, within_days: COOLING_OFF_WITHIN_DAYS });
  due.push(...readable(report, now, "cooling_off", renewed, (r) => {
    const p = plan(r.plan);
    // Past every deadline (a correction more than 12 months late): nothing left to cancel, so no notice.
    const renewedAt = new Date(r.renewed_at);
    const paidAt = r.paid_at ? new Date(r.paid_at) : null;
    const timing = noticeTiming(r, now);
    const ends = cancelDeadlines({ ...timing, plan: p, renewedAt, paidAt: paidAt ?? renewedAt,
      cancelInfoAt: timing.deliveredAt, renewal: true });
    const lastSafeDay = ukDate(renewedAt);
    if (ends.promised.getTime() <= now.getTime()) {
      report.skipped.expired += 1;
      report.exceptions.push({ kind: "cooling_off", key: r.key, lastSafeDay, reason: "expired" });
      return null;
    }
    return { kind: "cooling_off", lastSafeDay, userId: r.user_id, email: r.email, key: r.key,
      render: (basis) => coolingOffNotice({ origin, plan: p, renewedAt, paidAt, pence: r.amount_pence ?? expectedPence(p),
        periodEnd: new Date(r.period_end), ...noticeTiming(r, basis) }) };
  }));
}

const membershipState = (v: string | null | undefined) =>
  v === "ended" || v === "ending" || v === "collecting" || v === "family_restored" ? v : "renews" as const;

/** The confirmation for a first payment or a Family Plus upgrade. */
export function confirmationFor(origin: string, r: NoticeDates & { plan: string; amount_pence: number; paid_at: string; renews_at: string;
  upgrade_family_end?: string | null;
  refunded?: boolean; membership?: string | null; membership_until?: string | null; start_wording: string | null; start_requested_at: string | null },
  basis = new Date()): Rendered {
  const p = plan(r.plan);
  return purchaseConfirmation({ origin, plan: p, paidAt: new Date(r.paid_at), pence: r.amount_pence, renewsAt: new Date(r.renews_at),
    renewalPence: expectedPence(p), refunded: r.refunded === true,
    upgradeFamilyEnd: r.upgrade_family_end ? new Date(r.upgrade_family_end) : undefined,
    membership: { state: membershipState(r.membership), until: r.membership_until ? new Date(r.membership_until) : null },
    ...noticeTiming(r, basis),
    startRequest: r.start_wording && r.start_requested_at ? { wording: r.start_wording, at: new Date(r.start_requested_at) } : null });
}

/** Notices that quote deadlines based on the day of dispatch. */
const DATED_NOTICES = new Set<NoticeKind>(["purchase_confirmation", "cooling_off"]);
/** True in the last 10 minutes of a UK day, longer than a claim, a render and a send take. */
export const nearUkMidnight = (now: Date) => ukDate(now) !== ukDate(new Date(now.getTime() + 10 * 60_000));

// Confirmations are due immediately. For equal UK deadlines, send renewal-day notices and
// final reminders before early ones. Stable ties keep the database's oldest-first order.
const priority: Record<NoticeKind, number> = {
  purchase_confirmation: 0, gift_confirmation: 0, acknowledgement: 0, cooling_off: 1, renewal_late: 2, renewal_monthly: 2, renewal_early: 3, payment_failed: 4, checkin: 5, radar: 6, recheck: 7,
};
/** A deadline this close goes before everything else. */
const CLOSE_MS = 6 * 3_600_000;
function byDeadline(now: Date, a: Due, b: Due) {
  const close = (d: Due) => d.deadline && d.deadline.getTime() - now.getTime() <= CLOSE_MS ? 0 : 1;
  if (close(a) !== close(b)) return close(a) - close(b);
  const tie = priority[a.kind] - priority[b.kind];
  if (!a.lastSafeDay || !b.lastSafeDay || !priority[a.kind] || !priority[b.kind]) return tie;
  return a.lastSafeDay.localeCompare(b.lastSafeDay) || tie;
}

async function remainingBudget(db: SupabaseClient, sender: EmailSender | null, options: RunOptions): Promise<number> {
  let cap = options.cap ?? DEFAULT_DAILY_CAP;
  // The payment webhook and confirmation retries share the UTC quota with the daily job. This is the first look, so a full
  // day costs no claims. kwn_claim counts again as it takes each place.
  if (sender?.name === "resend") {
    const { count, error } = await db.from("notice_places").select("request", { count: "exact", head: true })
      .eq("day", options.now.toISOString().slice(0, 10)).not("request", "like", "support:%"); // support's own few, as in kwn_claim
    if (error || count == null) throw new Error("notices_daily_usage");
    cap = Math.max(0, cap - count);
  }
  return cap;
}

async function send(db: SupabaseClient, sender: EmailSender | null, due: Due[], report: RunReport, options: RunOptions): Promise<RunReport> {
  if (!due.length) return report;
  const { origin, dryRun, now } = options;
  const env = options.env ?? process.env;
  const today = ukDate(now);
  function reportLate(d: Due) {
    if (d.lastSafeDay && (d.deadline ? d.deadline <= now : d.lastSafeDay < today))
      report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay, reason: dryRun ? "overdue" : "sentLate" });
  }
  function pending(d: Due, reason: ExceptionReason) {
    report.backlog[d.kind] += 1;
    if (d.lastSafeDay && (d.deadline ? d.deadline.getTime() - now.getTime() <= CLOSE_MS : d.lastSafeDay <= today))
      report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay, reason });
  }
  // The query can still return a reminder on renewal day before the charge.
  // An early reminder also expires as soon as the final window opens.
  function skipExpiredReminder(d: Due) {
    if (!d.kind.startsWith("renewal_") || !d.lastSafeDay) return false;
    const last = d.lastUsefulDay ?? d.lastSafeDay;
    if (last >= today && (dryRun || last >= ukDate(new Date()))) return false;
    report.skipped.expired += 1;
    report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay, reason: "expired" });
    return true;
  }

  // The ledger did not answer for this one. The route then answers with an error, so support is told.
  function ledger(d: Due) {
    report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay ?? today, reason: "ledger" });
  }

  const cap = options.cap ?? DEFAULT_DAILY_CAP;
  let budget = await remainingBudget(db, sender, options);
  let retries: Set<string> | null = null;
  let stopped = false; let down: string | undefined;
  let lost = 0;
  let calls = 0;
  let nextSend = 0;
  // The most calls one email can take: claim, new words, send, and its result, told twice and delivered (outbox only).
  const EACH = 5; const keep = options.keep ?? 0;
  const full = (d: Due) => options.budget !== undefined && !options.budget.room(EACH + (d.note || d.settled ? 1 : 0) + keep);
  // Sends that already hold one of today's places may still be tried again once the day is full: an outage at the provider
  // must not stop everything until midnight. kwn_claim keeps the limit.
  const onlyRetries = async (): Promise<Set<string>> => {
    try {
      return new Set((await rpc<{ kind: string; key: string }>(db, "kwn_retry_keys", { at: new Date().toISOString(), lease_minutes: LEASE_MINUTES,
        window_hours: IDEMPOTENCY_WINDOW_HOURS })).map((r) => `${r.kind} ${r.key}`));
    } catch { return new Set(); }
  };
  // Ones tried a moment ago can't be taken yet. Knowing that first keeps a queue of them from using up the run.
  const notYet = new Set<string>();
  if (sender && !dryRun) try {
    for (const r of await rpc<{ kind: string; key: string }>(db, "kwn_not_ready", { kinds: due.map((d) => d.kind), keys: due.map((d) => d.key),
      at: new Date().toISOString(), lease_minutes: LEASE_MINUTES, window_hours: IDEMPOTENCY_WINDOW_HOURS })) notYet.add(`${r.kind} ${r.key}`);
  } catch { /* Each claim still answers for itself. */ }
  for (const d of due.sort((a, b) => byDeadline(now, a, b))) {
    if (skipExpiredReminder(d)) continue;
    report.due[d.kind] += 1;
    const optional = OPTIONAL.has(d.kind);
    if (notYet.has(`${d.kind} ${d.key}`)) { report.skipped.claimed += 1; pending(d, "claimed"); continue; }
    if (stopped) { pending(d, "providerStopped"); continue; }
    if (budget <= 0 && !retries && sender?.name === "resend" && !dryRun) retries = await onlyRetries();
    if (retries ? !retries.has(`${d.kind} ${d.key}`) : budget <= 0 || (optional && cap - budget >= optionalCap(cap))) { report.skipped.capped += 1; pending(d, "capped"); continue; }
    if (!dryRun && ((options.batch !== undefined && calls >= options.batch) || full(d))) { report.skipped.batched += 1; pending(d, "batched"); continue; }
    if (dryRun) { budget -= 1; reportLate(d); continue; }
    if (!sender) { pending(d, "senderOff"); continue; }
    // Written before the claim, so a record that can't be written never takes a place.
    const headers = d.optIn ? optInHeaders(origin, d.userId, d.optIn, env) : undefined;
    const claimedAt = new Date();
    let rendered: Rendered | null;
    try { rendered = d.render(claimedAt); } catch {
      report.failed[d.kind] += 1;
      report.backlog[d.kind] += 1;
      report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay ?? today, reason: "badRecord" });
      continue;
    }
    if (!rendered) {
      report.skipped.noUnsubscribeLink += 1;
      report.backlog[d.kind] += 1;
      continue;
    }
    // Resend would certainly refuse this one (a broken address), so it never takes a place either.
    try { checkMessage({ to: d.email, subject: rendered.subject, headers }); } catch {
      report.failed[d.kind] += 1;
      report.backlog[d.kind] += 1;
      report.exceptions.push({ kind: d.kind, key: d.key, lastSafeDay: d.lastSafeDay ?? today, reason: "badRecord" });
      continue;
    }
    // Leave room under Resend's default 10 requests/second team limit. Wait before taking a lease.
    const wait = nextSend - Date.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    // Keep the rendered correction date on the day of dispatch: don't start one
    // that could straddle UK midnight (it waits for the next run, a few minutes later).
    if (DATED_NOTICES.has(d.kind) && nearUkMidnight(new Date())) { report.skipped.nearMidnight += 1; pending(d, "nearMidnight"); continue; }
    let claimed: { id: string | null; claim: string; basis_at: string; capped?: boolean; words?: string | null; placed?: boolean };
    try {
      await d.note?.();
      [claimed] = await rpc(db, "kwn_claim",
        { adult: d.userId, what: d.kind, send_key: d.key, at: claimedAt.toISOString(), lease_minutes: LEASE_MINUTES,
          window_hours: IDEMPOTENCY_WINDOW_HOURS, day_cap: sender.name === "resend" ? (optional ? optionalCap(cap) : cap) : null,
          new_words: fingerprint(sender, d, rendered, headers) });
      lost = 0;
    } catch {
      // One record the ledger refuses never stops the rest. A ledger that refuses several in a row is down.
      report.failed[d.kind] += 1;
      ledger(d);
      report.backlog[d.kind] += 1;
      if (++lost >= 3) stopped = true;
      continue;
    }
    // Other runs, or sends whose outcome is unknown, hold the day's last places.
    if (claimed?.capped) {
      report.skipped.capped += 1;
      pending(d, "capped");
      retries ??= await onlyRetries();
      continue;
    }
    const claim = claimed?.id;
    if (!claim) { report.skipped.claimed += 1; pending(d, "claimed"); continue; }
    // A retry that kept its place costs nothing more today.
    const placed = claimed.placed !== false;
    if (placed) budget -= 1;
    calls += 1;
    // True: this claim's outcome is recorded. False: another run has taken the send over, and its outcome stands. Anything
    // else confirms nothing (Astra Q11 J01-1).
    const record = async (outcome: "sent" | "failed" | "unknown", provider: string | null) => {
      const recorded = await rpcValue<unknown>(db, "kwn_finish", { send: claim, claimed: claimed.claim, outcome, provider, at: new Date().toISOString() });
      if (typeof recorded !== "boolean") throw new Error("notices_kwn_finish");
      return recorded;
    };
    // Nothing went, or nobody knows. If this can't be recorded either, the claim lapses and the retry carries the same key.
    const finish = async (outcome: "failed" | "unknown") => {
      try { return await record(outcome, null); } catch { ledger(d); return true; }
    };
    // Pacing or the claim itself may have crossed UK midnight. No provider call was made.
    if (skipExpiredReminder(d)) {
      if (await finish("failed") && placed) budget += 1;
      continue;
    }
    // The ledger's basis stays the same while an earlier try may have gone (an unknown outcome inside the
    // provider's window), so the retry sends the same words under the same key and the provider dedupes it.
    // A new basis (nothing went, or the window has passed) gets a new key.
    let basis = new Date(claimed.basis_at ?? claimedAt);
    let reworded = false;
    if (basis.getTime() !== claimedAt.getTime()) {
      let before: Rendered | null = null;
      try { before = d.render(basis); } catch { /* It can only be written with today's facts. */ }
      if (before && fingerprint(sender, d, before, headers) === claimed.words) rendered = before;
      else {
        // The facts have changed (a payment arrived, a refund settled), or nobody knows what the first try said. One key can't
        // carry two emails. A required notice
        // goes again now with what is true now, under a new key: the earlier one may never have arrived. It is still the same
        // UK day for a notice that counts one, so no date moves. An optional email is not worth a second copy.
        let moved: string | null = null;
        if (!optional) try {
          moved = await rpcValue<string>(db, "kwn_reword", { send: claim, claimed: claimed.claim, at: claimedAt.toISOString(),
            day_cap: sender.name === "resend" ? cap : null, new_words: fingerprint(sender, d, rendered, headers) });
        } catch { ledger(d); }
        if (moved !== "moved") {
          await finish("unknown");
          if (moved === "capped") { report.skipped.capped += 1; pending(d, "capped"); }
          else { report.failed[d.kind] += 1; pending(d, "failed"); }
          continue;
        }
        // The first try keeps its place, because it may have gone. The new one takes its own.
        budget -= 1;
        reworded = true;
        basis = claimedAt;
      }
    }
    let result: SendResult;
    try {
      if (sender.name === "resend") nextSend = Date.now() + 125;
      options.budget?.spend();
      result = await sender.send({ to: d.email, subject: rendered.subject, text: rendered.text, html: rendered.html,
        headers, tags: { send: claim, basis: String(basis.getTime()) }, idempotencyKey: `${claim}:${basis.getTime()}` });
    } catch (error) {
      const refused = definitelyNotSent(error);
      const ours = await finish(refused ? "failed" : "unknown");
      // Refused, and no earlier try of the same request can have gone: its place is free again, here as in the ledger.
      if (refused && ours && (placed || reworded)) budget += 1;
      if (ours) { report.failed[d.kind] += 1; pending(d, "failed"); }
      else { report.skipped.claimed += 1; pending(d, "claimed"); }
      // A provider-wide problem (key refused, rate limit) would fail every send: stop and retry next run.
      if (!(error instanceof SendFailed) || error.reason === "status_401" || error.reason === "status_403" || error.reason === "status_429") {
        stopped = true;
        if (error instanceof SendFailed) report.providerRefused = error.reason;
        else down ??= "unexpected";
      } else if (error.reason === "network" || /^status_5/.test(error.reason)) down ??= error.reason;
      continue;
    }
    // The provider has accepted it, so from here a fault is about our record and never sends it again or drops the
    // receipt. One more try, which counts towards the batch. If that fails too, the claim stays as it is: after its lease
    // the next run asks again, under the same key where the words haven't changed (Astra Q11 J01-6).
    let ours: boolean;
    try {
      const { id } = result;
      ours = await record("sent", id).catch(() => { calls += 1; return record("sent", id); });
    } catch {
      report.failed[d.kind] += 1;
      ledger(d);
      report.backlog[d.kind] += 1;
      console.error("notice_receipt_not_recorded");
      stopped = true;
      continue;
    }
    // Too late: another run has taken this send over, and its outcome stands. That isn't a failed email. The database has
    // kept the receipt (kwn_late_receipts.sql).
    if (!ours) { report.skipped.claimed += 1; pending(d, "claimed"); continue; }
    try { await d.settled?.(); } catch { /* One more copy than needed, and nothing missed. */ }
    // Delivery normally arrives later as the provider's event (POST /api/notices/events).
    if (result.delivered) {
      const at = new Date().toISOString();
      try {
        await rpcValue(db, "kwn_delivery_event", { provider: result.id, event: "sent", at });
        await rpcValue(db, "kwn_delivery_event", { provider: result.id, event: "delivered", at });
      } catch { ledger(d); }
    }
    report.sent[d.kind] += 1;
    reportLate(d);
  }
  // The provider answered nobody: an outage, so the run fails and the timer tries again (Astra roll-96 Q04 J01-2).
  if (down && !Object.values(report.sent).some(Boolean)) report.providerRefused ??= down;
  return report;
}

/**
 * True only when the provider answered and refused, so the email certainly did not go: a 4xx (including
 * 429), or a check we made before calling it. A 409 is not a refusal: the key is in use, so an earlier try may be going or
 * may have gone. No answer, a timeout, a redirect, a 5xx or an unreadable
 * reply may hide a send that did happen, so those are "unknown".
 */
export function definitelyNotSent(error: unknown): boolean {
  if (!(error instanceof SendFailed)) return false;
  const status = /^status_(\d{3})$/.exec(error.reason);
  if (status) return Number(status[1]) >= 400 && Number(status[1]) < 500 && status[1] !== "409";
  return ["recipient", "subject", "header"].includes(error.reason);
}

/** RFC 8058 one-click unsubscribe headers for the opt-in emails. */
export function optInHeaders(origin: string, userId: string, kind: OptInKind, env: Record<string, string | undefined> = process.env): Record<string, string> | undefined {
  const q = unsubscribeQuery(userId, kind, env);
  if (!q) return undefined;
  return { "List-Unsubscribe": `<${origin}/api/notices/unsubscribe?${q}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}
