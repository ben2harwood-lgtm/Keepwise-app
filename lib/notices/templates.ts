/**
 * Team 12: the words of every email KeepWise sends (except the sign-in email, which the sign-in
 * provider sends from its own template: docs/notices/sign-in-email.html).
 *
 * Rules: calm, plain UK English; the purpose is clear from the subject; statutory facts (date, price,
 * how to cancel) come first and stand out; no household content, ever (the household plan stays on
 * the family's own device); no tracking pixels or tracked links.
 */
import { expectedPence, gbpPence, plans, type Plan } from "../pricing";
import { giftContract, legal, libraryRequirements, MEMBERSHIP_INCLUDES, paymentMethod, sellerDisclosure, supplyLimits, syncLive } from "../legal";
import { followingRenewal, cancelDeadlines, lastCancellationDay, underDmcc, startOfUkDay, DMCC_SUBSCRIPTIONS_START } from "../billing/subscription";
import { GIFT_CANCEL_LAW, GIFT_CANCEL_SENT, GIFT_TERMS, giftContractRecord, giftRecordDates, giftRefunds } from "../billing/gift";
import { ukDate } from "../billing/uk-days.mjs";
import { CANCEL_NOTICE, MINIMUM_COMMITMENT, PRICE_CHANGES, START_NOW_VERSIONS } from "../checkout";
import { monthlyReminders, yearlyReminderTiming } from "./schedule";
import { MONTHLY_BILLING, offer } from "../offer";
import { RECHECK_EMAIL } from "../recheck/copy";
import { appOrigin } from "../auth/policy";
import { claimSignedOff } from "../trust/claims";
import { giftWordingReady } from "./wording";

export { followingRenewal };
export type { Plan } from "../pricing";
export interface Rendered { subject: string; text: string; html: string }

/** A day in words on the UK calendar, e.g. "18 January 2028". */
export const ukDay = (value: Date) =>
  value.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One block of an email: a paragraph, or a link the reader can press. */
type Block = { p: string; strong?: boolean } | { link: string; label: string };

function footer(reason: string, unsubscribe?: string): Block[] {
  const blocks: Block[] = [{ p: reason }];
  if (unsubscribe) blocks.push({ link: unsubscribe, label: "Stop these emails" });
  blocks.push({ p: `KeepWise is run by ${sellerDisclosure}` });
  return blocks;
}

function render(subject: string, heading: string, body: Block[], foot: Block[]): Rendered {
  const textOf = (blocks: Block[]) => blocks.map((b) => ("p" in b ? b.p : `${b.label}: ${b.link}`)).join("\n\n");
  const text = `${heading}\n\n${textOf(body)}\n\n--\n${textOf(foot)}\n`;
  const htmlOf = (blocks: Block[], small: boolean) => blocks.map((b) => "p" in b
    ? `<p style="margin:0 0 16px;${small ? "font-size:14px;color:#4a5a52;" : ""}">${b.strong ? `<strong>${escapeHtml(b.p)}</strong>` : escapeHtml(b.p)}</p>`
    : `<p style="margin:0 0 16px;"><a href="${escapeHtml(b.link)}" style="color:#1f5c45;font-weight:600;">${escapeHtml(b.label)}</a></p>`).join("");
  const html = `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>`
    + `<body style="margin:0;padding:24px;background:#f4f7f5;font:17px/1.55 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#16241d;">`
    + `<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;">`
    + `<p style="margin:0 0 20px;font-weight:700;color:#1f5c45;">KeepWise</p>`
    + `<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px;">${escapeHtml(heading)}</h1>${htmlOf(body, false)}`
    + `<hr style="border:0;border-top:1px solid #d9e2dd;margin:24px 0;">${htmlOf(foot, true)}</div></body></html>`;
  return { subject, text, html };
}

/**
 * The DMCC Act 2024 subscription rules (reminders, the renewal cooling-off right and its notice) cover
 * contracts made on or after 1 January 2027 (00:00 UK, which is 00:00 UTC in January). For a membership
 * bought before then, the same emails are our own promise, and the words must not claim a legal duty.
 */
export const DMCC_SUBSCRIPTIONS_FROM = startOfUkDay(DMCC_SUBSCRIPTIONS_START);
export { underDmcc };

const reminderReason = (contractMade: Date) => underDmcc(contractMade)
  ? "We send this email because your membership renews automatically. The law requires it, so it can't be turned off while your membership renews."
  : "We send this email because your membership renews automatically. We always send it before a renewal, so it can't be turned off while your membership renews.";

export interface RenewalFacts {
  origin: string; plan: Plan; renewsAt: Date; pence: number; stage: "early" | "late" | "monthly"; contractMade: Date;
  /** What the renewal before this one cost, paid or not, so the reminder can state any change (DMCC Act 2024 Sch 23 paras
   * 32-33). Null when there has been none: a first purchase and an upgrade are not renewals. */
  previousRenewal?: { pence: number } | null;
  /** The billing anchor (the original subscription start for monthly plans), so the following renewal keeps its day after a short month. */
  anchor?: Date | null;
}

