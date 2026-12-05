import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import matter from "gray-matter";
import { blockHealth } from "../lib/blocks/health";
import { contentHash } from "../lib/blocks/publish";
import type { Block } from "../lib/blocks/schema";
import type { PublishLogRow } from "../lib/blocks/publish-log";

vi.mock("@/lib/blocks/registry", () => import("../lib/blocks/registry"));
vi.mock("@/lib/blocks/enact", () => import("../lib/blocks/enact"));
vi.mock("@/lib/blocks/publish", () => import("../lib/blocks/publish"));
vi.mock("@/lib/blocks/schema", () => import("../lib/blocks/schema"));
vi.mock("@/lib/blocks/health", () => import("../lib/blocks/health"));
vi.mock("@/lib/blocks/publish-log", () => import("../lib/blocks/publish-log"));
vi.mock("@/lib/blocks/admin-gate", () => import("../lib/blocks/admin-gate"));
vi.mock("@/lib/blocks/pause", () => import("../lib/blocks/pause"));
vi.mock("@/lib/content-lint.mjs", () => import("../lib/content-lint.mjs"));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`redirect:${url}`); },
  notFound: () => { throw new Error("not-found"); },
}));

const AS_OF = new Date("2026-11-06T12:00:00Z");
const fixture = (over: Partial<Block> = {}): Block => ({
  id: "open.fixture.all", version: 1, status: "draft", blockType: "open", slot: "summary",
  ageBands: ["all"], platforms: [], concerns: [], domains: [], triggers: [], weight: 1, pairsWith: [],
  sourceFile: "content/playbooks/fixture.mdx", sources: ["Synthetic source"],
  publishedBy: null, checkedBy: null, publishedAt: null, reviewBy: "2027-11-06",
  body: "Synthetic guidance fixture.", ...over,
});
function row(block: Block): PublishLogRow {
  return { event: "publish", blockId: block.id, version: block.version, contentHash: contentHash(block.body),
    file: "blocks/open/open.fixture.all.mdx", fileHash: contentHash("fixture"), author: block.publishedBy!,
    checker: block.checkedBy, sources: block.sources, reviewBy: block.reviewBy, at: AS_OF.toISOString() };
}

describe("pure current content health", () => {
  const published = fixture({ status: "published", publishedBy: "fixture-author", checkedBy: "fixture-checker", publishedAt: "2026-11-01" });
  it("reports missing metadata without inventing evidence or mutating inputs", () => {
    const block = fixture({ reviewBy: null, sourceFile: null, sources: [] });
    const before = JSON.stringify(block);
    const health = blockHealth(block, undefined, AS_OF);
    expect(health.selectable).toBe(false);
    expect(health.issues).toEqual(expect.arrayContaining(["Source evidence missing", "Reviewer missing", "Publisher missing", "Publication date missing", "Review deadline missing"]));
    expect(JSON.stringify(block)).toBe(before);
  });
  it("combines metadata with publication integrity", () => {
    expect(blockHealth(published, row(published), AS_OF).selectable).toBe(true);
    expect(blockHealth(published, undefined, AS_OF).issues).toContain("Publish log missing");
    expect(blockHealth(published, row(published), AS_OF, ["Whole-file mismatch"]).selectable).toBe(false);
    expect(blockHealth(published, row(published), AS_OF, ["Whole-file mismatch"]).issues).toContain("Whole-file mismatch");
  });
  it.each([
    { event: "withdraw" }, { version: 9 }, { contentHash: "tampered" }, { checker: "other-fixture" },
    { reviewBy: "2030-01-01" }, { sources: ["Unrecorded source"] },
  ] as Partial<PublishLogRow>[])("blocks a mismatched latest log row: %j", (change) => {
    const health = blockHealth(published, { ...row(published), ...change }, AS_OF);
    expect(health.selectable).toBe(false);
    expect(health.issues).toContain("Publish log mismatch");
  });
  it.each([
    { status: "draft" }, { status: "withdrawn" }, { checkedBy: null }, { checkedBy: " " },
    { reviewBy: null }, { reviewBy: "2026-11-05" }, { reviewBy: "invalid" },
  ] as Partial<Block>[])("excludes an ineligible block: %j", (change) => {
    const block = { ...published, ...change };
    expect(blockHealth(block, row(block), AS_OF).selectable).toBe(false);
  });
  it("flags overdue reviews and requires a distinct reviewer for consequential prose", () => {
    expect(blockHealth({ ...published, reviewBy: "2026-11-05" }, row(published), AS_OF).issues).toContain("Review overdue");
    const highRisk = { ...published, body: "Synthetic sextortion fixture.", checkedBy: published.publishedBy };
    expect(blockHealth(highRisk, row(highRisk), AS_OF).issues).toContain("Reviewer requirements not met");
    expect(blockHealth(highRisk, row(highRisk), AS_OF).selectable).toBe(false);
  });
  it.each(["2027-02-31", "2027-02-29", "2100-02-29", "2028-02-30", "2027-04-31", "2027-13-01", "2027-01-00", "2027-2-28"])(
    "rejects impossible/non-ISO review and publication dates with otherwise matching logs: %s", (date) => {
      for (const field of ["reviewBy", "publishedAt"] as const) {
        const block = { ...published, reviewBy: "2029-01-01", [field]: date };
        const health = blockHealth(block, row(block), new Date("2027-03-02T12:00:00Z"));
        expect(health.selectable).toBe(false);
        expect(health.issues).toContain(field === "reviewBy" ? "Review deadline invalid" : "Publication date invalid");
        expect(health.issues).not.toContain("Publish log mismatch");
      }
    },
  );
  it.each(["2027-02-28", "2028-02-29", "2000-02-29", "2027-04-30", "2027-12-31"])(
    "accepts valid calendar dates including leap/century and month/year boundaries: %s", (date) => {
      const block = { ...published, publishedAt: date, reviewBy: date };
      const deadline = new Date(`${date}T23:59:59Z`);
      expect(blockHealth(block, row(block), deadline).selectable).toBe(true);
      const expired = blockHealth(block, row(block), new Date(deadline.getTime() + 1));
      expect(expired.selectable).toBe(false);
      expect(expired.issues).toContain("Review overdue");
    },
  );
  it("keeps the existing freshly authored source-gap policy", () => {
    const block = { ...published, sourceFile: null, sources: [] };
    const health = blockHealth(block, row(block), AS_OF);
    expect(health.issues).toContain("Source evidence missing");
    expect(health.selectable).toBe(true);
  });
});

