import { afterAll, describe, it, expect, vi } from "vitest";
import type { AssembledPlan, PlanSlot } from "../lib/blocks/assemble";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import matter from "gray-matter";
import { scoreDomains } from "../lib/blocks/scoring";
import { signpostHash } from "../lib/signpost";
import type { Block, Slot } from "../lib/blocks/schema";

/**
 * Assembler behaviour (Spec 1b). Deterministic persona fixtures: the same
 * answers must always produce the same plan, the right blocks must fire, the
 * emergency slot must be the locked constant, and no placeholder or PII leaks.
 */

// Retain the source corpus's selection metadata so every original behavior
// assertion still exercises those predicates. Bodies, source references and
// editorial identities below are synthetic; no historical approval is inferred.
const projectRoot = process.cwd();
const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kw016-assemble-"));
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
const { assemblePlan, blockFires, evaluateTrigger } = await import("../lib/blocks/assemble");
const { allBlocks } = await import("../lib/blocks/registry");
afterAll(() => { cwdSpy.mockRestore(); fs.rmSync(fixtureRoot, { recursive: true, force: true }); });

const AS_OF = new Date("2026-07-06T12:00:00Z");
const slot = (p: AssembledPlan, s: Slot): PlanSlot =>
  p.slots.find((x) => x.slot === s)!;
const ids = (p: AssembledPlan, s: Slot): string[] => slot(p, s).blocks.map((b) => b.id);

// A worried parent of a 13–14-year-old: Snapchat, no sextortion talk, unsure of
// the core rule, doesn't know if accounts are private. Plus a PII worry note.
const WORRIED = {
  age_band: "13–14",
  household_children: "2",
  social_platforms: ["Snapchat"],
  talked_sextortion: "Not yet",
  knows_core_rule: "No/Don't know",
  accounts_private: "Don't know",
  would_tell_you: "Fairly",
  priority_note: "I'm worried about my daughter and her group chat",
};

// An on-top-of-it parent of a 15–16-year-old: everything protective.
const CALM_PARENT = {
  age_band: "15–16",
  household_children: "1",
  social_platforms: ["None that I know of"],
  talked_sextortion: "Clearly, child knows what to do",
  knows_core_rule: "Yes",
  accounts_private: "Yes, checked recently",
  would_tell_you: "Very",
};

describe("trigger evaluation", () => {
  it("evaluates each op correctly", () => {
    const a = { k_eq: "Not yet", k_multi: ["Snapchat", "Discord"], k_dk: "Don't know" };
    expect(evaluateTrigger({ key: "k_eq", op: "equals", value: "Not yet" }, a)).toBe(true);
    expect(evaluateTrigger({ key: "k_eq", op: "equals", value: "Yes" }, a)).toBe(false);
    expect(evaluateTrigger({ key: "k_multi", op: "includes", value: "Snapchat" }, a)).toBe(true);
    expect(evaluateTrigger({ key: "k_eq", op: "oneOf", value: ["Yes", "Not yet"] }, a)).toBe(true);
    expect(evaluateTrigger({ key: "k_dk", op: "dontKnow" }, a)).toBe(true);
    expect(evaluateTrigger({ key: "k_eq", op: "dontKnow" }, a)).toBe(false);
    expect(evaluateTrigger({ key: "missing", op: "answered" }, a)).toBe(false);
  });
});

describe("the worried-parent plan", () => {
  const plan = assemblePlan(WORRIED, { asOf: AS_OF });

  it("puts the core-rule action in the top three and its paired conversation this week", () => {
    expect(ids(plan, "top3")).toContain("action.core-rule.all");
    expect(ids(plan, "this-week-conversation")).toContain("conversation.sextortion.13-18");
  });

  it("includes the Snapchat guide and the 13–14 agreement", () => {
    expect(ids(plan, "platform-notes")).toContain("platform.snapchat.11-18");
    expect(ids(plan, "family-agreement")).toContain("band.13-14.13-14");
  });

  it("suppresses the higher-band map note — this household scores Lower on threat awareness", () => {
    const threat = scoreDomains(WORRIED).find((d) => d.domain === "threat-awareness")!;
    expect(threat.band).toBe("Lower");
    expect(ids(plan, "exposure-map")).not.toContain("map.threat-awareness.higher");
  });

  it("queues the 'find this out' task for the unknown private-accounts answer", () => {
    expect(ids(plan, "next-month")).toContain("task.private-accounts.all");
  });

  it("interpolates the platform name and age band (no raw placeholders anywhere)", () => {
    const snap = slot(plan, "platform-notes").blocks.find((b) => b.id === "platform.snapchat.11-18")!;
    expect(snap.body).toContain("Snapchat");
    expect(snap.body).toContain("13–14");
    for (const s of plan.slots) for (const b of s.blocks) expect(b.body).not.toContain("{{");
  });

  it("serves the emergency slot from the locked signpost constant only", () => {
    expect(ids(plan, "emergency")).toEqual(["signpost"]);
    expect(plan.log.signpostHash).toBe(signpostHash());
    expect(plan.interrupt).toBe(false);
  });

  it("logs enumerated answers but never the free-text worry note", () => {
    expect(plan.log.answerOptions.age_band).toBe("13–14");
    expect(plan.log.answerOptions).not.toHaveProperty("priority_note");
    expect(JSON.stringify(plan.log)).not.toContain("group chat");
    expect(plan.log.blocks.length).toBeGreaterThan(0);
  });

  it("is deterministic — same answers, same plan", () => {
    const again = assemblePlan(WORRIED, { asOf: AS_OF });
    expect(JSON.stringify(plan.slots)).toBe(JSON.stringify(again.slots));
  });
});