/** What this renewal costs beside the one before it. */
function comparedWith(previous: number, next: number): string {
  const was = `Your previous renewal was ${gbpPence(previous)}.`;
  if (next === previous) return `${was} This renewal costs the same.`;
  return `${was} This renewal costs ${gbpPence(Math.abs(next - previous))} ${next > previous ? "more" : "less"}.`;
}

/**
 * A renewal reminder (DMCC Act 2024 s259 and Sch 23 paras 30-39). Everything the law asks for is in one marked paragraph:
 * the date and price, the change since the last renewal, the least still owed, how and by when to cancel, and what follows.
 */
export function renewalReminder(f: RenewalFacts): Rendered {
  const day = ukDay(f.renewsAt); const price = gbpPence(f.pence);
  const monthly = plans[f.plan].interval === "month";
  const every = monthly ? "month" : "year";
  const subject = f.stage === "late" ? `Reminder: your KeepWise membership renews on ${day}` : `Your KeepWise membership renews on ${day}`;
  const last = ukDay(startOfUkDay(lastCancellationDay(f.renewsAt)));
  // Without the original billing day, a 31st would be told the wrong date after a short February.
  if (monthly && !f.anchor) throw new Error("notices_anchor");
  return render(subject, `Your membership renews on ${day}`, [
    { p: [`Your ${plans[f.plan].name} membership renews on ${day} for ${price}.`,
      ...(f.previousRenewal ? [comparedWith(f.previousRenewal.pence, f.pence)] : []),
      `Your next payment of ${price} becomes due on ${day}. We will charge your saved card on or after that date.`,
      `To avoid this payment, choose “Cancel renewal” on your account page by the end of ${last} (UK time). If you don’t cancel, ${price} is the least you will have to pay.`,
      `Your membership renews every ${every} at ${price} until you cancel. Your following renewal is on ${ukDay(followingRenewal(f.renewsAt, monthly, f.anchor ?? f.renewsAt))}.`].join(" "), strong: true },
    { link: `${f.origin}/account`, label: "Cancel or manage your membership" },
    { p: `Cancelling takes one step. Your membership then ends on ${day} and doesn’t renew. If you want it to carry on, you don't need to do anything.` },
    { p: "If it renews and you change your mind, you can cancel within 14 days of the renewal and have that payment back in full." },
  ], footer(reminderReason(f.contractMade)));
}

interface NoticeTiming {
  /** For a new send, quote the dates if sent and received today. Never persist this estimate. */
  deliveredAt: Date;
  dispatchedAt?: Date;
  infoDutyMet?: boolean | null;
  /** Null when the duty was not met and no correction is on record. */
  correctedAt?: Date | null;
  asOf?: Date;
}

export interface CoolingOffFacts extends NoticeTiming {
  origin: string; plan: Plan;
  /** The renewal date: the member is liable for the new period from then, paid or not yet. */
  renewedAt: Date;
  /** The renewal amount: the payment taken, or the price due. */
  pence: number;
  /** When the renewal payment was taken, or null while it is still being collected. */
  paidAt: Date | null;
  periodEnd: Date; contractMade: Date;
}

/** Mail and downloadable copies use the same rule as the account. */
function noticeDeadlines(f: ConfirmationFacts | CoolingOffFacts) {
  const renewal = "renewedAt" in f;
  const start = renewal ? f.renewedAt : f.paidAt;
  const asOf = f.asOf ?? f.deliveredAt;
  const ends = cancelDeadlines({ plan: f.plan, contractMade: f.contractMade, renewal, renewedAt: renewal ? start : undefined,
    upgrade: "upgradeFamilyEnd" in f && !!f.upgradeFamilyEnd,
    paidAt: f.paidAt ?? start, dispatchedAt: f.dispatchedAt ?? asOf, cancelInfoAt: f.deliveredAt, infoDutyMet: f.infoDutyMet, correctedAt: f.correctedAt });
  const cutoff = ukDay(startOfUkDay(ends.correctionLastDay));
  return {
    fixed: ukDate(f.deliveredAt) > ends.correctionLastDay,
    extended: ends.extended,
    lawDay: ends.statutory && ukDay(new Date(ends.statutory.getTime() - 1)),
    normalDay: ends.normal && ukDay(new Date(ends.normal.getTime() - 1)),
    promiseDay: ukDay(new Date(ends.promised.getTime() - 1)),
    lawExpired: ends.statutory && ends.statutory <= asOf,
    expired: ends.promised <= asOf,
    laterArrival: ukDate(asOf) >= ends.correctionLastDay || f.deliveredAt < asOf ? ""
      : ` If this email reaches you after ${ukDay(asOf)} but no later than ${cutoff}, our promise gives you 14 days after it arrives. Your account shows the last day.`,
  };
}

/**
 * When the legal period began and when it ends. Only a person's finding (infoDutyMet) lets it say the law has extended the
 * period. Lateness alone doesn't: not giving the information the law requires does. While nobody has checked, the notice gives the
 * normal day, says what would make the period longer, and gives the latest day the law could, which we go by either way (DMCC Act
 * 2024 s266, roll-120 Q01 J01-2).
 */
