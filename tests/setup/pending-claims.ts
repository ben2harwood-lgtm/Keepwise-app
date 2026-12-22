import { readFileSync } from "node:fs";
import { join } from "node:path";
import { slimClaim } from "../../scripts/generate-claims-slim.mjs";

type Claim = { id: string };

/** Every register claim, slimmed, pending ones included. The slim file itself holds approved claims only. */
export function registerClaims() {
  const register = JSON.parse(readFileSync(join(process.cwd(), "content/claims/register.json"), "utf8"));
  return (register.claims as Claim[]).map(slimClaim);
}

/**
 * Adds the register's unapproved claims to the imported slim array, in place, so a test can flip one to approved
 * and prove its gate. Production never sees these entries.
 */
export function addPendingClaims<T>(claims: T[]): T[] {
  const have = new Set(claims.map(c => (c as Claim).id));
  for (const c of registerClaims()) if (!have.has(c.id)) claims.push(c as T);
  return claims;
}
