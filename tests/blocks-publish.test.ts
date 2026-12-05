import { describe, it, expect } from "vitest";
import matter from "gray-matter";
import {
  HIGH_RISK_MARKERS,
  isHighRisk,
  planPublish,
  planWithdraw,
  contentHash,
  type PublishRequest,
} from "../lib/blocks/publish";
import { patchFrontmatter } from "../lib/blocks/frontmatter";
import { computePublish, computeWithdraw } from "../lib/blocks/enact";
import { buildLogRow, verifyPublishLog, type PublishLogRow } from "../lib/blocks/publish-log";
import {
  isPlanGenerationPaused,
  assertPlanGenerationAllowed,
  PlanGenerationPausedError,
} from "../lib/blocks/pause";
import { deliverPlan } from "../lib/blocks/deliver";
import { loadBlock, allBlocks } from "../lib/blocks/registry";
import { validateBlock, isSelectable, isHighRisk as isHighRiskSchema, type Block } from "../lib/blocks/schema";
import { isLocalAdminEnabled } from "../lib/blocks/admin-gate";

/**
 * Publish safety core (Spec 1c). Proves the gate between a draft and a
 * customer-deliverable block cannot be crossed without a named author, a real
 * checker (a SECOND person for high-risk topics), a lint-clean body, and valid
 * accountability dates — and that the pause switch stops delivery dead.
 */

const AT = "2026-07-11T09:00:00.000Z";
const TODAY = "2026-07-11";

// Real draft fixtures on disk.
const grooming = loadBlock("conversation.grooming.11-16")!; // high-risk draft
const tiktok = loadBlock("platform.tiktok.13-18")!; //           low-risk draft
const band = loadBlock("band.11-12.11-12")!; //                  low-risk draft

const okReq = (over: Partial<PublishRequest> = {}): PublishRequest => ({
  author: "Alex Editor",
  checker: "Sam Editor",
  publishedAt: TODAY,
  confirmHighRisk: true,
  ...over,
});

describe("high-risk classification", () => {
  it("flags sextortion/grooming/fake-image topics and concerns", () => {
    expect(isHighRisk(grooming.block)).toBe(true);
    expect(isHighRisk({ id: "conversation.fake-images.13-16", concerns: [], blockType: "conversation", slot: "this-week-conversation" })).toBe(true);
    expect(isHighRisk({ id: "platform.roblox.5-16", concerns: ["grooming"], blockType: "platform", slot: "platform-notes" })).toBe(true);
  });
  it("does not flag ordinary platform/band blocks", () => {
    expect(isHighRisk(tiktok.block)).toBe(false);
    expect(isHighRisk(band.block)).toBe(false);
  });
  it("every marker is lowercase (matching is lowercased)", () => {
    for (const m of HIGH_RISK_MARKERS) expect(m).toBe(m.toLowerCase());
  });
});

describe("planPublish — the low-risk happy path", () => {
  const d = planPublish(tiktok.block, okReq(), { lintViolations: 0 });
  it("accepts a clean draft and stamps published accountability fields", () => {
    expect(d.ok).toBe(true);
    expect(d.nextMeta?.status).toBe("published");
    expect(d.nextMeta?.publishedBy).toBe("Alex Editor");
    expect(d.nextMeta?.checkedBy).toBe("Sam Editor");
    expect(d.nextMeta?.publishedAt).toBe(TODAY);
    expect(validateBlock(d.nextMeta!, tiktok.block.body)).toEqual([]);
  });
});

describe("planPublish — the gates that must hold", () => {
  it("blocks a body with any lint violation", () => {
    const d = planPublish(tiktok.block, okReq(), { lintViolations: 1 });
    expect(d.ok).toBe(false);
    expect(d.errors.join(" ")).toMatch(/content-lint/);
  });
  it("requires an author and a checker", () => {
    expect(planPublish(tiktok.block, okReq({ author: "" }), { lintViolations: 0 }).ok).toBe(false);
    expect(planPublish(tiktok.block, okReq({ checker: "" }), { lintViolations: 0 }).ok).toBe(false);
  });
  it("requires reviewBy to be after publishedAt", () => {
    const d = planPublish(tiktok.block, okReq({ reviewBy: "2026-01-01" }), { lintViolations: 0 });
    expect(d.ok).toBe(false);
    expect(d.errors.join(" ")).toMatch(/reviewBy/);
  });
  it("refuses to re-publish an already-published block", () => {
    const published = { ...tiktok.block, status: "published" as const, publishedBy: "x", checkedBy: "y", publishedAt: TODAY };
    expect(planPublish(published, okReq(), { lintViolations: 0 }).ok).toBe(false);
  });
  it("warns (but allows) when author and checker are the same on a low-risk block", () => {
    const d = planPublish(tiktok.block, okReq({ checker: "Alex Editor" }), { lintViolations: 0 });
    expect(d.ok).toBe(true);
    expect(d.warnings.join(" ")).toMatch(/same person/);
  });
});

