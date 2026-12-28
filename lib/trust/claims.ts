import { claims } from "./claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { servedPath } from "../release";
import { canApprove, claimHoldsPlace } from "./approver.mjs";

function signedOff(claim: typeof claims[number]) {
  const today = new Date().toISOString().slice(0, 10);
  return claim.status === "approved" && canApprove(claim.approvedBy) &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    claim.complete && !claimHoldsPlace(claim);
}

// A register edit alone must never substitute new copy into the existing trust page.
export function trustPageClaim(id: string, wording: string) {
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0];
  return matches.length === 1 && signedOff(claim) &&
    claim.sources?.includes("app/trust/page.tsx") && claim.surfaces?.includes("/trust") &&
    claim.wording === wording;
}

// One register entry, signed off and in date. For lines whose claim lives outside the trust page source.
export function claimSignedOff(id: string) {
  const matches = claims.filter(c => c.id === id);
  return matches.length === 1 && signedOff(matches[0]);
}

// /trust is already live. Its additions follow the narrower /about release gate.
export function trustClaim(wording: string, surface: string) {
  if (!servedPath("/about")) return false;
  const matches = claims.filter(c => c.owner === "KW-TRUST-A" && c.wording === wording);
  return matches.length === 1 && signedOff(matches[0]) && matches[0].surfaces?.includes(surface);
}

/** One claim found by its owner, signed off for exactly these words. Any edit to the words closes it until it is
 *  approved again. `by` names the one person whose approval counts, where that isn't everyone who can approve. */
export function claimCovers(owner: string, wording: string, lines: readonly string[], by?: "Ben") {
  const matches = claims.filter(c => c.owner === owner);
  return matches.length === 1 && signedOff(matches[0]) && (!by || matches[0].approvedBy === by) && matches[0].wording === wording &&
    JSON.stringify(matches[0].lines) === JSON.stringify(lines);
}

// Guide date labels follow the guide template's own release path, not the closed /about gate (Astra round 6, B4).
// Only a signed KW-TRUST-A claim for the guide template surface can show them, and only on a served guide.
export function guideTemplateClaim(wording: string, slug: string) {
  if (!servedPath(`/guides/${slug}`)) return false;
  const matches = claims.filter(c => c.owner === "KW-TRUST-A" && c.wording === wording);
  return matches.length === 1 && signedOff(matches[0]) &&
    matches[0].sources?.includes("components/guides/GuidePage.tsx") && matches[0].surfaces?.includes("/guides/[slug]");
}

/**
 * A line a shared page template prints on every page it renders, such as the urgent-help link at the top of each
 * guide (Astra round 6, S5). It shows only once Ben has signed off one KW-TRUST-A claim with this exact wording,
 * sourced to that template and listing that route pattern among its surfaces.
 */
export function templateClaim(wording: string, source: string, surface: string) {
  const matches = claims.filter(c => c.owner === "KW-TRUST-A" && c.wording === wording);
  return matches.length === 1 && signedOff(matches[0]) &&
    !!matches[0].sources?.includes(source) && !!matches[0].surfaces?.includes(surface);
}

/**
 * A sentence of the guide check rule (lib/trust/check-rule.ts), shown on `surface` only once Ben has signed off its
 * claim, with exactly these words, sourced to the rule file and listing that surface.
 */
export function checkRuleClaim(id: string, wording: string, surface: string) {
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0];
  return matches.length === 1 && signedOff(claim) && claim.wording === wording &&
    !!claim.sources?.includes("lib/trust/check-rule.ts") && !!claim.surfaces?.includes(surface);
}
