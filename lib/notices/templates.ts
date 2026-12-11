/**
 * Team 12: the words of every email KeepWise sends (except the sign-in email, which the sign-in
 * provider sends from its own template: docs/notices/sign-in-email.html).
 *
 * Rules: calm, plain UK English; the purpose is clear from the subject; statutory facts (date, price,
 * how to cancel) come first and stand out; no household content, ever (the household plan stays on
 * the family's own device); no tracking pixels or tracked links.
 */
import { gbpPence } from "../pricing";
import { legal, syncLive } from "../legal";
import { commercialRefundEnds, coolingOffEnds } from "../billing/subscription";
import { offer } from "../offer";
import { RENEWAL_REMINDER_DAYS, START_NOW_LABEL } from "../checkout";

export type Plan = "founding" | "standard-year" | "standard-month";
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
  blocks.push({ p: `KeepWise is run by ${legal.name}, ${legal.address}. Questions: ${legal.supportEmail}.` });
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
export const DMCC_SUBSCRIPTIONS_FROM = new Date("2027-01-01T00:00:00Z");
export const underDmcc = (contractMade: Date) => contractMade.getTime() >= DMCC_SUBSCRIPTIONS_FROM.getTime();

const reminderReason = (contractMade: Date) => underDmcc(contractMade)
  ? "We send this email because your membership renews automatically. The law requires it, so it can't be turned off while your membership renews."
  : "We send this email because your membership renews automatically. We always send it before a renewal, so it can't be turned off while your membership renews.";

export interface RenewalFacts { origin: string; plan: Plan; renewsAt: Date; pence: number; stage: "early" | "late" | "monthly"; contractMade: Date }

/** A renewal reminder (DMCC Act 2024 s259): the date, the price, how often, and how to cancel in one step. */
export function renewalReminder(f: RenewalFacts): Rendered {
  const day = ukDay(f.renewsAt); const price = gbpPence(f.pence);
  const monthly = f.plan === "standard-month";
  const every = monthly ? "month" : "year";
  const subject = f.stage === "late" ? `Reminder: your KeepWise membership renews on ${day}` : `Your KeepWise membership renews on ${day}`;
  return render(subject, `Your membership renews on ${day}`, [
    { p: `Your KeepWise household membership renews on ${day}. On that day we will take ${price} from the card you pay with, for another ${every}. It carries on renewing every ${every} at ${price} until you cancel.`, strong: true },
    { p: "If you want it to carry on, you don't need to do anything." },
    { p: `If you don't want it to renew, cancel from your account page before ${day}. Cancelling takes one step. Your membership stays open until ${day} and nothing more is charged.` },
    { link: `${f.origin}/account`, label: "Cancel or manage your membership" },
    { p: "If it renews and you change your mind, you can cancel within 14 days of the renewal and have that payment back in full." },
  ], footer(reminderReason(f.contractMade)));
}

export interface CoolingOffFacts { origin: string; plan: Plan; paidAt: Date; pence: number; periodEnd: Date; contractMade: Date }

/**
 * The renewal cooling-off notice, sent on the day a renewal is paid, as a separate email. For contracts
 * made from 1 Jan 2027 it is the DMCC Act 2024 s266 notice of the statutory renewal right; for earlier
 * contracts it describes our own promise of the same 14 days (terms s6).
 */
export function coolingOffNotice(f: CoolingOffFacts): Rendered {
  const paid = ukDay(f.paidAt); const ends = coolingOffEnds(f.paidAt);
  const lastDay = ukDay(new Date(ends.getTime() - 1)); const price = gbpPence(f.pence);
  return render(`Your KeepWise membership has renewed: you can cancel until ${lastDay}`, "Your membership has renewed", [
    { p: `Your KeepWise household membership renewed on ${paid} and ${price} was paid. It continues until ${ukDay(f.periodEnd)}.` },
    { p: underDmcc(f.contractMade)
      ? `You have a 14-day cooling-off period to cancel without giving a reason. It started on ${paid} and ends at the end of ${lastDay} (UK time).`
      : `We promise you 14 days to change your mind after every renewal, without giving a reason. They started on ${paid} and end at the end of ${lastDay} (UK time).`, strong: true },
    { p: "To cancel, open your account page and choose \"Refund this payment\" next to this renewal. It takes one step." },
    { link: `${f.origin}/account`, label: "Open your account" },
    { p: `If you cancel in this period, you get the whole ${price} back, with nothing taken off, to the card you paid with. Your membership ends when you cancel. Refunds usually take 5 to 10 working days to arrive.` },
    { p: "If you want to keep your membership, you don't need to do anything." },
  ], footer(underDmcc(f.contractMade)
    ? "We send this email because your membership has just renewed. The law requires it."
    : "We send this email because your membership has just renewed. This 14-day promise is ours, in our terms, on top of your rights under UK consumer law."));
}

