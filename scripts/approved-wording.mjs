#!/usr/bin/env node
/**
 * Ties each approval to the exact words that Ben or Astra approved. content/claims/approved-wording.json holds a fingerprint of
 * every approved claim: its words, pages and scope, who approved it and when, and whether Ben must read it. If any of
 * them changes and the approval stays, or two branches merge one's new wording with the other's approval, the
 * fingerprint no longer fits and claims-check.mjs fails. Approvals recorded before 28 December 2026 cover the words
 * alone. They stand only as Ben's.
 *
 * After the exact words now in the register are approved, record them by id:
 *     node scripts/approved-wording.mjs CLM-1234 CLM-1235
 * There is no way to record everything at once, so a changed line can't be waved through with the rest.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(`../content/claims/${path}`, import.meta.url));
const read = (path) => JSON.parse(readFileSync(at(path), "utf8"));
export const approvedWording = () => read("approved-wording.json");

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

/** Every string a claim lets a page show. */
export const claimText = ({ wording, lines = [], fixedParts = [], scenes = [], copy = [] }) => [wording, ...lines, ...fixedParts, ...scenes, ...copy];

/** Covers everything a claim lets a page show, so a change to any of it needs a new approval. */
export const fingerprint = ({ wording, lines = [], fixedParts = [], scenes = [], copy, courseCopyFile }) =>
  createHash("sha256").update(JSON.stringify([wording, lines, fixedParts, scenes, ...(copy ? [copy] : []),
    ...(courseCopyFile ? [readFileSync(new URL(`../${courseCopyFile}`, import.meta.url), "utf8")] : [])])).digest("hex").slice(0, 16);

/** One whole approval, so that no part of it can come from another (Astra roll-64 J01-4). */
export const approval = (claim) => createHash("sha256").update(JSON.stringify([fingerprint(claim), claim.approvedBy ?? null, claim.approvedOn ?? null, claim.reader ?? null,
  claim.surfaces ?? null, claim.scope ?? null])).digest("hex").slice(0, 32);

const stands = (claim, recorded) => recorded === approval(claim) || (claim.approvedBy === "Ben" && claim.reader === undefined && recorded === fingerprint(claim));

export function approvedWordingProblems({ claims }, recorded) {
  return claims.filter((claim) => claim.status === "approved" && !stands(claim, recorded[claim.id])).map(({ id }) =>
    `${id}: ${recorded[id] ? "the wording, its pages, its scope or who approved it changed after it was approved. Set it back to pending-ben" : "no record of the exact words that were approved"}. ` +
    `Once these exact words are approved, run: node scripts/approved-wording.mjs ${id}`);
}

export function record({ claims }, recorded, ids) {
  const next = { ...recorded };
  for (const id of ids) {
    const claim = claims.find((one) => one.id === id);
    if (claim?.status !== "approved") throw new Error(`${id} is not approved in the register`);
    next[id] = approval(claim);
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ids = process.argv.slice(2);
  if (!ids.length) throw new Error("Name each claim, such as CLM-1234");
  writeFileSync(at("approved-wording.json"), `${JSON.stringify(record(read("register.json"), approvedWording(), ids), null, 2)}\n`);
  console.log(`Recorded the approved wording of ${ids.join(", ")}.`);
}
