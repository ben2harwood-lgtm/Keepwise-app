import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "../frontmatter";
import {
  type Block,
  type BlockMeta,
  type BlockTrigger,
  type BlockType,
  type Slot,
  isSelectable,
  isStale,
  validateBlock,
} from "./schema";
import type { ExposureDomain } from "../questionnaire-data";
import { SIGNPOST, verifySignpost } from "../signpost";
import { latestByBlock, readPublishLog, verifyPublishLog } from "./publish-log";
import { blockHealth } from "./health";

/**
 * Block registry (Spec 1a). Loads the human-published blocks under `blocks/`,
 * validates every one against the schema, and exposes the typed lookups the
 * assembler (Spec 1b) will use. Deliberately separate from `content/` (the
 * customer library) so the two corpora — source vs assembled — never tangle.
 *
 * Blocks are validated at load: an invalid block throws here rather than
 * silently shipping into a plan. The emergency slot is NOT loaded from a file —
 * `emergencySlotContent()` returns the hash-verified locked constant.
 */

const BLOCKS_DIR = path.join(process.cwd(), "blocks");

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith(".mdx")) out.push(full);
  }
  return out;
}

const asStrArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : v ? [String(v)] : [];

function coerceTriggers(v: unknown): BlockTrigger[] {
  if (!Array.isArray(v)) return [];
  return v.map((t) => {
    const o = (t ?? {}) as Record<string, unknown>;
    return {
      key: String(o.key ?? ""),
      op: (o.op as BlockTrigger["op"]) ?? "answered",
      value: Array.isArray(o.value)
        ? o.value.map(String)
        : o.value === undefined
          ? undefined
          : String(o.value),
    };
  });
}

function coerce(data: Record<string, unknown>): BlockMeta {
  return {
    id: String(data.id ?? ""),
    version: typeof data.version === "number" ? data.version : 0,
    status: (data.status as BlockMeta["status"]) ?? "draft",
    blockType: data.blockType as BlockType,
    slot: data.slot as Slot,
    ageBands: asStrArray(data.ageBands),
    platforms: asStrArray(data.platforms),
    concerns: asStrArray(data.concerns),
    domains: asStrArray(data.domains) as ExposureDomain[],
    triggers: coerceTriggers(data.triggers),
    weight: typeof data.weight === "number" ? data.weight : 0,
    pairsWith: asStrArray(data.pairsWith),
    sourceFile: data.sourceFile ? String(data.sourceFile) : null,
    sources: asStrArray(data.sources),
    publishedBy: data.publishedBy ? String(data.publishedBy) : null,
    checkedBy: data.checkedBy ? String(data.checkedBy) : null,
    publishedAt: data.publishedAt ? String(data.publishedAt) : null,
    reviewBy: data.reviewBy ? String(data.reviewBy) : null,
  };
}

let cache: Block[] | null = null;

/** All blocks on disk, parsed and validated once per process. Throws on any
 *  invalid block (a broken block must never reach assembly). */
export function allBlocks(): Block[] {
  if (cache) return cache;
  const blocks: Block[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const file of walk(BLOCKS_DIR)) {
    const raw = fs.readFileSync(file, "utf8");
    const { data, content } = parseFrontmatter(raw);
    const meta = coerce(data);
    const body = content.trim();
    const rel = path.relative(process.cwd(), file);

    const errs = validateBlock(meta, body);
    if (errs.length) errors.push(...errs.map((e) => `${rel}: ${e}`));

    // Filename must equal the id (parallels the content-library convention).
    const expected = `${meta.id}.mdx`;
    if (meta.id && path.basename(file) !== expected) {
      errors.push(`${rel}: filename must be ${expected} (matches id)`);
    }
    if (meta.id && seen.has(meta.id)) errors.push(`${rel}: duplicate block id ${meta.id}`);
    seen.add(meta.id);

    blocks.push({ ...meta, body });
  }

  if (errors.length) {
    throw new Error(`Invalid block(s) in blocks/:\n - ${errors.join("\n - ")}`);
  }
  cache = blocks;
  return blocks;
}

/** Test/dev hook — drop the parse cache. */
export function _resetBlockCache(): void {
  cache = null;
}

/**
 * Load one block by id straight from its file — meta, trimmed body, the raw
 * file contents (for the publish enactment to patch/hash) and its path. Returns
 * null if the file is absent. Same parse path as `allBlocks`, uncached, so the
 * publish desk always sees the current file on disk.
 */
export function loadBlock(
  id: string,
): { block: Block; raw: string; file: string } | null {
  const file = path.join(BLOCKS_DIR, id.split(".")[0], `${id}.mdx`);
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, "utf8");
  const { data, content } = parseFrontmatter(raw);
  return { block: { ...coerce(data), body: content.trim() }, raw, file };
}

export function blocksByType(type: BlockType): Block[] {
  return allBlocks().filter((b) => b.blockType === type);
}

export function blocksForSlot(slot: Slot): Block[] {
  return allBlocks().filter((b) => b.slot === slot);
}

/** Eligible metadata AND a verified current publication record. Log and file
 * hashes are checked on every selection, even when parsed blocks are cached. */
export function selectableBlocks(asOf: Date = new Date()): Block[] {
  const latest = latestByBlock(readPublishLog());
  return allBlocks().filter((b) => {
    if (!isSelectable(b, asOf)) return false;
    const row = latest.get(b.id);
    const problems = verifyPublishLog([b], row ? [row] : []);
    return blockHealth(b, row, asOf, problems).selectable;
  });
}

/** Published-but-stale blocks — the content-health gate reads this (§3.6). */
export function staleBlocks(asOf: Date = new Date()): Block[] {
  return allBlocks().filter((b) => isStale(b, asOf));
}

/**
 * The emergency slot content. NOT a registry block — the hash-verified locked
 * constant, so a crisis signpost can never be assembled from unverified content.
 * Throws (via verifySignpost) if the constant has drifted from its pinned hash.
 */
export function emergencySlotContent(): string {
  verifySignpost();
  return SIGNPOST;
}
