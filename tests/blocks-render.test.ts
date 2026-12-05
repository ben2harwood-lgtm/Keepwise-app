import { afterAll, describe, it, expect, vi } from "vitest";
import fs, { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import matter from "gray-matter";
import { join } from "node:path";
import { lintText } from "../lib/content-lint.mjs";

import type { Block } from "../lib/blocks/schema";
import { renderPlan, deriveChecklist } from "../lib/blocks/render";


/**
 * Renderer behaviour (Spec 1f). The rendered document must be complete,
 * claim-safe, contain the emergency section exactly once (first under an
 * interrupt), and never leak a raw placeholder.
 */

// Retain the source corpus's selection metadata so every original behavior
// assertion still exercises those predicates. Bodies, source references and
// editorial identities below are synthetic; no historical approval is inferred.
const projectRoot = process.cwd();
const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kw016-render-"));
const syntheticBlocks: Block[] = [];
function copySelectionFixtures(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { copySelectionFixtures(file); continue; }
    if (!entry.name.endsWith(".mdx")) continue;
    const { data } = matter(fs.readFileSync(file, "utf8"));
    const block = { ...data, publishedBy: "fixture-author", checkedBy: "fixture-checker",
      sourceFile: `fixtures/${data.id}.mdx`, sources: ["Synthetic fixture source"],
      body: data.blockType === "platform"
        ? "**{{platformName}} fixture settings.** Applies to ages {{ageBands}}."
        : `Synthetic fixture ${data.id}. Ages {{ageBands}}.`,
    } as Block;
    syntheticBlocks.push(block);
    const target = path.join(fixtureRoot, "blocks", block.blockType, `${block.id}.mdx`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const { body, ...meta } = block;
    fs.writeFileSync(target, matter.stringify(body, meta));
  }
}
copySelectionFixtures(path.join(projectRoot, "blocks"));
const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(fixtureRoot);
vi.resetModules();
const { buildLogRow, PUBLISH_LOG_PATH, verifyPublishLog } = await import("../lib/blocks/publish-log");
const rows = syntheticBlocks.filter((b) => b.status === "published").map((b) => buildLogRow(
  "publish", b, fs.readFileSync(path.join(fixtureRoot, "blocks", b.blockType, `${b.id}.mdx`), "utf8"),
  { author: b.publishedBy!, checker: b.checkedBy, reviewBy: b.reviewBy, at: "2026-07-05T12:00:00Z" },
));
fs.writeFileSync(PUBLISH_LOG_PATH, rows.map((row) => JSON.stringify(row)).join("\n") + "\n");
const { assemblePlan } = await import("../lib/blocks/assemble");
const { allBlocks } = await import("../lib/blocks/registry");
afterAll(() => { cwdSpy.mockRestore(); fs.rmSync(fixtureRoot, { recursive: true, force: true }); });

const { EXAMPLE_ANSWERS, examplePlanDocument } = await import("../lib/blocks/example");

const AS_OF = new Date("2026-07-06T12:00:00Z");
const ALLOW = JSON.parse(
  readFileSync(join(projectRoot, "content-lint.allow.json"), "utf8"),
).allow;

describe("the worked-example plan renders completely", () => {
  const doc = examplePlanDocument(AS_OF);

  it("has the core sections in report order", () => {
    const slots = doc.sections.map((s) => s.slot);
    for (const expected of ["summary", "top3", "exposure-map", "platform-notes", "this-week-conversation", "settings-checklist", "family-agreement", "emergency", "dont-panic", "next-month", "footer"]) {
      expect(slots, `missing section ${expected}`).toContain(expected);
    }
    expect(slots.indexOf("summary")).toBeLessThan(slots.indexOf("emergency"));
  });

  it("contains the emergency signpost exactly once, with the verified routes", () => {
    expect(doc.sections.filter((s) => s.slot === "emergency")).toHaveLength(1);
    expect(doc.markdown).toContain("ceop.police.uk/ceop-reporting/");
    expect(doc.markdown).toContain("0800 1111");
    // The heading renders once; the signpost constant's own first line also
    // contains the phrase (bold, not a heading) — count headings only.
    expect(doc.markdown.match(/## If something is happening right now/g)?.length).toBe(1);
  });

  it("renders the exposure table with the low-confidence explainer", () => {
    expect(doc.markdown).toContain("| Area | Exposure | Confidence |");
    expect(doc.markdown).toContain("Contact & platform");
    // accounts_private = Don't know → low confidence, explained honestly:
    expect(doc.markdown).toContain('you answered "don\'t know"');
    expect(doc.markdown).toContain("that is not higher exposure");
  });

  it("derives the settings checklist from the specific platform guides only", () => {
    const checklist = doc.sections.find((s) => s.slot === "settings-checklist")!;
    expect(checklist.markdown).toContain("- [ ] Snapchat");
    expect(checklist.markdown).not.toContain("full guide"); // fallback derives nothing
  });

  it("leaks no raw placeholder and lints clean", () => {
    expect(doc.markdown).not.toContain("{{");
    const violations = lintText(doc.markdown, { filePath: "rendered-plan.md", allow: ALLOW });
    expect(violations, JSON.stringify(violations)).toHaveLength(0);
  });

  it("carries factual captured receipt evidence and the honest dateline", () => {
    expect(doc.markdown).toContain("Assembled 2026-07-06");
    const proof = doc.sections.find((s) => s.slot === "footer")!.markdown;
    expect(proof).toContain("Content receipt");
    const captured = assemblePlan(EXAMPLE_ANSWERS, { asOf: AS_OF }).log.blocks;
    expect(captured.length).toBeGreaterThan(0);
    for (const block of captured) {
      expect(proof).toContain(block.id);
      expect(proof).toContain(`version ${block.version}`);
      expect(proof).toContain(block.sourceFile!);
      expect(proof).toContain(block.contentHash);
      expect(proof).toContain(`review deadline recorded at assembly: ${block.reviewBy}`);
    }
    expect(proof).toContain("Reviewer identity, review date and reviewer competence are unknown");
    expect(doc.markdown).not.toContain("every guidance block editor-reviewed and dated");
    expect(doc.markdown).toContain("not monitoring, not a guarantee");
  });
});

describe("the interrupt renders the signpost first", () => {
  it("emergency becomes the first section, still exactly once", () => {
    const plan = { ...assemblePlan(EXAMPLE_ANSWERS, { asOf: AS_OF }), interrupt: true };
    const doc = renderPlan(plan);
    expect(doc.sections[0].slot).toBe("emergency");
    expect(doc.sections[0].title).toMatch(/^First — /);
    expect(doc.sections.filter((s) => s.slot === "emergency")).toHaveLength(1);
  });
});

describe("a quiet household renders a short plan without empty sections", () => {
  it("omits top3 when nothing fires, keeps the emergency section", () => {
    const doc = renderPlan(
      assemblePlan(
        {
          age_band: "15–16",
          talked_sextortion: "Clearly, child knows what to do",
          knows_core_rule: "Yes",
          accounts_private: "Yes, checked recently",
          would_tell_you: "Very",
        },
        { asOf: AS_OF },
      ),
    );
    const slots = doc.sections.map((s) => s.slot);
    expect(slots).not.toContain("top3");
    expect(slots).not.toContain("settings-checklist");
    expect(slots).toContain("emergency");
  });
});

describe("deriveChecklist", () => {
  it("takes the first bold phrase and strips trailing punctuation", () => {
    expect(
      deriveChecklist([{ id: "platform.x.11-18", version: 1, body: "**TikTok — restricted mode and DMs.** Body." }]),
    ).toEqual(["- [ ] TikTok — restricted mode and DMs"]);
  });
});

// Checks use the actual registry/selector, with no pool override or selector mock.
describe("logged synthetic publication boundary", () => {
  it("pins all published fixture files before exercising positive behavior", () => {
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(verifyPublishLog(allBlocks(), rows)).toEqual([]);
  });
  it("excludes guidance when the actual fixture publish log is missing", () => {
    const saved = fs.readFileSync(PUBLISH_LOG_PATH, "utf8");
    try {
      fs.rmSync(PUBLISH_LOG_PATH);
      const plan = assemblePlan({ age_band: "13–14", social_platforms: ["Snapchat"], knows_core_rule: "Partly" }, { asOf: AS_OF });
      expect(plan.log.blocks).toEqual([]);
      expect(plan.slots.filter((s) => s.slot !== "emergency").every((s) => s.blocks.length === 0)).toBe(true);
      expect(plan.slots.find((s) => s.slot === "emergency")!.blocks.map((b) => b.id)).toEqual(["signpost"]);
    } finally { fs.writeFileSync(PUBLISH_LOG_PATH, saved); }
  });
});