function legalPeriod(began: string, f: NoticeTiming, d: ReturnType<typeof noticeDeadlines>): string {
  const end = `at the end of ${d.lawDay} (UK time).`;
  if (!d.extended) return `${began} and ${d.lawExpired ? "ended" : "ends"} ${end}`;
  if (f.infoDutyMet === false) return `${began}. Your legal cancellation period has been extended. It ${d.lawExpired ? "ended" : "now ends"} ${end}`;
  return d.lawExpired ? `${began}. It normally ended at the end of ${d.normalDay} (UK time). If we didn’t give you the cancellation information the law requires in time, your legal cancellation period was longer than this. Either way, you could cancel and get all your money back until the end of ${d.lawDay} (UK time).`
    : `${began}. It normally ends at the end of ${d.normalDay} (UK time). If we didn’t give you the cancellation information the law requires in time, your legal cancellation period is longer than this. Either way, you can cancel and get all your money back until the end of ${d.lawDay} (UK time).`;
}

/** What to do when the page doesn't offer the right button, for a renewal known by its date. */
const missingButton = (renewed: string) =>
  `If the correct button for this renewal is missing or you cannot use it, email ${legal.supportEmail} now and say clearly that you want to cancel the renewal dated ${renewed}. Send your message before the deadline.`;

/** Liability starts a qualifying renewal period even while the card payment is outstanding. */
export function coolingOffNotice(f: CoolingOffFacts): Rendered {
  const renewed = ukDay(f.renewedAt); const price = gbpPence(f.pence);
  const deadlines = noticeDeadlines(f);
  const { fixed, extended, expired, lawExpired, lawDay, promiseDay, laterArrival } = deadlines;
  const statutory = lawDay !== null;
  const pending = "Our refund promise runs for 14 days after we take payment, or longer if the last day falls on a weekend or UK bank holiday. Your account will show the exact date.";
  const body: Block[] = [
    { p: f.paidAt
      ? `Your ${plans[f.plan].name} membership renewed on ${renewed} and ${price} was paid on ${ukDay(f.paidAt)}. It continues until ${ukDay(f.periodEnd)}.`
      : `Your ${plans[f.plan].name} membership renewed on ${renewed}, for ${price}. We haven’t yet confirmed receipt of that payment. Once we have, your membership continues until ${ukDay(f.periodEnd)} unless you cancel.` },
  ];
  // In the past tense once the time it is about has gone (roll-107 CLM-400-221).
  const wholePayment = expired ? "If you cancelled in time, we refund the whole payment without deducting anything for the days you have used."
    : "If you cancel in time, we refund the whole payment without deducting anything for the days you have used.";
  if (statutory) {
    const promise = f.paidAt ? ` Our own promise ${expired ? "gave" : "gives"} you until the end of ${promiseDay}.` : ` ${pending}`;
    body.push({ p: `${legalPeriod(`Your legal cooling-off period began on ${renewed}`, f, deadlines)} ${lawExpired ? "You could cancel this renewal in that time without giving a reason." : "You can cancel this renewal in that time without giving a reason."}${extended ? ` ${wholePayment}` : ""}${promise}${laterArrival}`, strong: true });
  } else if (!f.paidAt) {
    body.push({ p: pending, strong: true });
  } else if (fixed) {
    body.push({ p: `Under our promise, you can cancel this renewal without giving a reason until the end of ${promiseDay} (UK time).`, strong: true });
  } else {
    const period = `They run until the end of ${promiseDay} (UK time).`;
    body.push({ p: `We promise you 14 days to change your mind after every renewal, without giving a reason. ${period}${laterArrival}`, strong: true });
  }
  body.push(
    { p: `${f.paidAt
      ? 'To cancel, open your account page and choose "Refund this payment" next to this renewal. It takes one step.'
      : 'To cancel this renewal, open your account page. If the payment has not gone through yet, choose "End now". This ends your membership straight away and stops future renewals, and you no longer owe this payment. If the payment has gone through, choose "Refund this payment" instead.'} ${missingButton(renewed)}` },
    { link: `${f.origin}/account`, label: "Open your account" },
  );
  if (f.paidAt) {
    body.push({ p: `If you ${expired ? "cancelled" : "cancel"} by the end of ${promiseDay}, you get the whole ${price} back, with nothing taken off, to the card you paid with. Your membership ends when you cancel. Refunds usually take 5 to 10 working days to arrive.` });
  } else {
    body.push(
      { p: '"Cancel renewal" only stops future renewals. This payment is still due if you use that button alone.' },
      { p: `If the payment goes through while we end your membership, we automatically refund the full ${price} to your card.` },
      { p: `If you have already paid by the time you open your account, find the renewal payment. To cancel, choose "Refund this payment" next to it on your account page within 14 days of the day it is taken (your account page shows the last day). You get the whole ${price} back, with nothing taken off, and your membership ends then.` },
    );
  }
  if (statutory && !extended) body.push({ p: "Under the law alone a refund could be reduced for the days you have used; our promise gives you the whole renewal payment back." });
  // While payment is outstanding, keeping the membership may take a new card. That goes in paymentFailed's own email: nothing
  // but this notice belongs here (DMCC s266(3)(b)).
  if (f.paidAt) body.push({ p: "If you want to keep your membership, you don't need to do anything." });
  const subject = f.paidAt ? `Your KeepWise membership has renewed: you can cancel until ${promiseDay}`
    : "Your KeepWise renewal and your 14 days to cancel";
  return render(subject, "Your membership has renewed", body,
    footer(statutory
      ? "We send this email because your membership has just renewed. The law requires it."
      : "We send this email because your membership has just renewed. This 14-day promise is ours, in our terms, on top of your rights under UK consumer law."));
}

