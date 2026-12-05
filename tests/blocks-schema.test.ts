import { afterAll, beforeAll, describe, it, expect, vi } from "vitest";
import fs, { readFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import matter from "gray-matter";
import { lintText } from "../lib/content-lint.mjs";
import {
  BLOCK_TYPES,
  SLOTS,
  checkInterpolation,
  isSelectable,
  isStale,
  validateBlock,
  type Block,
  type BlockMeta,
} from "../lib/blocks/schema";
import {
  allBlocks,
  blocksForSlot,
  emergencySlotContent,
} from "../lib/blocks/registry";
import { SIGNPOST } from "../lib/signpost";

/**
 * Block-assembly schema integrity (Spec 1a; build plan 100 §3). Proves the
 * block contract holds, the seed pool is valid, the crisis slot can only be the
 * locked constant, and every block body is claim-safe.
 */

const ROOT = process.cwd();
const ALLOW = JSON.parse(
  readFileSync(join(ROOT, "content-lint.allow.json"), "utf8"),
).allow;

// A minimal valid published block for unit-testing the validator.
function meta(overrides: Partial<BlockMeta> = {}): Partial<BlockMeta> {
  return {
    id: "action.core-rule.all",
    version: 1,
    status: "published",
    blockType: "action",
    slot: "top3",
    ageBands: ["all"],
    platforms: [],
    concerns: [],
    domains: ["threat-awareness"],
    triggers: [],
    weight: 10,
    pairsWith: [],
    sourceFile: null,
    sources: [],
    publishedBy: "editorial",
    checkedBy: "editorial",
    publishedAt: "2026-07-05",
    reviewBy: "2027-07-05",
    ...overrides,
  };
}

describe("the seed block pool loads and is valid", () => {
  it("parses without throwing and finds blocks", () => {
    expect(() => allBlocks()).not.toThrow();
    expect(allBlocks().length).toBeGreaterThanOrEqual(8);
  });

  it("every block has a valid id/type/slot and lints clean", () => {
    for (const b of allBlocks()) {
      expect(validateBlock(b, b.body), b.id).toEqual([]);
      expect((BLOCK_TYPES as readonly string[]).includes(b.blockType)).toBe(true);
      expect((SLOTS as readonly string[]).includes(b.slot)).toBe(true);
      const violations = lintText(b.body, { filePath: `blocks/${b.id}.mdx`, allow: ALLOW });
      expect(violations, `${b.id}: ${JSON.stringify(violations)}`).toHaveLength(0);
    }
  });

  it("covers a spread of block classes", () => {
    const types = new Set(allBlocks().map((b) => b.blockType));
    for (const t of ["open", "map", "action", "platform", "band", "conversation", "calm", "task", "fixed"]) {
      expect(types.has(t as (typeof BLOCK_TYPES)[number]), `missing seed for ${t}`).toBe(true);
    }
  });
});

describe("the emergency slot is the locked constant, never a file block", () => {
  it("no file block claims the signpost type or emergency slot", () => {
    for (const b of allBlocks()) {
      expect(b.blockType).not.toBe("signpost");
      expect(b.slot).not.toBe("emergency");
    }
    expect(blocksForSlot("emergency")).toEqual([]);
  });

  it("emergencySlotContent() returns the verified locked signpost", () => {
    expect(() => emergencySlotContent()).not.toThrow();
    expect(emergencySlotContent()).toBe(SIGNPOST);
  });

  it("validateBlock rejects a signpost-type / emergency-slot file block", () => {
    expect(validateBlock(meta({ id: "signpost.crisis.all", blockType: "signpost", slot: "emergency" }), "x").length).toBeGreaterThan(0);
  });
});

describe("validateBlock catches malformed blocks", () => {
  it("rejects a bad id grammar", () => {
    expect(validateBlock(meta({ id: "NotAnId" }), "body").length).toBeGreaterThan(0);
  });
  it("rejects an id prefix that disagrees with blockType", () => {
    expect(validateBlock(meta({ id: "open.mismatch.all", blockType: "action" }), "b").length).toBeGreaterThan(0);
  });
  it("rejects a non-canonical age band", () => {
    expect(validateBlock(meta({ ageBands: ["9-10"] }), "b").length).toBeGreaterThan(0);
  });
  it("rejects a published block missing reviewBy", () => {
    expect(validateBlock(meta({ reviewBy: undefined }), "b").length).toBeGreaterThan(0);
  });
  it("accepts a well-formed block", () => {
    expect(validateBlock(meta(), "A clean body with a {{platformName}} token.")).toEqual([]);
  });
});

describe("interpolation whitelist", () => {
  it("allows whitelisted placeholders", () => {
    expect(checkInterpolation("Set up {{platformName}} for your {{ageBands}}.")).toEqual([]);
  });
  it("flags a non-whitelisted placeholder (e.g. a child name leak)", () => {
    expect(checkInterpolation("Talk to {{childName}} tonight.")).toEqual(["childName"]);
  });
});

describe("selection gate: published + not stale", () => {
  const now = new Date("2026-07-06T12:00:00Z");
  const future = new Date("2030-01-01T00:00:00Z");
  let fixtureRoot: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;
  let registry: typeof import("../lib/blocks/registry");
  let publishLog: typeof import("../lib/blocks/publish-log");
  beforeAll(async () => {
    fixtureRoot = fs.mkdtempSync(join(os.tmpdir(), "kw016-schema-"));
    fs.mkdirSync(join(fixtureRoot, "blocks/action"), { recursive: true });
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(fixtureRoot);
    vi.resetModules();
    registry = await import("../lib/blocks/registry");
    publishLog = await import("../lib/blocks/publish-log");
    for (let i = 0; i < 10; i++) {
      const block = { ...meta({ id: `action.fixture-${i}.all`, status: i < 8 ? "published" : i === 8 ? "draft" : "withdrawn",
        publishedBy: "fixture-author", checkedBy: "fixture-checker" }), body: "Synthetic selection fixture." } as Block;
      const { body, ...metadata } = block;
      const raw = matter.stringify(body, metadata);
      fs.writeFileSync(join(fixtureRoot, "blocks/action", `${block.id}.mdx`), raw);
      if (block.status === "published") publishLog.appendPublishLog(publishLog.buildLogRow("publish", block, raw,
        { author: block.publishedBy!, checker: block.checkedBy, reviewBy: block.reviewBy, at: "2026-07-05T12:00:00Z" }));
    }
  });
  afterAll(() => { cwdSpy.mockRestore(); fs.rmSync(fixtureRoot, { recursive: true, force: true }); });

  it("selects exactly the published, in-date blocks now (drafts excluded)", () => {
    const published = registry.allBlocks().filter((b) => b.status === "published");
    expect(publishLog.verifyPublishLog(registry.allBlocks(), publishLog.readPublishLog())).toEqual([]);
    expect(registry.selectableBlocks(now).length).toBe(published.length);
    expect(registry.selectableBlocks(now).map((b) => b.id)).toEqual(published.map((b) => b.id));
    expect(published.length).toBeGreaterThanOrEqual(8); // the proven seed pool
  });
  it("selects nothing once every reviewBy has passed", () => {
    const published = registry.allBlocks().filter((b) => b.status === "published");
    expect(registry.selectableBlocks(future)).toEqual([]);
    expect(registry.staleBlocks(future).length).toBe(published.length);
  });
  it("excludes published guidance when the actual fixture publish log is missing", () => {
    const saved = fs.readFileSync(publishLog.PUBLISH_LOG_PATH, "utf8");
    try {
      fs.rmSync(publishLog.PUBLISH_LOG_PATH);
      expect(registry.allBlocks().filter((b) => b.status === "published")).toHaveLength(8);
      expect(registry.selectableBlocks(now)).toEqual([]);
    } finally { fs.writeFileSync(publishLog.PUBLISH_LOG_PATH, saved); }
  });
  it("isSelectable/isStale agree on a draft and a withdrawn block", () => {
    const draft = { ...(meta({ status: "draft" }) as BlockMeta), body: "" };
    const withdrawn = { ...(meta({ status: "withdrawn" }) as BlockMeta), body: "" };
    expect(isSelectable(draft, now)).toBe(false);
    expect(isSelectable(withdrawn, now)).toBe(false);
    expect(isStale(draft, now)).toBe(false); // only published blocks can be "stale"
  });
});
