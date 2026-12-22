// Writes lib/trust/claims-slim.generated.json from content/claims/register.json (the only source).
// Pages import the slim file so the full register, with its evidence notes, stays out of the server bundle.
// The file is gitignored and rebuilt by build, dev, test, typecheck and lint, so the two can never disagree.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

/** Fields the runtime gate reads. "complete" stands in for evidence, scope, owner and withdrawWhen being filled in. */
export function slimClaims(register) {
  const filled = (s) => typeof s === "string" && s.trim().length >= 3;
  return register.claims.map((c) => {
    const slim = {
      id: c.id,
      wording: c.wording,
      status: c.status,
      owner: c.owner,
      complete: [c.evidence, c.scope, c.owner, c.withdrawWhen].every(filled),
      sources: c.sources ?? [],
      surfaces: c.surfaces ?? [],
      // Only lib/research/library.ts reads lines, and only from approved claims.
      lines: c.status === "approved" ? c.lines ?? [] : [],
    };
    if (c.approvedBy !== undefined) slim.approvedBy = c.approvedBy;
    if (c.approvedOn !== undefined) slim.approvedOn = c.approvedOn;
    // Importers test `"endsOn" in claim`, so keep the key only when the register has it.
    if ("endsOn" in c) slim.endsOn = c.endsOn;
    return slim;
  });
}

export function generateClaimsSlim() {
  const register = JSON.parse(readFileSync(new URL("content/claims/register.json", root), "utf8"));
  const output = new URL("lib/trust/claims-slim.generated.json", root);
  const text = `${JSON.stringify({ claims: slimClaims(register) })}\n`;
  if (!existsSync(output) || readFileSync(output, "utf8") !== text) writeFileSync(output, text, "utf8");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) generateClaimsSlim();
