#!/usr/bin/env node
/**
 * FIN-CLAIMS check (KW148). Validates content/claims/register.json: every claim has wording, evidence, scope,
 * owner, permission and a withdrawal trigger; approved claims name Ben and a date; the wording still appears
 * in each listed source file (so the register can't drift from the copy); expired claims fail.
 * Exit 1 on any problem. Separate from scripts/content-lint.mjs (FIN-CONTENT's file).
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { heldClaims } from "../lib/held-claims.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUSES = new Set(["pending-ben", "approved", "withdrawn"]);
const KINDS = new Set(["privacy", "boundary", "sources", "access", "testing", "comparison", "outcome"]);

// A real calendar day: "2999-02-31" has the right shape but no such day (Astra round 6, B5).
export function realDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

/** @returns {string[]} problems */
export function checkRegister(register, { root = ROOT, today = new Date().toISOString().slice(0, 10) } = {}) {
  const problems = [];
  const ids = new Set();
  if (!Array.isArray(register?.claims)) return ["register.claims must be an array"];
  for (const c of register.claims) {
    const at = c?.id ?? "(no id)";
    if (!/^CLM-(?:\d{3}|[1-9]\d{3})$/.test(c?.id ?? "")) problems.push(`${at}: id must look like CLM-001 or CLM-1000`);
    if (ids.has(c.id)) problems.push(`${at}: duplicate id`);
    ids.add(c.id);
    for (const field of ["wording", "evidence", "scope", "owner", "withdrawWhen"]) {
      if (typeof c[field] !== "string" || c[field].trim().length < 3) problems.push(`${at}: ${field} is required`);
    }
    if (!KINDS.has(c.kind)) problems.push(`${at}: kind must be one of ${[...KINDS].join(", ")}`);
    if (!STATUSES.has(c.status)) problems.push(`${at}: status must be one of ${[...STATUSES].join(", ")}`);
    if (c.status === "approved") {
      const fields = [c.wording, c.scope, c.owner, c.sources, c.surfaces].flat();
      if (c.kind === "testing" || c.kind === "outcome") fields.push(c.evidence, ...Object.values(c.testing ?? {}));
      for (const area of heldClaims("register", ...fields)) {
        problems.push(`${at}: ${area} claims are held pending audience-specific checks and Ben's decision`);
      }
    }
    if (c.status === "approved" && (c.approvedBy !== "Ben" || !realDay(c.approvedOn))) {
      problems.push(`${at}: an approved claim needs approvedBy "Ben" and approvedOn as a real day (YYYY-MM-DD)`);
    } else if (c.status === "approved" && c.approvedOn > today) {
      problems.push(`${at}: approvedOn ${c.approvedOn} is in the future`);
    }
    if (c.endsOn !== undefined && !realDay(c.endsOn)) problems.push(`${at}: endsOn must be a real day (YYYY-MM-DD)`);
    if (c.status !== "approved" && (c.approvedBy || c.approvedOn)) problems.push(`${at}: only an approved claim records an approval`);
    if (c.kind === "testing" && !(c.testing && ["build", "participants", "task", "result"].every((k) => c.testing[k]))) {
      problems.push(`${at}: a testing claim records build, participants, task and result`);
    }
    if (c.endsOn && c.status === "approved" && c.endsOn < today) problems.push(`${at}: expired on ${c.endsOn}; withdraw or renew`);
    if (!Array.isArray(c.sources) || c.sources.length === 0) problems.push(`${at}: list at least one source file`);
    // "records" binds a research-library line to named records, so approving it for one card can't approve another.
    if (c.records !== undefined) {
      if (!Array.isArray(c.records) || c.records.length === 0) problems.push(`${at}: records must list at least one record id`);
      else if (c.status !== "withdrawn") {
        // A line the card template writes for each record (the check line, what the reviewer read) is sourced to the
        // template, lib/research/library.ts; its records then live in the record-bound library files (Astra round 6, B5).
        const recordFiles = (c.sources ?? []).includes("lib/research/library.ts")
          ? ["content/research/library/official-help.json", "content/research/library/answer-bank-studies.json"] : [];
        const texts = [...(c.sources ?? []), ...recordFiles].map((file) => join(root, file)).filter(existsSync).map((path) => readFileSync(path, "utf8"));
        for (const id of c.records) if (!texts.some((t) => t.includes(`"id": "${id}"`))) problems.push(`${at}: record ${id} is not in its source files`);
      }
    }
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
  const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
  const problems = checkRegister(register);
  if (problems.length) {
    console.error(`Claims register FAILED:\n${problems.map((p) => `  ✖ ${p}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    const pending = register.claims.filter((c) => c.status === "pending-ben").length;
    console.log(`✓ Claims register passed: ${register.claims.length} claims, ${pending} awaiting Ben's approval.`);
  }
}
