/**
 * Publish enactment (Spec 1c). Composes the pure decision (`publish.ts`) with
 * the frontmatter patch and the immutable log row, then — and only then —
 * writes to disk. Split in two on purpose:
 *   - `computePublish` / `computeWithdraw` are PURE (block + raw file in, new
 *     file text + log row out) so every transition is unit-testable without
 *     touching a real block.
 *   - `enactPublish` / `enactWithdraw` are the thin FS wrappers the local desk
 *     calls. They never run unless the caller has already passed the
 *     local-only gate (see app/admin) — nothing here is safe on a read-only
 *     serverless filesystem, and publishing is a local editorial act.
 */

import fs from "node:fs";
import { lintText } from "../content-lint.mjs";
import { loadBlock } from "./registry";
import { type Block } from "./schema";
import {
  type PublishDecision,
  type PublishRequest,
  type WithdrawDecision,
  type WithdrawRequest,
  planPublish,
  planWithdraw,
} from "./publish";
import { patchFrontmatter } from "./frontmatter";
import {
  type PublishLogRow,
  appendPublishLog,
  buildLogRow,
} from "./publish-log";

let ALLOW: { file: string; phrase: string }[] = [];
try {
  ALLOW = JSON.parse(fs.readFileSync("content-lint.allow.json", "utf8")).allow;
} catch {
  ALLOW = [];
}

function lintCount(block: Block): number {
  return lintText(block.body, { filePath: `blocks/${block.id}.mdx`, allow: ALLOW }).length;
}

export interface ComputedPublish {
  decision: PublishDecision;
  /** The new file text to write (present iff decision.ok). */
  newRaw?: string;
  logRow?: PublishLogRow;
}

/** Pure: decide + produce the patched file text and the log row. */
export function computePublish(
  block: Block,
  raw: string,
  req: PublishRequest & { at?: string },
): ComputedPublish {
  const decision = planPublish(block, req, { lintViolations: lintCount(block) });
  if (!decision.ok || !decision.nextMeta) return { decision };

  const next = decision.nextMeta;
  const newRaw = patchFrontmatter(raw, {
    status: "published",
    version: next.version,
    publishedBy: next.publishedBy,
    checkedBy: next.checkedBy,
    publishedAt: next.publishedAt,
    reviewBy: next.reviewBy,
  });
  // Hash the PUBLISHED file (newRaw), not the draft — the log row must pin the
  // frontmatter that actually shipped (publishedBy/checkedBy/reviewBy), so a
  // later edit to any of those is detectable.
  const logRow = buildLogRow("publish", block, newRaw, {
    author: next.publishedBy ?? req.author,
    checker: next.checkedBy,
    reviewBy: next.reviewBy,
    at: req.at ?? new Date().toISOString(),
    version: next.version,
  });
  return { decision, newRaw, logRow };
}

export interface ComputedWithdraw {
  decision: WithdrawDecision;
  newRaw?: string;
  logRow?: PublishLogRow;
}

/** Pure: decide + produce the patched file text and the log row for a withdrawal. */
export function computeWithdraw(
  block: Block,
  raw: string,
  req: WithdrawRequest & { at?: string },
): ComputedWithdraw {
  const decision = planWithdraw(block, req);
  if (!decision.ok || !decision.nextMeta) return { decision };
  const newRaw = patchFrontmatter(raw, { status: "withdrawn" });
  const logRow = buildLogRow("withdraw", block, raw, {
    author: req.author,
    checker: block.checkedBy,
    reviewBy: block.reviewBy,
    at: req.at ?? new Date().toISOString(),
    version: block.version,
  });
  return { decision, newRaw, logRow };
}

/** FS wrapper: publish a block by id. Writes the file and appends the log. */
export function enactPublish(
  id: string,
  req: PublishRequest & { at?: string },
): PublishDecision {
  const loaded = loadBlock(id);
  if (!loaded) return { ok: false, errors: [`${id}: no such block file`], warnings: [], isHighRisk: false, requiresSecondReviewer: false };
  const { decision, newRaw, logRow } = computePublish(loaded.block, loaded.raw, req);
  if (decision.ok && newRaw && logRow) {
    // Append the accountability row FIRST: the dangerous torn state is a
    // published-but-unlogged block (ships with no record). Appending first
    // means the file only turns "published" after its record exists — a failed
    // write leaves a draft (safe), never an unaccounted published block.
    appendPublishLog(logRow);
    fs.writeFileSync(loaded.file, newRaw, "utf8");
  }
  return decision;
}

/** FS wrapper: withdraw a block by id. Writes the file and appends the log. */
export function enactWithdraw(
  id: string,
  req: WithdrawRequest & { at?: string },
): WithdrawDecision {
  const loaded = loadBlock(id);
  if (!loaded) return { ok: false, errors: [`${id}: no such block file`] };
  const { decision, newRaw, logRow } = computeWithdraw(loaded.block, loaded.raw, req);
  if (decision.ok && newRaw && logRow) {
    appendPublishLog(logRow);
    fs.writeFileSync(loaded.file, newRaw, "utf8");
  }
  return decision;
}
