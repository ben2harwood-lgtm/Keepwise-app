import type { SupabaseClient } from "@supabase/supabase-js";
import { claims } from "../content/claims/register.json";
import { liveCheckoutAllowed } from "./checkout";
import { getDb } from "./db";
import { validDay } from "../contracts/primitives";
import { gbpPence, isOfferedPlan, plans } from "./pricing";
import { salesShown } from "./release";
import { senderSettings, type EmailSender } from "./notices/provider";

export const plusCopy = {
  heading: "Family Plus: in development",
  status: "We are building this. It is not available yet, may change and may not be released.",
  price: "Planned price £199 a year, annual only. This may change before launch.",
  introduction: "We plan to include:",
  circle: "A family Circle across up to 4 households with a shared plan.",
  cards: "App and AI-companion cards with last-checked dates.",
  ask: "Ask KeepWise, answers from our sourced library.",
  courses: "Advanced courses.",
  exclusion: "Family does not include the planned Family Plus features.",
  adult: "I am 18 or over. Show the email option.",
  address: "Your email address for the Family Plus notification",
  consent: "Email me once, when Family Plus is available. Nothing else.",
  terms: "Registering interest gives you no entitlement or discount.",
  submit: "Register interest in Family Plus",
  receipt: "Interest registered. Bookmark this private page to withdraw later.",
  withdraw: "Withdraw my Family Plus email request",
  withdrawn: "Your Family Plus email request has been withdrawn.",
  error: "We could not confirm your Family Plus email request. Please try again.",
};
const availability = "Family Plus is available.";

function approved(wording: string, surface: string) {
  const matches = claims.filter(c => c.owner === "KW-PLUS-C1" && c.wording === wording);
  const claim = matches[0];
  const today = new Date().toISOString().slice(0, 10);
  return matches.length === 1 && claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    claim.sources.includes("lib/plus-interest.ts") && claim.surfaces.includes(surface);
}

export function showPlusPanel() {
  return process.env.PLUS_IN_DEVELOPMENT === "1" && salesShown() &&
    (process.env.PRICING_VARIANT ?? "two-tier") === "two-tier" &&
    plusCopy.price === `Planned price ${gbpPence(plans["plus-year"].pence)} a year, annual only. This may change before launch.` &&
    // The consent sentence also contains the notification subject verbatim.
    approved(availability, "email") && Object.values(plusCopy).every(line => approved(line, "/pricing"));
}

export function interestReady() {
  return senderSettings() !== null && getDb() !== null;
}

// A bookmarked receipt still works if registration closes. Never expose other held copy.
export function withdrawalCopy() {
  const { withdraw, withdrawn, error } = plusCopy;
  return [withdraw, withdrawn, error].every(line => approved(line, "/pricing")) ? { withdraw, withdrawn, error } : null;
}

// No route or scheduled job. A future release must explicitly opt into dispatch.
// Claim before handoff, including on ambiguous provider failures. Never retry a claimed address.
export async function sendAvailability(db: SupabaseClient, sender: EmailSender) {
  const settings = senderSettings();
  if (!settings || settings.kind !== sender.name || !salesShown() || !isOfferedPlan("plus-year") ||
      (settings.kind === "resend" && !liveCheckoutAllowed("live")) ||
      !approved(availability, "email") || !approved(plusCopy.consent, "/pricing")) return;
  const { data, error } = await db.rpc("kw_plus_claim", { sender: settings.from, consent: plusCopy.consent });
  if (error) throw new Error("plus_claim_failed");
  const row = data?.[0];
  if (row) await sender.send({
    to: row.email, subject: availability, text: availability, html: `<p>${availability}</p>`,
    idempotencyKey: `plus-${row.id}`,
  });
}
