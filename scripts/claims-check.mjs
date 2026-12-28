#!/usr/bin/env node
/**
 * FIN-CLAIMS check (KW148). Validates content/claims/register.json: every claim has wording, evidence, scope,
 * owner, permission and a withdrawal trigger; approved claims name Ben, or Astra with proof
 * of the check (astra-approval.mjs), and a date; the wording still appears
 * in each listed source file (so the register can't drift from the copy); expired claims fail.
 * Exit 1 on any problem. Separate from scripts/content-lint.mjs (FIN-CONTENT's file).
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { heldClaims } from "../lib/held-claims.ts";
import { canApprove } from "../lib/trust/approver.mjs";
import { audienceReviewProblems, realDay } from "./age-group-review.mjs";
import { astraProblems } from "./astra-approval.mjs";
import { approvedWording, approvedWordingProblems, claimText } from "./approved-wording.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUSES = new Set(["pending-ben", "approved", "withdrawn"]);
const KINDS = new Set(["privacy", "boundary", "sources", "access", "testing", "comparison", "outcome"]);

/**
 * JSON.parse keeps only the last of two fields with one name, so a bad merge can fold two claims into one and lose the
 * first without a word. This reads the text itself. @returns {string[]} problems
 */
export function repeatedFields(text) {
  const problems = [];
  const open = [];
  for (const { 0: token, 1: string, index } of text.matchAll(/("(?:[^"\\]|\\.)*")(?:\s*:)?|[{}]/g)) {
    if (token === "{") open.push(new Set());
    else if (token === "}") open.pop();
    else if (token.endsWith(":")) {
      const fields = open.at(-1);
      const field = JSON.parse(string); // "stat\u0075s" is status.
      if (fields.has(field)) problems.push(`line ${text.slice(0, index).split("\n").length}: "${field}" appears twice in one claim. Two claims may have been joined by a merge`);
      fields.add(field);
    }
  }
  return problems;
}

/**
 * @param {any} register
 * @param {{ root?: string, today?: string, before?: Record<string, { words: string, surfaces: string[], scope: string }> }} [options] "before" stands in for docs/astra-before.json in tests.
 * @returns {string[]} problems
 */
export function checkRegister(register, { root = ROOT, today = new Date().toISOString().slice(0, 10), before } = {}) {
  const problems = [];
  const ids = new Set();
  const files = new Map();
  if (!Array.isArray(register?.claims)) return ["register.claims must be an array"];
  for (const c of register.claims) {
    const at = c?.id ?? "(no id)";
    if (!/^CLM-(?:\d{3}|[1-9]\d{3}|[1-9]\d{2,4}-\d{3})$/.test(c?.id ?? "")) problems.push(`${at}: id must look like CLM-001, CLM-1000 or, for a new claim, CLM-384-001 with its pull request number`);
    if (ids.has(c.id)) problems.push(`${at}: duplicate id`);
    ids.add(c.id);
    for (const field of ["wording", "evidence", "scope", "owner", "withdrawWhen"]) {
      if (typeof c[field] !== "string" || c[field].trim().length < 3) problems.push(`${at}: ${field} is required`);
    }
    if (!KINDS.has(c.kind)) problems.push(`${at}: kind must be one of ${[...KINDS].join(", ")}`);
    if (!STATUSES.has(c.status)) problems.push(`${at}: status must be one of ${[...STATUSES].join(", ")}`);
    if (c.status === "approved") {
      const fields = [...claimText(c), c.scope, c.owner, c.sources, c.surfaces].flat();
      if (c.kind === "testing" || c.kind === "outcome") fields.push(c.evidence, ...Object.values(c.testing ?? {}));
      for (const area of heldClaims("register", ...fields)) {
        const why = audienceReviewProblems(area, c, { root, today, files });
        if (why.length) problems.push(`${at}: ${area} claims are held pending audience-specific checks and an approval (${why.join("; ")})`);
      }
    }
    // Before the choice of who approved it, so a line Astra failed is caught on either route.
    if (c.status === "approved") problems.push(...astraProblems(c, { root, today, files, before }).map((problem) => `${at}: Astra's check: ${problem}`));
    if (c.status === "approved" && (!canApprove(c.approvedBy) || !realDay(c.approvedOn) || c.approvedOn > today)) {
      problems.push(`${at}: an approved claim needs approvedBy "Ben" or "Astra", and approvedOn YYYY-MM-DD`);
    }
    if (c.status !== "approved" && ["astraReview", "approvedAt"].some((field) => c[field] !== undefined)) problems.push(`${at}: only an approved claim names astraReview or approvedAt`);
    if (["benOverrules", "overruledOn", "overruledAt"].some((field) => c[field] !== undefined)) problems.push(`${at}: a line Astra failed can't be overruled here. Change the words, or send them again`);
    if (c.reader !== undefined && !["Ben", "ordinary"].includes(c.reader)) problems.push(`${at}: reader can only be "Ben" or "ordinary"`);
    if (c.reader === "ordinary" ? typeof c.readerBy !== "string" || c.readerBy.trim().length < 3 : c.readerBy !== undefined) problems.push(`${at}: "reader": "ordinary" needs "readerBy", the name of who read the line and decided, and nothing else has it`);
    if (c.endsOn !== undefined && !realDay(c.endsOn)) problems.push(`${at}: endsOn must be a real day`);
    if (c.status !== "approved" && (c.approvedBy || c.approvedOn)) problems.push(`${at}: only an approved claim records an approval`);
    if (c.kind === "testing" && !(c.testing && ["build", "participants", "task", "result"].every((k) => c.testing[k]))) {
      problems.push(`${at}: a testing claim records build, participants, task and result`);
    }
    if (c.endsOn && c.status === "approved" && c.endsOn < today) problems.push(`${at}: expired on ${c.endsOn}; withdraw or renew`);
    if (!Array.isArray(c.sources) || c.sources.length === 0) problems.push(`${at}: list at least one source file`);
    if (c.status !== "withdrawn") {
      for (const file of c.sources ?? []) {
        const path = join(root, file);
        if (!existsSync(path)) problems.push(`${at}: source ${file} does not exist`);
        else if (!readFileSync(path, "utf8").includes(c.wording)) problems.push(`${at}: wording no longer appears in ${file}`);
      }
    }
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const text = readFileSync(join(ROOT, "content/claims/register.json"), "utf8");
  const register = JSON.parse(text);
  const problems = [...repeatedFields(text), ...checkRegister(register), ...approvedWordingProblems(register, approvedWording())];
  if (problems.length) {
    console.error(`Claims register FAILED:\n${problems.map((p) => `  ✖ ${p}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    const pending = register.claims.filter((c) => c.status === "pending-ben").length;
    const astra = register.claims.filter((c) => c.approvedBy === "Astra").length;
    console.log(`✓ Claims register passed: ${register.claims.length} claims, ${pending} awaiting approval, ${astra} checked by Astra and not read by Ben.`);
  }
}