export interface ConfirmationFacts extends NoticeTiming {
  /** Original paid-through date of the credited Family invoice, only for an upgrade. */
  upgradeFamilyEnd?: Date;
  contractMade?: Date;
  origin: string; plan: Plan; paidAt: Date; pence: number; renewsAt: Date; renewalPence: number;
  /** The start-straight-away request recorded at checkout: which wording version, and when. Null if none is on file. */
  startRequest: { wording: string; at: Date } | null;
  /** True when this payment has already been refunded (the confirmation is then the buyer's record). */
  refunded?: boolean;
  /**
   * Where the membership stands now (kwn_membership_state), so a confirmation sent or downloaded later never
   * says it renews after the buyer has cancelled renewal or it has ended. Missing means it renews.
   */
  membership?: { state: "renews" | "ending" | "ended" | "collecting" | "family_restored"; until: Date | null };
}

/**
 * Every wording of the checkout's start-straight-away tick, by version (lib/checkout.ts
 * START_NOW_VERSIONS). The email quotes the one the buyer saw. Add the new one here whenever the
 * checkout wording changes; a test fails until you do.
 */
export const START_NOW_WORDINGS: Readonly<Record<string, string>> = {
  // The first wording, used before the digital-content acknowledgement was added (never on a live sale).
  "2026-12-11": "Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel, and that if I cancel in that time I get the whole payment back.",
  ...START_NOW_VERSIONS,
};

export { MEMBERSHIP_INCLUDES };

/**
 * The purchase confirmation (Consumer Contracts Regulations 2013 reg 16), sent straight after the first
 * payment and shown on screen until it has been sent or saved (the membership opens only then). It is
 * the durable record of the contract: what the membership is, the price, renewal, that the buyer asked
 * to start straight away (in the words they ticked), the 14-day cancellation period with its last day,
 * how to cancel, the model cancellation form (terms s6), limits and complaints. Everything is in the
 * message itself, not behind a link.
 */
