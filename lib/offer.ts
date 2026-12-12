import { YEARLY_REMINDER_TIMING } from "./notices/schedule";
import { gbp, pricing } from "./pricing";

/**
 * Every customer-facing offer string lives here. The wording is a DRAFT for Ben to approve (KW-A1);
 * change it here and nowhere else. The price comes from lib/pricing.ts; the name from lib/brand.ts.
 */
const price = gbp(pricing.system);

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
  alsoIncluded: "Anything we add during your year is included.",
  priceLine: `${price} for your first year, for the whole household. It then renews at ${gbp(pricing.foundingRenewal)} a year unless you cancel. We email you ${YEARLY_REMINDER_TIMING} each renewal. Cancel any time from your account.`,
  startLine: "Your membership starts the day you pay, and your first year runs for 365 days from then.",
  refund: "14-day refund if it isn't for you.",
  data:
    "We ask for age band, devices and apps only. No child names, no school, no screenshots. Your answers and your plan stay on your own device.",
  isnt: "It isn't monitoring software, emergency help, or a guarantee.",
  boundary: "Prevention planning, not emergency help",
  buyButton: `Get the membership, ${price}`,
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