describe("existing desk, registry and delivery with isolated filesystem fixtures", () => {
  let dir: string;
  let registry: typeof import("../lib/blocks/registry");
  let actions: typeof import("../app/admin/blocks/actions");
  let log: typeof import("../lib/blocks/publish-log");
  let deliver: typeof import("../lib/blocks/deliver");
  let desk: typeof import("../app/admin/blocks/page");
  const form = (extra: Record<string, string> = {}) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ id: "open.fixture.all", author: "fixture-author", checker: "fixture-checker", ...extra })) data.set(key, value);
    return data;
  };
  const file = () => path.join(dir, "blocks/open/open.fixture.all.mdx");
  const write = (block: Block) => {
    const { body, ...meta } = block;
    fs.writeFileSync(file(), matter.stringify(body, meta));
  };
  const publish = () => actions.publishAction(form());

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "kw016-health-"));
    fs.mkdirSync(path.join(dir, "blocks/open"), { recursive: true });
    // Runtime constants bind only to this disposable fixture root.
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    vi.resetModules();
    registry = await import("../lib/blocks/registry");
    log = await import("../lib/blocks/publish-log");
    actions = await import("../app/admin/blocks/actions");
    deliver = await import("../lib/blocks/deliver");
    desk = await import("../app/admin/blocks/page");
    vi.stubGlobal("React", React);
  });
  beforeEach(() => {
    vi.unstubAllEnvs();
    for (const env of ["VERCEL", "VERCEL_ENV", "AWS_LAMBDA_FUNCTION_NAME", "NETLIFY", "CF_PAGES", "PLAN_GENERATION_PAUSED"]) vi.stubEnv(env, "");
    vi.stubEnv("ADMIN_LOCAL", "1"); vi.stubEnv("NODE_ENV", "test");
    fs.rmSync(log.PUBLISH_LOG_PATH, { force: true });
    fs.rmSync(path.join(dir, "PLAN_GENERATION_PAUSED"), { force: true });
    write(fixture()); registry._resetBlockCache();
  });
  afterAll(() => {
    vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("publishes, withdraws and republishes a correction through real actions with cache invalidation", async () => {
    expect(registry.selectableBlocks(AS_OF)).toEqual([]); // prime draft cache
    await expect(publish()).rejects.toThrow("redirect:/admin/blocks?flash=Published");
    expect(registry.selectableBlocks(AS_OF).map((b) => b.version)).toEqual([1]);
    const oldPlan = deliver.deliverPlan({}, { asOf: AS_OF });
    await expect(actions.withdrawAction(form())).rejects.toThrow("redirect:");
    expect(registry.selectableBlocks(AS_OF)).toEqual([]);
    const withdrawn = registry.loadBlock("open.fixture.all")!.block;
    write({ ...withdrawn, body: "Synthetic corrected fixture." });
    await expect(publish()).rejects.toThrow("redirect:");
    expect(registry.selectableBlocks(AS_OF).map((b) => [b.version, b.body])).toEqual([[2, "Synthetic corrected fixture."]]);
    const rows = log.readPublishLog();
    expect(rows.map((r) => [r.event, r.version])).toEqual([["publish", 1], ["withdraw", 1], ["publish", 2]]);
    expect(log.verifyPublishLog(registry.allBlocks(), rows)).toEqual([]);
    const freshPlan = deliver.deliverPlan({}, { asOf: AS_OF });
    expect(freshPlan.markdown).toContain("Synthetic corrected fixture.");
    expect(freshPlan.markdown).not.toContain("Synthetic guidance fixture.");
    expect(oldPlan.markdown).toContain("Synthetic guidance fixture."); // no saved-plan propagation claim
  });
  it("rechecks log withdrawal and file hashes despite a warm parse cache", async () => {
    await expect(publish()).rejects.toThrow("redirect:");
    expect(registry.selectableBlocks(AS_OF)).toHaveLength(1);
    const raw = fs.readFileSync(file(), "utf8");
    fs.writeFileSync(file(), raw.replace("fixture-checker", "tampered-checker"));
    expect(registry.selectableBlocks(AS_OF)).toEqual([]);
    fs.writeFileSync(file(), raw);
    expect(registry.selectableBlocks(AS_OF)).toHaveLength(1);
    log.appendPublishLog({ ...log.readPublishLog()[0], event: "withdraw" });
    expect(registry.selectableBlocks(AS_OF)).toEqual([]);
  });
  it("rejects missing/unreadable logs, body/version tampering and overdue review", async () => {
    await expect(publish()).rejects.toThrow("redirect:");
    const raw = fs.readFileSync(file(), "utf8");
    const rows = log.readPublishLog();
    fs.rmSync(log.PUBLISH_LOG_PATH);
    expect(registry.selectableBlocks(AS_OF)).toEqual([]);
    fs.writeFileSync(log.PUBLISH_LOG_PATH, "invalid json\n");
    expect(() => registry.selectableBlocks(AS_OF)).toThrow();
    fs.writeFileSync(log.PUBLISH_LOG_PATH, JSON.stringify(rows[0]) + "\n");
    for (const block of [
      { ...registry.loadBlock("open.fixture.all")!.block, version: 9 },
      { ...registry.loadBlock("open.fixture.all")!.block, body: "Synthetic tampered body." },
    ]) {
      write(block); registry._resetBlockCache();
      expect(registry.selectableBlocks(AS_OF)).toEqual([]);
    }
    fs.writeFileSync(file(), raw); registry._resetBlockCache();
    expect(registry.selectableBlocks(new Date("2028-01-01"))).toEqual([]);
  });
  it("shows verified health and log mismatches on the actual local desk", async () => {
    expect(renderToStaticMarkup(await desk.default({ searchParams: Promise.resolve({}) }))).toContain("Reviewer missing");
    await expect(publish()).rejects.toThrow("redirect:");
    expect(renderToStaticMarkup(await desk.default({ searchParams: Promise.resolve({}) }))).toContain("1 eligible for new plans");
    fs.rmSync(log.PUBLISH_LOG_PATH);
    const html = renderToStaticMarkup(await desk.default({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Publish log missing");
    expect(html).toContain("1 published but blocked");
    expect(html).toContain("content/playbooks/fixture.mdx");
  });
  it.each(["publishAction", "withdrawAction", "publishBatchSafeAction", "pauseAction", "resumeAction"] as const)(
    "refuses non-local mutation before any file/log change: %s", async (name) => {
      vi.stubEnv("NODE_ENV", "production");
      const before = fs.readFileSync(file(), "utf8");
      await expect(actions[name](form())).rejects.toThrow("Publish desk is local-only");
      expect(fs.readFileSync(file(), "utf8")).toBe(before);
      expect(fs.existsSync(log.PUBLISH_LOG_PATH)).toBe(false);
      expect(fs.existsSync(path.join(dir, "PLAN_GENERATION_PAUSED"))).toBe(false);
    },
  );
  it("pauses protected delivery through the desk; local resume cannot bypass the environment pause", async () => {
    await expect(actions.pauseAction(form({ reason: "Synthetic correction hold" }))).rejects.toThrow("redirect:");
    expect(() => deliver.deliverPlan({}, { asOf: AS_OF })).toThrow("Plan generation is paused");
    await expect(actions.resumeAction()).rejects.toThrow("redirect:");
    expect(() => deliver.deliverPlan({}, { asOf: AS_OF })).not.toThrow();
    vi.stubEnv("PLAN_GENERATION_PAUSED", "1");
    await expect(actions.resumeAction()).rejects.toThrow("redirect:");
    expect(() => deliver.deliverPlan({}, { asOf: AS_OF })).toThrow("Plan generation is paused");
  });
});