export function purchaseConfirmation(f: ConfirmationFacts): Rendered {
  const paid = ukDay(f.paidAt); const price = gbpPence(f.pence);
  const contract = f.contractMade ?? f.paidAt;
  const deadlines = noticeDeadlines(f);
  const { fixed, lawDay, promiseDay: lastDay, expired, laterArrival } = deadlines;
  const upgrade = !!f.upgradeFamilyEnd;
  const legalDeadline = lawDay ? `${legalPeriod(`Your initial legal cancellation period began on ${ukDay(contract)}`, f, deadlines)} `
    : upgrade ? "You chose this upgrade within the membership you already had, so it does not start a new legal cancellation period. Any legal right you still have to cancel that membership stays the same. " : "";
  const late = ukDate(f.deliveredAt) > ukDate(f.paidAt);
  const renews = ukDay(f.renewsAt); const renewal = gbpPence(f.renewalPence);
  const monthly = plans[f.plan].interval === "month"; const every = monthly ? "month" : "year";
  const first = monthly ? "your first month" : "your first year";
  const perMonth = (pence: number) => monthly ? "" : ` (about ${gbpPence(Math.round(pence / 12))} a month)`;
  const wording = f.startRequest ? START_NOW_WORDINGS[f.startRequest.wording] : undefined;
  // The loss-of-rights acknowledgement only ever applies to a contract made before 1 Jan 2027.
  const acknowledged = !!wording && /does not apply/.test(wording) && !underDmcc(contract);
  const reminders = monthly
    ? `${MONTHLY_BILLING} ${monthlyReminders()}`
    : `We email you ${yearlyReminderTiming("each renewal")}, with the date, the price and how to cancel.`;
  const request: Block[] = !f.startRequest ? [] : wording
    ? [{ p: `At checkout on ${ukDay(f.startRequest.at)} you asked us to start straight away, by ticking: "${wording}" This email confirms that request${acknowledged ? " and acknowledgement" : ""}.` }]
    : [{ p: `At checkout on ${ukDay(f.startRequest.at)} you asked us to start your membership straight away, inside your 14 days to cancel.` }];
  const conditions: Block[] = [
    { p: `${paymentMethod} The first payment covers ${monthly ? "one calendar month" : "365 days"}. ${MINIMUM_COMMITMENT}` },
    { p: `${PRICE_CHANGES} ${CANCEL_NOTICE}` },
    { p: `${supplyLimits} ${libraryRequirements}` },
  ];
  const rights: Block[] = [
    { link: `${f.origin}/terms#cancelling`, label: "Full cancellation and refund terms" },
    { link: `${f.origin}/terms#consumer-rights`, label: "Your consumer rights" },
  ];
  const storage: Block = { p: `Where your answers are kept: the answers you give, your plan and your progress in the library stay in your browser on the device you used, not on our servers. They do not move to your other devices and we cannot recover them. If you clear your browser's data they are gone, so print or download your plan if you want to keep it.${syncLive() ? " The exception is the household plan if you choose to share it with other adults in your household: it is locked on your device and shared through our servers, as our privacy notice explains." : ""}` };
  const notThis: Block = { p: "What KeepWise is not: it is not monitoring software, not emergency help, and not legal, medical or safeguarding advice. If a child is in immediate danger, call 999." };
  const renewalRight = !monthly && underDmcc(contract)
    ? ` Because you bought on or after 1 January 2027, the law also gives you a right to cancel each yearly renewal without giving a reason. Your cancellation period starts on each renewal date and ends at the end of the 14th day afterwards. Choose “End now” before payment goes through or “Refund this payment” afterwards, or email ${legal.supportEmail} to cancel. Under that right a refund can be reduced for the days you have used, but our promise gives you the whole renewal payment back.`
    : "";
  // Monthly billing runs from the order. The first year, and an upgrade's, runs from the payment.
  const starts = ukDay(monthly ? contract : f.paidAt);
  const over = f.refunded || f.membership?.state === "ended";
  const endedOn = f.membership?.state === "ended" && f.membership.until ? ukDay(f.membership.until) : null;
  const opening = `${over ? "" : "Thank you. "}You paid ${price}${perMonth(f.pence)} on ${paid} for ${first} of ${plans[f.plan].name}.`;
  const period = over ? `${monthly ? "That month" : "That year"} was due to run from ${starts} to ${renews}.`
    : `${monthly ? "Your first month" : "Your first year"} runs from ${starts} to ${renews}. ${upgrade ? "It started straight away, when your payment went through."
      : "Access opens when we record delivery of your confirmation email or you confirm that you have saved your copy."}`;
  const body: Block[] = [
    { p: `${opening} ${period}`, strong: true },
  ];
  if (f.refunded) {
    // The buyer's record: the outcome first, then the contract as it stood when they paid, in the past tense.
    const restoredUntil = f.plan === "plus-year" && f.membership?.state === "family_restored" ? f.membership.until : null;
    const outcome = restoredUntil
      ? `We have refunded your Family Plus upgrade in full. Your KeepWise Family access continues until ${ukDay(restoredUntil)} and will not renew.`
      : `We have since refunded this payment in full. Your membership ${endedOn ? `ended on ${endedOn}` : "has ended"} and will not renew.`;
    body.push(
      { p: `${outcome} If a renewal payment was taken while the refund was going through, we refund that too.`, strong: true },
      { p: "The contract as it stood when you paid, for your records:", strong: true },
      { p: `What you bought: ${MEMBERSHIP_INCLUDES}` },
      ...conditions,
      storage,
      notThis,
      { p: `Renewal: it was to renew automatically on ${renews} at ${renewal}${perMonth(f.renewalPence)}, and then every ${every} at that price, unless cancelled. ${reminders.replace("We email you", "We were to email you")} If we changed the renewal price, we were to tell you before the next renewal, in time to cancel.` },
      ...request,
      { p: `${legalDeadline}Under our promise you could cancel within 14 days without giving any reason, until the end of ${lastDay} (UK time), for a full refund, by choosing "Refund this payment" on your account page, or by email to ${legal.supportEmail} or by post to ${legal.name}, ${legal.address}.` },
      { p: `Model cancellation form. To ${legal.name}, ${legal.address}, ${legal.supportEmail}: I hereby give notice that I cancel my contract for the supply of the following service: KeepWise membership. Ordered on: ${ukDay(contract)}. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.` },
      { p: `After each ${monthly ? "renewal" : "yearly renewal"}: we promise 14 days to cancel it for a full refund of that renewal.${renewalRight} All of this is on top of your rights under UK consumer law.` },
      { p: `Complaints: if something is wrong, email ${legal.supportEmail}, or write to ${legal.name}, ${legal.address}, and tell us what happened. We will look into it and reply. Our terms are at ${f.origin}/terms.` },
      ...rights,
    );
    return render("Your KeepWise membership: your record of purchase", "Your membership record", body,
      footer("We send this so you have a record of your purchase and its refund. Please keep it."));
  }
  const standing = f.membership?.state === "ended"
    ? `Since then your membership has ended${endedOn ? `, on ${endedOn}` : ""}. It no longer opens the library and it will not renew.`
    : f.membership?.state === "ending"
      ? `Since then you have cancelled automatic renewal: your membership stays open until ${ukDay(f.membership.until ?? f.renewsAt)} and will not renew.`
      : null;
  if (standing) body.push({ p: `${standing} The rest of this email is your contract as it was when you paid.`, strong: true });
  body.push(
    { p: `What you have bought: ${MEMBERSHIP_INCLUDES}` },
    ...conditions,
    storage,
    notThis,
    { p: `Renewal: your membership renews automatically on ${renews} at ${renewal}${perMonth(f.renewalPence)}, and then every ${every} unless you cancel. ${reminders}` },
    { p: `Cancel any time, in one step, from your account page. Your membership then runs to ${renews} and is not renewed.` },
    { p: "Your right to cancel", strong: true },
    ...request,
  );
  if (expired) {
    const outcome = fixed
      ? "We should have sent you this confirmation when you paid. It reaches you more than 12 months late, so your time to cancel this payment ended"
      : "The refund period under our promise ended";
    body.push({ p: `${outcome} at the end of ${lastDay} (UK time). ${legalDeadline}If you think you should have your money back, email ${legal.supportEmail}.`, strong: true });
  } else {
    if (late && !fixed) body.push({ p: `Under our promise, your 14 days to cancel run from ${ukDay(f.deliveredAt)}.` });
    const deadline = fixed
      ? `${legalDeadline}Under our promise, you can cancel without giving any reason until the end of ${lastDay} (UK time).`
      : `${legalDeadline}${acknowledged ? "Our own promise still applies: you" : "Under our promise, you"} can still cancel within 14 days without giving any reason, until the end of ${lastDay} (UK time).${laterArrival}`;
    const outcome = upgrade
      ? `. A full refund ends Family Plus straight away. If your Family payment is still eligible for a refund when we refund Plus and your original Family period is still running, your Family access continues until ${ukDay(f.upgradeFamilyEnd!)} and will not renew. Otherwise your membership ends straight away.`
      : ", and your membership ends straight away.";
    body.push(
      { p: `${deadline} If you cancel in that time, we refund the whole ${price}, with nothing taken off for the days you have used it, to the card you paid with${outcome} Refunds usually take 5 to 10 working days to arrive.`, strong: true },
      { p: `How to cancel: choose "Refund this payment" next to this payment on your account page, or tell us clearly that you want to cancel, by email to ${legal.supportEmail} or by post to ${legal.name}, ${legal.address}. You only need to send your message by the end of ${lastDay}${laterArrival ? " or any later date under our promise" : ""}. You can use the form below, but you don't have to.` },
    );
  }
  body.push(
    { link: `${f.origin}/account`, label: "Open your account" },
    { p: `Model cancellation form. To ${legal.name}, ${legal.address}, ${legal.supportEmail}: I hereby give notice that I cancel my contract for the supply of the following service: KeepWise membership. Ordered on: ${ukDay(contract)}. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.` },
    { p: `We promise the same 14 days after every ${monthly ? "renewal" : "yearly renewal"}: cancel by the end of the 14th day after the day it is taken and we refund that renewal in full.${renewalRight} All of this is on top of your rights under UK consumer law. Our full terms are at ${f.origin}/terms.` },
    { p: `Complaints: if something is wrong, email ${legal.supportEmail} and tell us what happened. We will look into it and reply. If our content is wrong or does not work properly, we will put it right, or give you some or all of your money back, as UK consumer law provides.` },
    ...rights,
  );
  return render(`Your KeepWise membership: confirmation and your 14 days to cancel`, upgrade ? "Your membership has started" : "Your purchase is confirmed", body,
    footer("We send this email because you have just bought a KeepWise membership. Please keep it: it confirms your contract and your right to cancel."));
}

