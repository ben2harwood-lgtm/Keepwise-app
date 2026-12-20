import { claims } from "../../content/claims/register.json";
import { validDay } from "../../contracts/primitives";
import { servedPath } from "../release";

function signedOff(claim: typeof claims[number]) {
  const today = new Date().toISOString().slice(0, 10);
  return claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    [claim.evidence, claim.scope, claim.owner, claim.withdrawWhen].every(s => s?.trim().length >= 3);
}

// A register edit alone must never substitute new copy into the existing trust page.
export function trustPageClaim(id: string, wording: string) {
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0];
  return matches.length === 1 && signedOff(claim) &&
    claim.sources?.includes("app/trust/page.tsx") && claim.surfaces?.includes("/trust") &&
    claim.wording === wording;
}

// /trust is already live. Its additions follow the narrower /about release gate.
export function trustClaim(wording: string, surface: string) {
  if (!servedPath("/about")) return false;
  const matches = claims.filter(c => c.owner === "KW-TRUST-A" && c.wording === wording);
  return matches.length === 1 && signedOff(matches[0]) && matches[0].surfaces?.includes(surface);
}

// Guide date labels follow the guide template's own release path, not the closed /about gate (Astra round 6, B4).
// Only a signed KW-TRUST-A claim for the guide template surface can show them, and only on a served guide.
export function guideTemplateClaim(wording: string, slug: string) {
  if (!servedPath(`/guides/${slug}`)) return false;
  const matches = claims.filter(c => c.owner === "KW-TRUST-A" && c.wording === wording);
  return matches.length === 1 && signedOff(matches[0]) &&
    matches[0].sources?.includes("components/guides/GuidePage.tsx") && matches[0].surfaces?.includes("/guides/[slug]");
}
