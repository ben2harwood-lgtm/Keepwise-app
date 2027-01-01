#!/usr/bin/env node
/**
 * Writes one job for Astra, with its claims copied from the register, in the only layout astra-approval.mjs takes:
 *     node scripts/astra-job.mjs F01 "Prices and buying" above.md CLM-1234 CLM-1235 > F01.sent.md
 * above.md holds what Astra needs to judge them: the sources, and the code around the words. docs/astra-answer.md, which says how to
 * answer, goes in by itself. It names claims by their
 * full id. End the title "(safety)" or "(teaching)" for course and Academy lines.
 *
 * To print the code that a reviewer's mark is tied to: node scripts/astra-job.mjs --codes CLM-1234 CLM-1235
 */
import { readFileSync } from "node:fs";
import { heldClaims } from "../lib/held-claims.ts";
import { claimText } from "./approved-wording.mjs";
import { astraJob, blockCode } from "./astra-approval.mjs";

const { claims } = JSON.parse(readFileSync(new URL("../content/claims/register.json", import.meta.url), "utf8"));
const find = (id) => { const claim = claims.find((one) => one.id === id); if (!claim) throw new Error(`${id} isn't in the register`); return claim; };
const args = process.argv.slice(2);
if (args[0] === "--codes") for (const id of args.slice(1)) console.log(`${id} ${blockCode(find(id))}`);
else {
  const [run, title, above, ...ids] = args;
  if (!ids.length) throw new Error('Give the run, its title, the file that goes above the claims, and the claims: F01 "Prices" above.md CLM-1234');
  // A pass from a job of neither kind would count for nothing once the line has its age-group review.
  const course = ids.map(find).find((c) => heldClaims("register", ...[...claimText(c), c.scope, c.owner, c.sources, c.surfaces].flat()).length);
  if (course && !/\((?:safety|teaching)\)$/.test(title)) throw new Error(`${course.id} is a course or Academy line: end the title "(safety)" or "(teaching)"`);
  process.stdout.write(astraJob(run, title, `${readFileSync(new URL("../docs/astra-answer.md", import.meta.url), "utf8")}\n${readFileSync(above, "utf8")}`, ids.map(find)));
}
