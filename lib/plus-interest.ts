import type { SupabaseClient } from "@supabase/supabase-js";
import { claims } from "./trust/claims-slim.generated.json";
import { getDb } from "./db";
import { validDay } from "../contracts/primitives";
import { gbpPence, plans } from "./pricing";
import { salesShown } from "./release";
import { senderSettings, type EmailSender } from "./notices/provider";

export const plusCopy = {
  heading: "Family Plus: in development",
  status: "We are building this. It is not available yet, may change and may not be released.",
  price: "Planned price £199 a year, annual only. This may change before launch.",
  introduction: "We’re considering these features for Family Plus.",
  circle: "A family Circle where adults in different households can agree to share selected tasks.",
  cards: "App cards showing sources and when the information was last checked.",
  exclusion: "Buying Family does not give you a Family Plus membership.",
  adult: "I am 18 or over. Show the email option.",
  address: "Your email address for the Family Plus notification",
  consent: "If Family Plus launches, I’d like KeepWise to email me once about it. This does not sign me up for other emails.",
  terms: "Registering interest gives you no entitlement or discount.",
  submit: "Register interest in Family Plus",
  receipt: "Interest registered. Bookmark this link and keep it private. Anyone with it can withdraw the request until we start preparing the email.",
  withdraw: "Withdraw my Family Plus email request",
  withdrawn: "Your Family Plus email request has been withdrawn.",
  error: "We couldn’t confirm whether your Family Plus email request was saved or withdrawn.",
};

// Ben decides when Plus is announced (21 Dec 2026), so these lines stay with Ben.
function approved(wording: string) {
  const matches = claims.filter(c => c.owner === "KW-PLUS-C1" && c.wording === wording);
  const claim = matches[0];
  const today = new Date().toISOString().slice(0, 10);
  return matches.length === 1 && claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    claim.sources.includes("lib/plus-interest.ts") && claim.surfaces.includes("/pricing");
}

export function showPlusPanel() {
  return process.env.PLUS_IN_DEVELOPMENT === "1" && salesShown() &&
    (process.env.PRICING_VARIANT ?? "two-tier") === "two-tier" &&
    plusCopy.price === `Planned price ${gbpPence(plans["plus-year"].pence)} a year, annual only. This may change before launch.` &&
    Object.values(plusCopy).every(approved);
}

export function interestReady() {
  return senderSettings() !== null && getDb() !== null;
}

// A bookmarked receipt still works if registration closes. Never expose other held copy.
export function withdrawalCopy() {
  const { withdraw, withdrawn, error } = plusCopy;
  return [withdraw, withdrawn, error].every(approved) ? { withdraw, withdrawn, error } : null;
}

// Leave requests withdrawable until a separate release supplies approved email copy.
export async function sendAvailability(_db: SupabaseClient, _sender: EmailSender): Promise<never> {
  throw new Error("plus_availability_disabled");
}
