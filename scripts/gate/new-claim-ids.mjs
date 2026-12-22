#!/usr/bin/env node
/**
 * New claim ids carry the number of the pull request that adds them, such as CLM-384-001. Two branches can then never
 * pick the same one. Plain numbers (CLM-1234) stay valid once they are on `ultimate`. A new plain number passes
 * only if it was in use, or set aside for a thread, on 22 December 2026 (content/claims/plain-claim-ids.json).
 *     node scripts/gate/new-claim-ids.mjs --base origin/ultimate --pr <number>
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../../", import.meta.url));
const REGISTER = "content/claims/register.json";
const read = (path) => JSON.parse(readFileSync(root + path, "utf8"));

/** @returns {string[]} problems. `plain` is a list of [first, last] number ranges. */
export function newIdProblems({ head, base, plain, pr }) {
  const known = new Set(base.claims.map(({ id }) => id));
  return head.claims.map(({ id }) => id).filter((id) => !known.has(id)).flatMap((id) => {
    // claims-check.mjs checks the shape. Another pull request's number is fine, because branches get joined.
    if (/^CLM-\d+-/.test(id)) return [];
    const first = id.slice(4);
    if (plain.some(([from, to]) => from <= Number(first) && Number(first) <= to)) return [];
    return [`${id}: a new claim id carries its pull request's number, such as CLM-${pr}-001`];
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { base: { type: "string" }, pr: { type: "string" } } });
  if (!values.base || !Number(values.pr)) throw new Error("Give --base <commit> and --pr <number>");
  const show = (ref) => JSON.parse(execFileSync("git", ["show", `${ref}:${REGISTER}`], { cwd: root, maxBuffer: 1 << 28, encoding: "utf8" }));
  const problems = newIdProblems({ head: read(REGISTER), base: show(values.base), plain: read("content/claims/plain-claim-ids.json").ranges, pr: Number(values.pr) });
  if (problems.length) {
    console.error(`New claim ids FAILED:\n${problems.map((p) => `  ✖ ${p}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log("✓ New claim ids passed.");
}
