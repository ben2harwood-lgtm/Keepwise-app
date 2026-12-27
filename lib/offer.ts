import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "./notices/schedule";
import { gbpPence, isOfferedPlan, plans } from "./pricing";

/**
 * Every customer-facing offer string lives here. The wording is a DRAFT for Ben to approve (KW-A1);
 * change it here and nowhere else. The price comes from lib/pricing.ts; the name from lib/brand.ts.
 */
const price = gbpPence(plans["family-year"].pence);
const yearly = plans["family-year"].pence;
const monthly = plans["family-month"].pence;
const saving = monthly * 12 - yearly;
export const annualComparison = `${price} a year, equivalent to ${gbpPence(Math.round(yearly / 12))} a month`;
export const annualSaving = `Save ${gbpPence(saving)} a year when you pay annually${saving === monthly * 3 ? ", equivalent to three months free" : ""}.`;
export const paymentTerms = "Cancel any time in one step from your account. Get a full refund within 14 days of every payment, including renewals.";
export const purchaseCopy = {
  stripe: "Payments are handled by Stripe. We never see or store your card number.",
  renewal: "Your plan renews automatically unless you cancel in your account.",
  refund: "You can ask for a full refund within 14 days of each payment.",
};
export const plusBenefits = [
  "A prepaid year for another household. It unlocks after your 14-day refund window and does not renew automatically.",
  "Printable instructions for carers and family members, with an AI agreement for each child.",
  "An Ask your school kit.",
];
export function planPrices() {
  const family = `${plans["family-year"].name} costs ${price} a year or ${gbpPence(monthly)} a month.`;
  return isOfferedPlan("plus-year") ? `${family} ${plans["plus-year"].name} costs ${gbpPence(plans["plus-year"].pence)} a year.` : family;
}
export const MONTHLY_BILLING = "Monthly Family renews on the original billing day in UTC. If a month is shorter, we use its last day and return to the original day when possible. We show dates in UK time, so the date can shift when UK clocks change.";
export const membershipStart = "Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month.";

export function pricingComparisonEnabled() {
  return process.env.PRICING_COMPARISON === "1";
}

export const comparison = {
  free: "Answer four questions without signing in to build your first-phone plan on this device.",
  steps: "See the steps in order and what each one is for.",
  guided: "Follow the guided 72-hour set-up and use the 3-day check-in to agree what to adjust.",
  access: "The library opens when your confirmation email arrives, or as soon as you save the copy on screen.",
  year: "Yearly total due today",
  month: "Monthly total due today",
  yearLength: "The first year lasts 365 days.",
  monthLength: "The first month lasts one calendar month.",
  rights: "Our refund promise is in addition to your statutory rights.",
};

export const offer = {
  headline: "Does your child have a new phone? Know what to set up, what to check and what to talk about together.",
  whatItIs:
    "One household membership. Answer a few questions and get your first-phone plan straight away: what to set up, what to check and what to agree, in order, before you hand the phone over.",
  price,
  startLine: "Your membership starts the day you pay, and your first year runs for 365 days from then.",
  get youGet() {
    return [
      pricingComparisonEnabled() ? comparison.guided : "A first-phone plan made from your answers, on screen at once.",
      "Step-by-step set-up for iPhone and Android. Each step links to Apple's or Google's own instructions and, where one exists, a check you run yourself.",
      "A printable pack: your dated checklist, a family agreement, conversation openers and a 30-day re-check date.",
    ] as const;
  },
  alsoIncluded: "Updates to your plan are included while you are a member.",
  get priceLine() {
    return `${planPrices()} Your plan renews automatically at the same price unless you cancel. ${YEARLY_REMINDERS} If you pay monthly, ${MONTHLY_REMINDERS.replace("We", "we")} Cancel any time from your account.`;
  },
  refund: "14-day refund if it isn't for you.",
  data:
    "The first-phone questions ask for an age band, devices and apps only. No child names, no school, no screenshots. Your answers and your plan stay on your own device.",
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