export interface ConfirmationFacts { origin: string; plan: Plan; paidAt: Date; pence: number; renewsAt: Date; renewalPence: number }

/**
 * The purchase confirmation (Consumer Contracts Regulations 2013 reg 16), sent straight after the first
 * payment. It is the durable record of the contract: the key information, that the buyer asked to start
 * straight away, the 14-day cancellation period with its last day, how to cancel, and the model
 * cancellation form (terms s6, #cancellation-form). Everything is in the email itself, not behind a link.
 */
export function purchaseConfirmation(f: ConfirmationFacts): Rendered {
  const paid = ukDay(f.paidAt); const price = gbpPence(f.pence);
  const lastDay = ukDay(new Date(commercialRefundEnds(f.paidAt).getTime() - 1));
  const renews = ukDay(f.renewsAt); const renewal = gbpPence(f.renewalPence);
  const monthly = f.plan === "standard-month"; const every = monthly ? "month" : "year";
  const first = f.plan === "founding" ? "your first year" : monthly ? "your first month" : "your first year";
  const perMonth = (pence: number) => monthly ? "" : ` (about ${gbpPence(Math.round(pence / 12))} a month)`;
  return render(`Your KeepWise membership: confirmation and your 14 days to cancel`, "Your membership has started", [
    { p: `Thank you. You paid ${price}${perMonth(f.pence)} on ${paid} for ${first} of the KeepWise household membership. It started straight away, when your payment went through.`, strong: true },
    { p: `What you have: ${offer.whatItIs} ${offer.alsoIncluded}` },
    { p: `Where your answers are kept: the answers you give, your plan and your progress in the library stay in your browser on the device you used, not on our servers. They do not move to your other devices and we cannot recover them. If you clear your browser's data they are gone, so print or download your plan if you want to keep it.${syncLive() ? " The exception is the household plan if you choose to share it with other adults in your household: it is locked on your device and shared through our servers, as our privacy notice explains." : ""} You need an up-to-date web browser and an internet connection to use the library.` },
    { p: "What KeepWise is not: it is not monitoring software, not emergency help, and not legal, medical or safeguarding advice. If a child is in immediate danger, call 999." },
    { p: `Renewal: your membership renews automatically on ${renews} at ${renewal}${perMonth(f.renewalPence)}, and then every ${every} at that price, unless you cancel. We email you at least ${RENEWAL_REMINDER_DAYS} days before each renewal with the date, the price and how to cancel. If we ever change the renewal price, we tell you before your next renewal, in time to cancel.` },
    { p: `Cancel any time, in one step, from your account page. Your membership then runs to ${renews} and is not renewed.` },
    { p: "Your right to cancel", strong: true },
    { p: `At checkout you asked us to start straight away: "${START_NOW_LABEL}"` },
    { p: `You can still cancel within 14 days without giving any reason, until the end of ${lastDay} (UK time). If you cancel in that time, we refund the whole ${price}, with nothing taken off for the days you have used it, to the card you paid with, and your membership ends straight away. Refunds usually take 5 to 10 working days to arrive.`, strong: true },
    { p: `How to cancel: choose "Refund this payment" next to this payment on your account page, or tell us clearly that you want to cancel, by email to ${legal.supportEmail} or by post to ${legal.name}, ${legal.address}. You only need to send your message before the 14 days end. You can use the form below, but you don't have to.` },
    { link: `${f.origin}/account`, label: "Open your account" },
    { p: `Model cancellation form. To ${legal.name}, ${legal.address}, ${legal.supportEmail}: I hereby give notice that I cancel my contract for the supply of the following service: KeepWise membership. Ordered on: ${paid}. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.` },
    { p: `We promise the same 14 days after every ${monthly ? "renewal" : "yearly renewal"}. All of this is on top of your rights under UK consumer law. Our full terms are at ${f.origin}/terms.` },
    { p: `Complaints: if something is wrong, email ${legal.supportEmail} and tell us what happened. We will look into it and reply. If our content is wrong or does not work properly, we will put it right, or give you some or all of your money back, as UK consumer law provides.` },
  ], footer("We send this email because you have just bought a KeepWise membership. Please keep it: it confirms your contract and your right to cancel."));
}

/** The quarterly reminder to do the family check-in. It says nothing about the household itself. */
export function checkInReminder(f: { origin: string; unsubscribe: string }): Rendered {
  return render("Time for your KeepWise family check-in", "Time for your family check-in", [
    { p: "A new quarter has started, so it's a good time for your family check-in. It takes about ten minutes: what's changed, any new phones, apps or AI tools, and the next few things to do." },
    { p: "Your household plan stays on your own device, so this email doesn't know what's in it. Open it on the device where you keep it." },
    { link: `${f.origin}/library/household#check-in`, label: "Start the check-in" },
  ], footer("You get this because you asked for a reminder each quarter.", f.unsubscribe));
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
