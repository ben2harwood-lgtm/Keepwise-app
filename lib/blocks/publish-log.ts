/**
 * The immutable block publish log (Spec 1c AC2 / 101).
 *
 * An append-only JSONL file at the repo root. Every publish and withdrawal
 * appends exactly one row and NOTHING is ever updated or deleted — the file's
 * git history plus `verifyPublishLog()` are the enforcement. This is the
 * ASA/CAP 3.7 authorship record: for any block a customer was ever shown, the
 * log says who published it, who checked it, when, against what content hash,
 * and when it was due for re-review.
 */

import fs from "node:fs";
import path from "node:path";
import type { Block } from "./schema";
import { contentHash } from "./publish";

export const PUBLISH_LOG_PATH = path.join(process.cwd(), "block_publish_log.jsonl");

export interface PublishLogRow {
  event: "publish" | "withdraw";
  blockId: string;
  version: number;
  /** sha256 of the block body at publish time. */
  contentHash: string;
  /** The block's own source-of-truth file (repo-relative). */
  file: string;
  /** sha256 of the whole file at publish time (frontmatter + body). */
  fileHash: string;
  author: string;
  checker: string | null;
  sources: string[];
  reviewBy: string | null;
  /** ISO timestamp of the publish/withdraw event. */
  at: string;
}

export function readPublishLog(): PublishLogRow[] {
  if (!fs.existsSync(PUBLISH_LOG_PATH)) return [];
  return fs
    .readFileSync(PUBLISH_LOG_PATH, "utf8")
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as PublishLogRow);
}

export function appendPublishLog(row: PublishLogRow, logPath: string = PUBLISH_LOG_PATH): void {
  fs.appendFileSync(logPath, JSON.stringify(row) + "\n", "utf8");
}

/** Build a publish/withdraw log row for a block and its raw file contents. */
export function buildLogRow(
  event: PublishLogRow["event"],
  block: Block,
  rawFile: string,
  fields: { author: string; checker: string | null; reviewBy: string | null; at: string; version?: number },
): PublishLogRow {
  return {
    event,
    blockId: block.id,
    version: fields.version ?? block.version,
    contentHash: contentHash(block.body),
    file: path.relative(process.cwd(), blockFilePath(block.id)),
    fileHash: contentHash(rawFile),
    author: fields.author,
    checker: fields.checker,
    sources: block.sources,
    reviewBy: fields.reviewBy,
    at: fields.at,
  };
}

/** Repo-relative → absolute path of a block file. Blocks live in `blocks/<class>/<id>.mdx`. */
export function blockFilePath(id: string): string {
  const cls = id.split(".")[0];
  return path.join(process.cwd(), "blocks", cls, `${id}.mdx`);
}

/** The most recent log row per block id (publish or withdraw). */
export function latestByBlock(rows: PublishLogRow[]): Map<string, PublishLogRow> {
  const out = new Map<string, PublishLogRow>();
  for (const r of rows) out.set(r.blockId, r); // rows are append-order = chronological
  return out;
}

/**
 * Consistency check for the content-health gate: every currently-published
 * block must have a latest log row that is a `publish` with a matching content
 * hash and version. Returns human-readable problems (empty = consistent).
 */
export function verifyPublishLog(blocks: Block[], rows: PublishLogRow[]): string[] {
  const errors: string[] = [];
  const latest = latestByBlock(rows);
  for (const b of blocks) {
    if (b.status !== "published") continue;
    const row = latest.get(b.id);
    if (!row) {
      errors.push(`${b.id}: published on disk but has no publish-log row`);
      continue;
    }
    if (row.event !== "publish") {
      errors.push(`${b.id}: published on disk but its latest log event is "${row.event}"`);
    }
    if (row.version !== b.version) {
      errors.push(`${b.id}: log version ${row.version} ≠ file version ${b.version}`);
    }
    if (row.contentHash !== contentHash(b.body)) {
      errors.push(`${b.id}: published body has changed since its publish-log row (hash mismatch)`);
    }
    // Whole-file integrity: the row's fileHash pins the FRONTMATTER too, so a
    // silent edit to publishedBy/checkedBy/reviewBy (e.g. defeating the
    // second-reviewer or staleness gate) is caught even though the body is
    // unchanged.
    try {
      const raw = fs.readFileSync(blockFilePath(b.id), "utf8");
      if (contentHash(raw) !== row.fileHash) {
        errors.push(`${b.id}: file has changed since its publish-log row (frontmatter or body edited after publish)`);
      }
    } catch {
      errors.push(`${b.id}: cannot read block file to verify against its publish-log row`);
    }
  }
  return errors;
}