describe("planPublish — the high-risk second-reviewer rule", () => {
  it("refuses a high-risk block when the checker is the author", () => {
    const d = planPublish(grooming.block, okReq({ checker: "Alex Editor" }), { lintViolations: 0 });
    expect(d.ok).toBe(false);
    expect(d.errors.join(" ")).toMatch(/second person/);
  });
  it("refuses a high-risk block without explicit confirmation", () => {
    const d = planPublish(grooming.block, okReq({ confirmHighRisk: false }), { lintViolations: 0 });
    expect(d.ok).toBe(false);
    expect(d.errors.join(" ")).toMatch(/confirmation/);
  });
  it("accepts a high-risk block with a distinct checker and confirmation", () => {
    const d = planPublish(grooming.block, okReq(), { lintViolations: 0 });
    expect(d.ok).toBe(true);
    expect(d.requiresSecondReviewer).toBe(true);
  });
});

describe("frontmatter patch is surgical", () => {
  const newRaw = patchFrontmatter(tiktok.raw, {
    status: "published",
    publishedBy: "Alex Editor",
    checkedBy: "Sam Editor",
    publishedAt: TODAY,
  });
  it("re-parses with the new fields and an unchanged body", () => {
    const parsed = matter(newRaw);
    expect(parsed.data.status).toBe("published");
    expect(parsed.data.publishedBy).toBe("Alex Editor");
    expect(parsed.content.trim()).toBe(tiktok.block.body);
  });
  it("leaves untouched keys intact (id, triggers, reviewBy)", () => {
    const parsed = matter(newRaw);
    expect(parsed.data.id).toBe("platform.tiktok.13-18");
    expect(parsed.data.reviewBy).toBe("2027-01-06");
    expect(Array.isArray(parsed.data.triggers)).toBe(true);
  });
});

describe("computePublish end-to-end (pure, no write)", () => {
  const { decision, newRaw, logRow } = computePublish(tiktok.block, tiktok.raw, { ...okReq(), at: AT });
  it("produces file text that the registry parser accepts as a valid published block", () => {
    expect(decision.ok).toBe(true);
    const parsed = matter(newRaw!);
    const rebuilt: Block = {
      ...(parsed.data as unknown as Block),
      domains: (parsed.data.domains ?? []) as Block["domains"],
      body: parsed.content.trim(),
    };
    expect(validateBlock(rebuilt, rebuilt.body)).toEqual([]);
    expect(rebuilt.status).toBe("published");
  });
  it("emits a publish log row hashed to the exact body", () => {
    expect(logRow?.event).toBe("publish");
    expect(logRow?.contentHash).toBe(contentHash(tiktok.block.body));
    expect(logRow?.author).toBe("Alex Editor");
    expect(logRow?.at).toBe(AT);
  });
});

describe("computeWithdraw", () => {
  it("turns a draft into a withdrawn block and logs it", () => {
    const { decision, newRaw, logRow } = computeWithdraw(tiktok.block, tiktok.raw, { author: "Alex Editor", at: AT });
    expect(decision.ok).toBe(true);
    expect(matter(newRaw!).data.status).toBe("withdrawn");
    expect(logRow?.event).toBe("withdraw");
  });
});

describe("publish-log consistency (content-health input)", () => {
  const published: Block = { ...tiktok.block, status: "published", publishedBy: "Alex Editor", checkedBy: "Sam Editor", publishedAt: TODAY };
  const row: PublishLogRow = buildLogRow("publish", published, tiktok.raw, {
    author: "Alex Editor", checker: "Sam Editor", reviewBy: "2027-01-06", at: AT,
  });
  it("passes when the log row matches the published block", () => {
    expect(verifyPublishLog([published], [row])).toEqual([]);
  });
  it("flags a published block with no log row", () => {
    expect(verifyPublishLog([published], []).join(" ")).toMatch(/no publish-log row/);
  });
  it("flags a published body that changed after its log row", () => {
    const tampered = { ...published, body: published.body + " EDITED" };
    expect(verifyPublishLog([tampered], [row]).join(" ")).toMatch(/changed since its publish-log row/);
  });
});

