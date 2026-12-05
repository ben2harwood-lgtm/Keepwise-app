/**
 * Publish safety core (Spec 1c — publish admin + reviewer workflow).
 *
 * This module is the gate between a draft block and a customer-deliverable one.
 * It is PURE: no filesystem, no dates-from-nowhere, no side effects — every
 * input (the block, who is publishing, the timestamp, the lint result) is
 * passed in, so the whole decision is unit-testable and deterministic. The
 * filesystem enactment lives in `enact.ts`; the append-only record in
 * `publish-log.ts`. Nothing here writes anything.
 *
 * The load-bearing rules (100 §4.1 / 101 Spec 1c admin-security):
 *  - Only a lint-clean block that `validateBlock` accepts as published may go.
 *  - HIGH-RISK blocks (sextortion, grooming, self-harm, coercion, fake/AI
 *    images) require a SECOND reviewer distinct from the author, plus an
 *    explicit confirmation — never a one-click publish.
 *  - Publishing stamps a named `publishedBy`/`checkedBy`/`publishedAt`; the
 *    engine can only ever select `status:"published"` blocks, so this stamp IS
 *    the ASA/CAP 3.7 authorship record.
 */

import { createHash } from "node:crypto";
import { type Block, type BlockMeta, isHighRisk, validateBlock } from "./schema";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// The high-risk classifier is a schema-level safety property (it also gates
// loading and selection). Re-exported here so publish-desk callers have one
// import site.
export { HIGH_RISK_MARKERS, isHighRisk } from "./schema";

/** The content hash that ties a publish-log row to the exact body shipped.
 *  Same algorithm the assembly log uses, so the two records reconcile. */
export function contentHash(body: string): string {
  return createHash("sha256").update(body, "utf8").digest("hex");
}

export interface PublishRequest {
  /** Named human taking editorial responsibility (goes to `publishedBy`). */
  author: string;
  /** Named checker (goes to `checkedBy`). Required, and for high-risk blocks
   *  MUST differ from the author. */
  checker?: string | null;
  /** ISO date (YYYY-MM-DD) to stamp as `publishedAt`. */
  publishedAt: string;
  /** Optional override of the block's `reviewBy`; otherwise the block's own. */
  reviewBy?: string | null;
  /** Must be explicitly true to publish a high-risk block. */
  confirmHighRisk?: boolean;
}

export interface PublishDecision {
  ok: boolean;
  /** Blocking problems — publish only proceeds when this is empty. */
  errors: string[];
  /** Non-blocking notes (e.g. author === checker on a low-risk block). */
  warnings: string[];
  isHighRisk: boolean;
  requiresSecondReviewer: boolean;
  /** The metadata the file would carry after publish (present iff `ok`). */
  nextMeta?: BlockMeta;
}

/**
 * Decide whether `block` may be published under `req`. Pure. `lintViolations`
 * is the caller's lint result for the block body (0 = clean) — the core stays
 * FS-free, so the desk/CLI runs the lint and hands the count in.
 */
export function planPublish(
  block: Block,
  req: PublishRequest,
  opts: { lintViolations?: number } = {},
): PublishDecision {
  const errors: string[] = [];
  const warnings: string[] = [];
  const highRisk = isHighRisk(block, block.body);

  if (block.status === "published") {
    errors.push(`${block.id}: already published (withdraw first to re-publish)`);
  } else if (block.status !== "draft" && block.status !== "withdrawn") {
    errors.push(`${block.id}: only a draft or withdrawn block can be published`);
  }

  const author = (req.author ?? "").trim();
  if (!author) errors.push(`${block.id}: an author (publishedBy) is required`);

  const checker = (req.checker ?? "").trim();
  if (!checker) {
    errors.push(`${block.id}: a checker (checkedBy) is required`);
  } else if (highRisk && checker.toLowerCase() === author.toLowerCase()) {
    errors.push(
      `${block.id}: HIGH-RISK block — the checker must be a second person, not the author (${author})`,
    );
  } else if (!highRisk && checker.toLowerCase() === author.toLowerCase()) {
    warnings.push(`${block.id}: author and checker are the same person`);
  }

  if (highRisk && req.confirmHighRisk !== true) {
    errors.push(
      `${block.id}: HIGH-RISK block — explicit confirmation (confirmHighRisk) is required to publish`,
    );
  }

  if (!ISO_DATE_RE.test(req.publishedAt ?? "")) {
    errors.push(`${block.id}: publishedAt must be an ISO date (YYYY-MM-DD)`);
  }

  const reviewBy = (req.reviewBy ?? block.reviewBy ?? "").trim();
  if (!ISO_DATE_RE.test(reviewBy)) {
    errors.push(`${block.id}: a future reviewBy date (YYYY-MM-DD) is required`);
  } else if (reviewBy <= req.publishedAt) {
    errors.push(`${block.id}: reviewBy (${reviewBy}) must be after publishedAt (${req.publishedAt})`);
  }

  const lintViolations = opts.lintViolations ?? 0;
  if (lintViolations > 0) {
    errors.push(`${block.id}: body has ${lintViolations} content-lint violation(s) — fix before publishing`);
  }

  // Re-publishing a withdrawn block bumps the version; a fresh publish keeps it.
  const nextVersion = block.status === "withdrawn" ? block.version + 1 : block.version;

  const nextMeta: BlockMeta = {
    ...blockMeta(block),
    status: "published",
    version: nextVersion,
    publishedBy: author || null,
    checkedBy: checker || null,
    publishedAt: ISO_DATE_RE.test(req.publishedAt ?? "") ? req.publishedAt : null,
    reviewBy: ISO_DATE_RE.test(reviewBy) ? reviewBy : null,
  };

  // Final structural gate: the published metadata must itself be valid.
  const structural = validateBlock(nextMeta, block.body);
  errors.push(...structural);

  const ok = errors.length === 0;
  return {
    ok,
    errors,
    warnings,
    isHighRisk: highRisk,
    requiresSecondReviewer: highRisk,
    nextMeta: ok ? nextMeta : undefined,
  };
}

export interface WithdrawRequest {
  /** Named human withdrawing the block. */
  author: string;
  reason?: string;
}

export interface WithdrawDecision {
  ok: boolean;
  errors: string[];
  nextMeta?: BlockMeta;
}

/** Decide whether `block` may be withdrawn. Draft or published → withdrawn. */
export function planWithdraw(block: Block, req: WithdrawRequest): WithdrawDecision {
  const errors: string[] = [];
  if (block.status === "withdrawn") errors.push(`${block.id}: already withdrawn`);
  if (!(req.author ?? "").trim()) errors.push(`${block.id}: an author is required to withdraw`);
  const ok = errors.length === 0;
  return {
    ok,
    errors,
    nextMeta: ok ? { ...blockMeta(block), status: "withdrawn" } : undefined,
  };
}

/** Strip the body off a Block, leaving just the metadata. */
function blockMeta(block: Block): BlockMeta {
  const { body: _body, ...meta } = block;
  return meta;
}