describe("the on-top-of-it parent gets a short, reassuring plan", () => {
  const plan = assemblePlan(CALM_PARENT, { asOf: AS_OF });
  it("fires no top-3 actions but still opens warmly and de-escalates", () => {
    expect(ids(plan, "top3")).toEqual([]);
    expect(ids(plan, "summary")).toContain("open.reassuring.all");
    expect(ids(plan, "dont-panic")).toContain("calm.is-this-normal.all");
    expect(ids(plan, "emergency")).toEqual(["signpost"]);
  });
});

describe("devices never get the app fallback; apps do", () => {
  const plan = assemblePlan(
    {
      age_band: "13–14",
      devices_used: ["Smart TV/streaming", "VR headset"],
      messaging_apps: ["Telegram"],
      would_tell_you: "Fairly",
    },
    { asOf: AS_OF },
  );
  it("an app with no published guide falls back; hardware waits silently", () => {
    // Telegram (app) -> honest fallback. Smart TV / VR (devices) -> no guide
    // published yet, and the app-fallback text is wrong for hardware, so they
    // are skipped rather than served mush.
    expect(plan.fallbackPlatforms).toContain("Telegram");
    expect(plan.fallbackPlatforms).not.toContain("Smart TV/streaming");
    expect(plan.fallbackPlatforms).not.toContain("VR headset");
    expect(ids(plan, "platform-notes")).toEqual(["platform.fallback-generic.all"]);
  });
});

describe("an uncovered platform falls back honestly, never to mush", () => {
  const plan = assemblePlan(
    { age_band: "13–14", social_platforms: ["Snapchat"], messaging_apps: ["Telegram"], would_tell_you: "Fairly" },
    { asOf: AS_OF },
  );
  it("uses the specific guide where it has one and the fallback where it doesn't", () => {
    expect(ids(plan, "platform-notes")).toContain("platform.snapchat.11-18");
    expect(ids(plan, "platform-notes")).toContain("platform.fallback-generic.all");
    expect(plan.fallbackPlatforms).toContain("Telegram");
  });
});

describe("concern digests are wired into the next-month slot (100 §3.2 row 5)", () => {
  // A published, non-high-risk concern block, injected via the test-only pool seam.
  const concern: Block = {
    id: "concern.scams.12-18", version: 1, status: "published", blockType: "concern",
    slot: "next-month", ageBands: ["all"], platforms: [], concerns: ["scams"],
    domains: ["threat-awareness"], triggers: [{ key: "talked_scams", op: "oneOf", value: ["Not yet", "Briefly"] }],
    weight: 40, pairsWith: [], sourceFile: null, sources: [], publishedBy: "ed", checkedBy: "ed",
    publishedAt: "2026-07-11", reviewBy: "2030-01-01", body: "A short digest about money scams aimed at teens.",
  };
  const nextMonth = (a: Record<string, string>) =>
    assemblePlan(a, { asOf: AS_OF, pool: [concern] }).slots.find((s) => s.slot === "next-month")!.blocks.map((b) => b.id);

  it("places a fired concern digest into next-month", () => {
    expect(nextMonth({ age_band: "13–14", talked_scams: "Not yet", would_tell_you: "Fairly" })).toContain("concern.scams.12-18");
  });
  it("omits a concern digest whose trigger did not fire", () => {
    expect(nextMonth({ age_band: "13–14", talked_scams: "Yes", would_tell_you: "Fairly" })).not.toContain("concern.scams.12-18");
  });
});

describe("the map narrative never contradicts the scored table", () => {
  // Every threat conversation unhad: threat awareness scores 12/12 — Higher.
  const UNPREPARED = {
    age_band: "13–14",
    talked_sextortion: "Not yet",
    talked_fake_images: "Not yet",
    talked_grooming: "Not yet",
    talked_scams: "Not yet",
    talked_ai_companions: "Not yet",
    knows_core_rule: "No/Don't know",
    would_tell_you: "Fairly",
  };
  it("renders the higher-band note only when the table itself says Higher", () => {
    const s = scoreDomains(UNPREPARED).find((d) => d.domain === "threat-awareness")!;
    expect(s.band).toBe("Higher");
    const plan = assemblePlan(UNPREPARED, { asOf: AS_OF });
    expect(ids(plan, "exposure-map")).toContain("map.threat-awareness.higher");
  });
});

describe("Don't-know never inflates a band (01 §2.3)", () => {
  const plan = assemblePlan(
    {
      age_band: "11–12",
      accounts_private: "Don't know",
      online_only_contacts: "Don't know",
      location_sharing: "Don't know",
    },
    { asOf: AS_OF },
  );
  it("marks those domains low-confidence and keeps their bands Lower", () => {
    const s = scoreDomains({
      accounts_private: "Don't know",
      online_only_contacts: "Don't know",
      location_sharing: "Don't know",
    });
    const contact = s.find((d) => d.domain === "contact-platform")!;
    const image = s.find((d) => d.domain === "image-location")!;
    expect(contact.confidence).toBe("Low");
    expect(image.confidence).toBe("Low");
    expect(contact.band).toBe("Lower"); // unknown ≠ higher exposure
    expect(image.band).toBe("Lower");
  });
  it("still queues the discovery task", () => {
    expect(ids(plan, "next-month")).toContain("task.private-accounts.all");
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