/**
 * The gift buyer's contract by email (Consumer Contracts Regulations 2013 reg 16), sent straight after payment. It
 * never carries the code or a release date: the copy saved on the gift page still sets that date and closes the refund.
 */
export function giftPurchaseConfirmation(f: { origin: string; reference: string; pence: number; paidAt: Date;
  /** When the buyer asked for it at checkout. It can be the day before the money was taken. */
  orderedAt?: Date;
  /** End of the refund window counted from payment alone (exclusive). Saving the copy later only makes it longer. */
  refundUntil: Date; asOf: Date }): Rendered {
  const paid = ukDay(f.paidAt); const price = gbpPence(f.pence); const contract = giftContract();
  const ready = giftWordingReady();
  const until = f.refundUntil > f.asOf ? ` That is at least until the end of ${ukDay(new Date(f.refundUntil.getTime() - 1))} (UK time).` : "";
  return render("Your KeepWise gift: confirmation and what to do next", "Your gift purchase is confirmed", [
    { p: `Thank you. You paid ${price} on ${paid} for a year of KeepWise to give to another household. It is a single payment and it does not renew. Reference: ${f.reference}.`, strong: true },
    { p: "What to do next: open your gift page and choose “Save gift confirmation”. The gift stays locked until you do. The file you save shows the day the code will be ready.", strong: true },
    ...(ready ? [{ p: "Once the file has arrived, choose “I have my gift confirmation” on the same page. If the download fails, choose “Save gift confirmation” again to retrieve your copy." }] : []),
    { link: `${f.origin}/gift`, label: "Open your gift page" },
    { p: "This email does not contain the gift code. Once the gift unlocks, download the code from your gift page and give it privately to an adult parent or carer." },
    ...contract.service.split("\n\n").map(p => ({ p })),
    { p: `How the gift works: ${GIFT_TERMS}` },
    { p: "Your right to cancel", strong: true },
    { p: `You can cancel without giving a reason and get the whole ${price} back while the gift is locked.${until}`, strong: true },
    ...(ready ? [{ p: GIFT_CANCEL_LAW }] : []),
    { p: giftRefunds() },
    { p: `How to cancel: choose “Refund this unused gift” on your gift page, or tell us clearly that you want to cancel, by email to ${legal.supportEmail} or by post to ${legal.name}, ${legal.address}. You can use the form below, but you don't have to.${ready ? ` ${GIFT_CANCEL_SENT}` : ""}` },
    { p: `Model cancellation form. To ${legal.name}, ${legal.address}, ${legal.supportEmail}: I hereby give notice that I cancel my contract for the supply of the following service: KeepWise gift membership. Ordered on: ${f.orderedAt ? ukDay(f.orderedAt) : "______"}. Reference: ${f.reference}. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.` },
    { p: contract.complaints },
    { link: `${f.origin}/terms#cancelling`, label: "Full cancellation and refund terms" },
    { link: `${f.origin}/terms#consumer-rights`, label: "Your consumer rights" },
  ], footer(ready ? `We send this email because you bought a KeepWise gift on ${paid}. Please keep it as your purchase record.`
    : "We send this email because you have just bought a KeepWise gift. Please keep it: it confirms your contract and your right to cancel."));
}

