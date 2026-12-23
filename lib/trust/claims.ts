import { claims } from "./claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { servedPath } from "../release";
import { canApprove } from "./approver.mjs";

function signedOff(claim: typeof claims[number]) {
  const today = new Date().toISOString().slice(0, 10);
  return claim.status === "approved" && canApprove(claim.approvedBy) &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    claim.complete;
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

/** One claim found by its owner, signed off for exactly these words. Any edit to the words closes it until Ben approves again. */
export function claimCovers(owner: string, wording: string, lines: readonly string[]) {
  const matches = claims.filter(c => c.owner === owner);
  return matches.length === 1 && signedOff(matches[0]) && matches[0].wording === wording &&
    JSON.stringify(matches[0].lines) === JSON.stringify(lines);
}
