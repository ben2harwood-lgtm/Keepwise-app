import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "./notices/schedule";
import { gbpPence, plans } from "./pricing";

/**
 * Every customer-facing offer string lives here. The wording is a DRAFT for Ben to approve (KW-A1);
 * change it here and nowhere else. The price comes from lib/pricing.ts; the name from lib/brand.ts.
 */
const price = gbpPence(plans["family-year"].pence);
export const planPrices = `${plans["family-year"].name} costs ${price} a year or ${gbpPence(plans["family-month"].pence)} a month. ${plans["plus-year"].name} costs ${gbpPence(plans["plus-year"].pence)} a year.`;
export const monthlyMinimum = `Minimum commitment: ${gbpPence(plans["family-month"].pence)} for one month.`;
export const monthlyBilling = "Monthly billing follows your original billing day and time in GMT. In shorter months we use the last day, then return to your usual day when possible. During British Summer Time, a late evening renewal can fall on the next UK date.";
export const membershipStart = "Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month.";

export const offer = {
  headline: "Giving a phone this Christmas? Know what to set, check and say before they unwrap it.",
  whatItIs:
    "One household membership. Answer a few questions and get your first-phone plan straight away: what to set up, what to check and what to agree, in order, before you hand the phone over.",
  price,
  youGet: [
    "A first-phone plan made from your answers, on screen at once.",
    "Step-by-step set-up for iPhone and Android. Each step links to Apple's or Google's own instructions and, where one exists, a check you run yourself.",
    "A printable pack: your dated checklist, a family agreement, conversation openers and a 30-day re-check date.",
  ],
  alsoIncluded: "Updates to your plan are included while you are a member.",
  priceLine: `${planPrices} Your plan renews automatically at the same price unless you cancel. ${YEARLY_REMINDERS} If you pay monthly, ${MONTHLY_REMINDERS.replace("We", "we")} Cancel any time from your account.`,
  startLine: "Your membership starts the day you pay, and your first year runs for 365 days from then. If you pay monthly, your first month lasts one calendar month.",
  refund: "14-day refund if it isn't for you.",
  data:
    "We ask for age band, devices and apps only. No child names, no school, no screenshots. Your answers and your plan stay on your own device.",
  isnt: "It isn't monitoring software, emergency help, or a guarantee.",
  boundary: "Prevention planning, not emergency help",
  buyButton: `Get the membership, ${price} a year`,
  freeButton: "Answer the questions first, free",
  buyHref: "/checkout/system",
  freeHref: "/start",
  steps: [
    { title: "Answer the questions", body: "A few questions about age band, devices and apps." },
    { title: "Get your plan", body: "Your first-phone plan appears on screen at once." },
    { title: "Set up and print", body: "Follow the set-up steps, then print your pack." },
  ],
} as const;

/** Where to go with a current concern (same services as the locked signpost in lib/signpost.ts). */
export const concernLinks = [
  { label: "NSPCC", href: "https://www.nspcc.org.uk/" },
  { label: "CEOP", href: "https://www.ceop.police.uk/ceop-reporting/" },
] as const;