/** The account has gone, in a run nobody was there to see. Apple asks for a word when a deletion that took time is complete
 * (App Review Guideline 5.1.1). Sent by lib/billing/retention.ts, which keeps no address afterwards. */
export function accountDeleted(): Rendered {
  return render("Your KeepWise account has been deleted", "Your KeepWise account has been deleted", [
    { p: "We have finished deleting your KeepWise account and your sign-in. Your access has ended.", strong: true },
    { p: "Plans and answers saved on your own devices, and files you downloaded, stay there until you remove them." },
  ], footer("We send this email once, to confirm that the deletion is complete."));
}

/** A declined renewal: how to pay, or stop owing it. Sent apart from the notice of the 14 days (lib/notices/job.ts). */
export function paymentFailed(f: { origin: string; plan: Plan; renewedAt: Date; pence: number }): Rendered {
  return render("KeepWise: your renewal payment has not gone through", "Your renewal payment has not gone through", [
    { p: `Your ${plans[f.plan].name} membership renewed on ${ukDay(f.renewedAt)}. We have not been able to take the ${gbpPence(f.pence)} payment.` },
    { p: 'Check your account before paying again. If it still shows this payment as failed and you want to keep your membership, choose "Pay with another card" there. Your membership can stop if this payment isn’t made.', strong: true },
    { p: 'If your account still shows this payment as failed and you do not want to keep your membership, choose "End now" there instead. Your membership ends straight away and you no longer owe this payment.' },
    { p: "If your account shows that this renewal has now been paid, do not pay again. You don’t need to do anything to keep your membership. To cancel it, choose “Refund this payment” beside this renewal before the deadline shown in your account." },
    { link: `${f.origin}/account`, label: "Open your account" },
    { p: missingButton(ukDay(f.renewedAt)) },
  ], footer("We send this email because we could not take a payment for your membership."));
}

/** A durable record of the action as accepted, independent of later changes or delivery time. */
export function acknowledgement(f: {
  action: "cancel" | "end-now" | "refund"; endsAt: Date; pastDue: boolean; amountPence: number | null;
  /** Refunds only, from kwn_due_acks, and a refund needs the day the contract ended. */
  endedOn?: Date; laterPayments?: boolean;
  /** Set when this payment bought a Family Plus upgrade. kept is null until its refund is confirmed. */
  upgrade?: { familyEnd: Date | null; kept: boolean | null } | null;
}): Rendered {
  const day = ukDay(f.endsAt);
  const foot = footer("Please keep this email as a record of your cancellation.");
  if (f.action === "cancel") {
    return render("KeepWise: your renewal is cancelled", "We received your cancellation", [
      { p: `Your membership will not renew. Your contract ends on ${day} unless you turn renewal back on.`, strong: true },
      { p: f.pastDue
        ? "We may still take the payment already due for this period. To cancel that unpaid renewal as well, choose “End now” on your account page."
        : "Cancelling renewal does not refund the period you have paid for. If your membership had already renewed when you cancelled, we may still take that renewal payment." },
    ], foot);
  }
  if (f.action === "refund") {
    if (f.amountPence === null) throw new Error("notices_refund_amount");
    // The law asks for the day the contract ended, ahead of everything else (DMCC s261(3)(a), SI 2026/1275 reg 35). It ended
    // when they told us, whatever the refund of an upgrade later does to their Family access.
    if (!f.endedOn) throw new Error("notices_refund_end");
    const ended = ukDay(f.endedOn);
    const { familyEnd = null, kept = false } = f.upgrade ?? {};
    const family = f.upgrade && kept !== false && familyEnd && familyEnd > f.endsAt ? ukDay(familyEnd) : null;
    return render("KeepWise: your cancellation and refund", "We received your cancellation", [
      { p: !family ? `The membership that payment was for ended on ${ended} and will not renew.`
        : kept ? `Your Family Plus upgrade ended on ${ended} and will not renew.`
        : `Your membership contract, including Family Plus, ended on ${ended} and will not renew.`, strong: true },
      ...(!family ? [] : [{ p: kept ? `Your KeepWise Family access continues until ${family} and will not renew.`
        : `If your Family payment is still inside its refund period when we refund Plus, your Family access continues until ${family} and will not renew. Otherwise, you have no remaining Family access.` }]),
      { p: `On ${day} you asked us to cancel with a full refund of ${gbpPence(f.amountPence)} to the card you paid with.${f.laterPayments ? " We also refund any later payment this cancellation covers." : ""}` },
      { p: "This confirms your request. Once issued, refunds usually take 5 to 10 working days to arrive. No future renewal payments are due for that membership. This refund does not change any separate membership you bought later. Check your account for its current status." },
    ], foot);
  }
  return render("KeepWise: your membership has ended", "We received your cancellation", [
    { p: `Your membership contract ended on ${day}. It will not renew.`, strong: true },
    // CLM-400-123: a membership that was paid up can be ended too, so there may be no unpaid renewal.
    { p: `${claimSignedOff("CLM-400-123") ? "If a renewal payment was unpaid, it has been cancelled." : "Your unpaid renewal has been cancelled."} Nothing more is due. If a payment was taken for this cancelled renewal, or after you asked us to end your membership, you are entitled to a full refund to your original payment method. This email does not confirm that a refund has been issued. If you see a charge on your statement, please contact us.` },
  ], foot);
}

