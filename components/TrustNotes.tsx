import React from "react";
import Link from "next/link";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { validDay } from "../contracts/primitives";
import { stripeConfig } from "../lib/billing/fulfilment";
import { liveCheckoutAllowed } from "../lib/checkout";
import { company } from "../lib/company";
import { purchaseCopy } from "../lib/offer";
import { isPreviewSite } from "../lib/preview";
import { canApprove } from "../lib/trust/approver.mjs";
import { salesShown, servedPath } from "../lib/release";

// Keep the register and provider checks on the server, including for the first-phone plan.
function confirmed(claim: typeof claims[number]) {
  const today = new Date().toISOString().slice(0, 10);
  return claim.status === "approved" && canApprove(claim.approvedBy) &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today));
}

function approved(wording: string, surface = "/privacy", source = surface === "/privacy" ? "components/TrustNotes.tsx" : "lib/offer.ts") {
  const matches = claims.filter(c => c.owner === "KW-TRUST-B" && c.wording === wording);
  return matches.length === 1 && confirmed(matches[0]) &&
    matches[0].sources.includes(source) && matches[0].surfaces.includes(surface);
}

const answers = "Leaving this page can clear answers you have not kept. To keep them, tick “Keep my answers on this device” first.";
/** The free plan's answers live in the open page, so leaving it to sign in or pay loses them unless they are kept. */
export function KeepAnswersNote() {
  if (!approved(answers, "/plan", "components/TrustNotes.tsx")) return null;
  return <p className="fine" data-keep-note>{answers}</p>;
}

const replaces = "If you have already chosen to keep answers, changes are saved too. Loading an answers file replaces the answers saved here. The answers you load are temporary until you tick the box again. Download your old answers first if you want to keep them.";
/** Beside Load my answers, because loading a file removes answers kept earlier (outside check A16, J01-16). */
export function LoadAnswersNote() {
  if (!approved(replaces, "/plan", "components/TrustNotes.tsx")) return null;
  return <p className="fine" data-load-note>{replaces}</p>;
}

type BuySurface = "/" | "/pricing" | "/plan" | "/library" | "/what-you-get" | "/how-it-works" | "/checkout/system";

export function PurchaseNotes({ surface }: { surface: BuySurface }) {
  if (!salesShown() || isPreviewSite() || !servedPath(surface)) return null;
  const { stripe, renewal, refund } = purchaseCopy;
  const billing = approved(stripe, surface) && stripeConfig();
  // Checkout already gives the full key information and terms. Pricing has the dated renewal and paymentTerms.
  const terms = surface !== "/checkout/system" && approved(renewal, surface) && approved(refund, surface);
  return <>
    {terms && <p className="fine" data-kw-buy>
      {surface !== "/pricing" && `${renewal} ${refund} `}
      <Link href="/terms#cancelling">Cancellation and refund terms</Link>
    </p>}
    {billing && liveCheckoutAllowed(billing.mode) && <p className="fine" data-kw-buy>{stripe}</p>}
  </>;
}

// Register-only line for the companion About page (CLM-868, Ben said yes on 19 Dec 2026).
// FRM SYSTEMS LTD is registered in England and Wales.
const ico = "Registered with the ICO, reference";
export function icoRegistration(existing: string, legalName: string = company.legalName) {
  const ref = company.icoRef?.trim();
  const today = new Date().toISOString().slice(0, 10);
  // Out of date, the line goes, and the notice returns to Draft with it.
  if (!ref || today < company.icoFrom || today > company.icoUntil || company.legalName !== legalName.toUpperCase() || !/^Z[A-Z]?\d{6,7}$/.test(ref) || !approved(ico) ||
      (existing !== "to be confirmed" && existing !== ref)) return null;
  return <p><a href={`https://ico.org.uk/ESDWebPages/Entry/${ref}`} rel="noopener noreferrer">{ico} {ref}</a></p>;
}

const visits = "We use your internet address, the page you visit and the time to run the site.";
const account = "If you have an account, we keep your email address and sign-in details.";
const payments = "If you pay for membership, we keep a record of your payments.";
const device = "Your first-phone answers and plan stay on your device.";
const phone = "The first-phone questions never ask for child names or screenshots.";
const storage = "We never save either in your first-phone plan.";
const ads = "We do not show ads.";
const sale = "We do not sell your data.";

export function PrivacySummary({ accounts, membership }: { accounts: boolean; membership: boolean }) {
  const lines = [
    visits,
    accounts && account,
    membership && payments,
    claims.some(c => c.id === "CLM-001" && confirmed(c)) && device,
    claims.some(c => c.id === "CLM-002" && confirmed(c)) && phone,
    ads,
    sale,
  ].filter((line): line is string => !!line && approved(line));
  if (!lines.length) return null;
  return <section className="card">
    <h2>Privacy at a glance</h2>
    <ul>
      {lines.map(line => <li key={line}>
        {line}{line === phone && approved(storage) && ` ${storage}`}
      </li>)}
    </ul>
  </section>;
}