describe("the second-reviewer rule is an INVARIANT, not just a transition check", () => {
  it("validateBlock rejects a published high-risk block with a single reviewer (fails at load)", () => {
    const meta = {
      ...(grooming.block as Block),
      status: "published" as const,
      publishedBy: "Alex Editor",
      checkedBy: "Alex Editor",
      publishedAt: TODAY,
      reviewBy: "2027-07-06",
    };
    const errs = validateBlock(meta, grooming.block.body);
    expect(errs.join(" ")).toMatch(/distinct second reviewer/);
  });

  it("isSelectable excludes a high-risk published block whose reviewers are the same person", () => {
    const single: Block = { ...grooming.block, status: "published", publishedBy: "x", checkedBy: "x", publishedAt: TODAY, reviewBy: "2030-01-01" };
    const distinct: Block = { ...single, checkedBy: "y" };
    expect(isSelectable(single, new Date("2026-07-11"))).toBe(false);
    expect(isSelectable(distinct, new Date("2026-07-11"))).toBe(true);
  });

  it("body text alone forces high-risk even with benign id and concerns", () => {
    expect(isHighRiskSchema({ id: "action.reporting-help.13-18", concerns: [], blockType: "action", slot: "top3" }, "walk them through a sextortion threat")).toBe(true);
    expect(isHighRiskSchema({ id: "action.reporting-help.13-18", concerns: [], blockType: "action", slot: "top3" }, "a calm chat about screen time")).toBe(false);
  });

  it("every currently-published high-risk block on disk has a distinct second reviewer", () => {
    for (const b of allBlocks()) {
      if (b.status === "published" && isHighRisk(b, b.body)) {
        expect(b.publishedBy, b.id).toBeTruthy();
        expect(b.checkedBy, b.id).toBeTruthy();
        expect(b.publishedBy?.toLowerCase(), `${b.id} needs a distinct second reviewer`).not.toBe(b.checkedBy?.toLowerCase());
      }
    }
  });
});

describe("publish-log pins the whole file (frontmatter integrity)", () => {
  it("flags a file whose frontmatter changed after its publish-log row", () => {
    const published: Block = { ...tiktok.block, status: "published", publishedBy: "Alex Editor", checkedBy: "Sam Editor", publishedAt: TODAY };
    // A row whose fileHash does NOT match the on-disk file (as if publishedBy
    // was edited after the row was written).
    const forgedRow: PublishLogRow = {
      ...buildLogRow("publish", published, tiktok.raw, { author: "Alex Editor", checker: "Sam Editor", reviewBy: "2027-01-06", at: AT }),
      fileHash: "0000000000000000000000000000000000000000000000000000000000000000",
    };
    expect(verifyPublishLog([published], [forgedRow]).join(" ")).toMatch(/file has changed since its publish-log row/);
  });
});

describe("frontmatter patch refuses to corrupt a multiline value", () => {
  it("throws rather than mangle a block-scalar frontmatter value", () => {
    const raw = "---\nid: x.y.z\nnote: |\n  line one\n  line two\n---\nbody text\n";
    expect(() => patchFrontmatter(raw, { note: "collapsed" })).toThrow(/multiline/);
  });
});

describe("local-admin gate is multi-factor", () => {
  it("is disabled in production even when ADMIN_LOCAL=1", () => {
    const prev = { admin: process.env.ADMIN_LOCAL, node: process.env.NODE_ENV };
    try {
      process.env.ADMIN_LOCAL = "1";
      (process.env as Record<string, string>).NODE_ENV = "production";
      expect(isLocalAdminEnabled()).toBe(false);
      (process.env as Record<string, string>).NODE_ENV = "development";
      delete process.env.VERCEL;
      expect(isLocalAdminEnabled()).toBe(true);
    } finally {
      if (prev.admin === undefined) delete process.env.ADMIN_LOCAL; else process.env.ADMIN_LOCAL = prev.admin;
      (process.env as Record<string, string>).NODE_ENV = prev.node ?? "test";
    }
  });
});

describe("emergency pause switch", () => {
  const answers = { age_band: "13–14", social_platforms: ["Snapchat"], would_tell_you: "Fairly" };
  it("delivers a plan when not paused", () => {
    delete process.env.PLAN_GENERATION_PAUSED;
    expect(isPlanGenerationPaused()).toBe(false);
    expect(() => deliverPlan(answers, { asOf: new Date("2026-07-11T00:00:00Z") })).not.toThrow();
  });
  it("refuses to deliver a plan when paused via env", () => {
    process.env.PLAN_GENERATION_PAUSED = "1";
    try {
      expect(isPlanGenerationPaused()).toBe(true);
      expect(() => assertPlanGenerationAllowed()).toThrow(PlanGenerationPausedError);
      expect(() => deliverPlan(answers)).toThrow(PlanGenerationPausedError);
    } finally {
      delete process.env.PLAN_GENERATION_PAUSED;
    }
  });
});