/**
 * The record of a cancelled gift. Its key names the purchase; there is no membership to describe. The contract comes with it,
 * because a gift cancelled early never gets its purchase email (reg 16).
 */
export function giftCancelled(f: { reference: string; askedAt: Date; pence: number | null; orderedAt?: Date | null; paidAt?: Date | null }): Rendered {
  if (f.pence === null) throw new Error("notices_refund_amount");
  return render("KeepWise: your gift is cancelled", "We received your cancellation", [
    { p: `On ${ukDay(f.askedAt)} you asked us to cancel your KeepWise gift. Reference: ${f.reference}. The gift code can’t be used.`, strong: true },
    { p: giftWordingReady() ? `We have accepted your request for a full refund of ${gbpPence(f.pence)} to your original card. This email confirms your request. Once issued, refunds usually take 5 to 10 working days to appear.`
      : `We are refunding the full ${gbpPence(f.pence)} to the card you paid with. Once issued, refunds usually take 5 to 10 working days to arrive.` },
    ...giftContractRecord({ seller: sellerDisclosure, ...giftContract(), origin: appOrigin(),
      ...(f.paidAt ? giftRecordDates(f.orderedAt, f.paidAt) : {}) }).map(p => ({ p })),
  ], footer("Please keep this email as a record of your cancellation."));
}

/** The quarterly reminder to do the family check-in. It says nothing about the household itself. */
export function checkInReminder(f: { origin: string; unsubscribe: string }): Rendered {
  return render("Time for your KeepWise family check-in", "Time for your family check-in", [
    { p: "A new quarter has started, so it's a good time for your family check-in. It takes about ten minutes: what's changed, any new phones, apps or AI tools, and the next few things to do." },
    { p: "Your household plan stays on your own device, so this email doesn't know what's in it. Open it on the device where you keep it." },
    { link: `${f.origin}/library/household#check-in`, label: "Start the check-in" },
  ], footer("You get this because you asked for a reminder each quarter.", f.unsubscribe));
}

/** KW-RECHECK (dark): the yearly re-check reminder, for members who asked for it. No household content. */
export function yearlyRecheckReminder(f: { origin: string; unsubscribe: string }): Rendered {
  return render(RECHECK_EMAIL.subject, RECHECK_EMAIL.heading, [
    { p: RECHECK_EMAIL.body },
    { p: RECHECK_EMAIL.privacy },
    { link: `${f.origin}/library/household#yearly-recheck`, label: "Open your yearly re-check" },
  ], footer(RECHECK_EMAIL.reason, f.unsubscribe));
}

export interface RadarItem { headline: string; whatToDo: string; source: string }
export interface RadarIssue { week: string; title: string; items: RadarItem[] }

/** The weekly scam radar, for members who asked for it. The same for everyone: matching to a household happens on its device. */
export function radarEmail(f: { origin: string; unsubscribe: string; issue: RadarIssue }): Rendered {
  const body: Block[] = [{ p: "The scams and fakes worth knowing about this week, from official UK alerts. Each one has the one thing to do." }];
  for (const item of f.issue.items) {
    body.push({ p: item.headline, strong: true }, { p: `What to do: ${item.whatToDo}` }, { p: `Source: ${item.source}` });
  }
  body.push({ p: "To see which ones touch your household's own apps and devices, open the radar on the device where you keep your plan." },
    { link: `${f.origin}/library/household`, label: "Open your household plan" },
    { p: "Never act on a message because of urgency. Stop, and check with someone you trust using a number you already have." });
  return render(`KeepWise scam radar: ${f.issue.title}`, f.issue.title, body,
    footer("You get this because you asked for the weekly scam radar.", f.unsubscribe));
}
