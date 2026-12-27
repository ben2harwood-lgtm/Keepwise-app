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
  access: "Library access starts as soon as you pay.",
  year: "Yearly total due today",
  month: "Monthly total due today",
  yearLength: "The first year lasts 365 days.",
  monthLength: "The first month lasts one calendar month.",
  rights: "Our refund promise is in addition to your statutory rights.",
};

export const offer = {
  headline: "Giving a phone this Christmas? Know what to set, check and say before they unwrap it.",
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

/**
 * The whole membership beside what is free, for /pricing. lib/pricing-page.ts shows a line only while its feature is
 * open ("needs", in components/marketing/product.ts), and shows none of this until every line is signed off.
 * It is written for one adult signing in, so it needs new words before household sharing opens.
 */
export const wholeOffer = {
  title: "One adult plans for the whole household",
  lede: "Start free, and stay free if that’s all you need. Membership adds one place to plan what to do, practise what to say and keep your plan current.",
  helpLead: "Need help now?",
  freeButton: "Make your free first-phone plan",
  free: [
    { needs: "guides", name: "App, game and device guides", what: "Settings to check and things to talk about, with the sources we used." },
    { needs: "codeWord", name: "A family code word card", what: "Choose a word and a call-back rule together, then print cards for the fridge and your wallets." },
    { needs: "firstHour", name: "Help after a scam", what: "Who to ring, what to lock down and what to keep. You don’t need an account." },
    { needs: "emergency", name: "Urgent help", what: "Who to contact when something is wrong, on one page. You don’t need an account." },
  ],
  memberIntro: "Everything that’s free, and these for your household.",
  member: [
    { needs: "household", copy: "dashboard", name: "Your family dashboard", what: "Up to three steps for this week, with about how long each one takes. You can note which adult will do each step. KeepWise doesn’t send them the step." },
    { needs: "household", name: "Household map", what: "People, devices, apps and AI tools in one place, and who can help each person get back into their main account." },
    { needs: "parentCourses", name: "15 parent courses", what: "Three short lessons in each, on subjects such as first phones, gaming, group chats, and AI and homework. Every lesson ends with something to use at home." },
    { needs: "practice", name: "30 conversations to practise", what: "Made-up situations for adults. Choose an opening, then see one way it might be answered and what you could say next." },
    { needs: "programmes", name: "Plans for big changes", what: "Step-by-step plans for a new phone, tablet or computer, a first AI app and a trip away. There are also plans for starting secondary school (children aged 5 to 12), a child’s new games console and helping another adult or older relative get online." },
    { needs: "household", name: "Family check-in", what: "Every three months, fifteen minutes together: what has changed, one thing to look at again, one practice and one talk about AI." },
    { needs: "household", name: "A page for an older relative", what: "What to do if a call or message feels wrong, in large type. Show it on your screen or print it for the fridge." },
    { needs: "familyUpdates", name: "Family updates", what: "Changes we’ve checked to the apps and devices on your household map, with what to do about each one." },
    { needs: "pack", name: "First-phone set-up and pack", what: "Step-by-step set-up for an iPhone or Android phone, with links to Apple’s or Google’s own instructions. Then print a pack: your dated checklist, a family agreement, conversation openers and a date to check again in 30 days." },
  ],
  yearTitle: "How you could use it over a year",
  year: [
    { needs: "household", name: "In your first week", what: "Answer three questions to start your household map, then do the first step it gives you." },
    { needs: "programmes", name: "When something changes", what: "Open the plan for that change and work through it a step at a time." },
    { needs: "household", name: "Every three months", what: "Sit down together for the check-in, update your map and look again at one thing you set up." },
  ],
  oneAdult: "Only one adult signs in. Your household map and plan stay in the browser where you make them, on that device. Other adults don’t get a copy. Signing out, or clearing KeepWise’s site data, can erase your saved plan. You can download a copy first.",
} as const;

/** Where to go with a current concern (same services as the locked signpost in lib/signpost.ts). */
export const concernLinks = [
  { label: "NSPCC", href: "https://www.nspcc.org.uk/" },
  { label: "CEOP", href: "https://www.ceop.police.uk/ceop-reporting/" },
] as const;
