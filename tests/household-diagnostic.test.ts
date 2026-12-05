import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { assemblePlan, blockFires } from "../lib/blocks/assemble";
import { deliverPlan, deliverPlanWithReceipt } from "../lib/blocks/deliver";
import { PlanGenerationPausedError } from "../lib/blocks/pause";
import { isSelectable, type Block, type BlockType, type Slot } from "../lib/blocks/schema";
import * as registry from "../lib/blocks/registry";
import * as signpost from "../lib/signpost";
import { InvalidDiagnosticError } from "../lib/household/contracts";
import { IncompleteDiagnosticError, parsePlanDiagnostic } from "../lib/household/diagnostic";
import { buildHouseholdPlan, InsufficientPlanCoverageError } from "../lib/household/build-plan";

const AS_OF = new Date("2026-10-31T12:00:00.000Z");

/** Synthetic household choices; no names, narratives or real household data. */
function completeAnswers() {
  return {
    age_band: ["13–14"], household_children: "2", devices_used: [] as string[],
    device_location: "Shared family spaces only", settings_setup: "We set them up together",
    social_platforms: ["None that I know of"], messaging_apps: [] as string[],
    disappearing_modes: "No", accounts_private: "Yes, checked recently",
    gaming_platforms: ["None"], online_only_contacts: "Not that I know of",
    ai_tools: ["None that I know of"], tried_ai_apps: "N/A", location_sharing: "No",
    image_permanence: "Very", talked_sextortion: "Clearly, child knows what to do",
    talked_fake_images: "Yes", talked_grooming: "Yes", talked_scams: "Yes",
    talked_ai_companions: "Yes", family_rules: "Written/clear", would_tell_you: "Very",
    knows_core_rule: "Yes",
  };
}

/** Deliberately synthetic mechanics fixtures. They are never written to blocks/
 * or presented as approved guidance, review evidence or activated content. */
function fixture(id: string, blockType: BlockType, slot: Slot, extra: Partial<Block> = {}): Block {
  return {
    id, version: 1, status: "published", blockType, slot, ageBands: ["all"],
    platforms: [], concerns: [], domains: [], triggers: [], weight: 10, pairsWith: [],
    sourceFile: null, sources: [], publishedBy: "fixture-author", checkedBy: "fixture-checker",
    publishedAt: "2026-10-01", reviewBy: "2027-10-01", body: "Synthetic fixture text.",
    ...extra,
  };
}

function completePool(): Block[] {
  return [
    fixture("open.fixture.all", "open", "summary"),
    fixture("action.zeta.all", "action", "top3", { domains: ["family-readiness"], weight: 30 }),
    fixture("action.beta.all", "action", "top3", { domains: ["contact-platform"], weight: 30 }),
    fixture("action.alpha.all", "action", "top3", { domains: ["device-settings"], weight: 30 }),
    fixture("band.fixture.5-10", "band", "family-agreement", {
      ageBands: ["5-10"], triggers: [{ key: "age_band", op: "equals", value: "5–10" }],
      body: "Synthetic agreement for {{ageBands}}.",
    }),
    fixture("band.fixture.13-14", "band", "family-agreement", {
      ageBands: ["13-14"], triggers: [{ key: "age_band", op: "equals", value: "13–14" }],
      body: "Synthetic agreement for {{ageBands}}.",
    }),
    fixture("conversation.fixture.all", "conversation", "this-week-conversation"),
    fixture("calm.fixture.all", "calm", "dont-panic"),
    fixture("fixed.fixture.all", "fixed", "footer"),
    fixture("platform.snapchat.13-14", "platform", "platform-notes", {
      ageBands: ["13-14"], platforms: ["snapchat"], weight: 70,
      triggers: [{ key: "social_platforms", op: "includes", value: "Snapchat" }],
      body: "**{{platformName}} fixture.** Applies to {{ageBands}}.",
    }),
    fixture("platform.fallback-generic.all", "platform", "platform-notes", {
      weight: 5, body: "Synthetic generic app fallback.",
    }),
  ];
}

function supplyPool(pool: Block[]): void {
  vi.spyOn(registry, "selectableBlocks").mockImplementation((asOf = new Date()) =>
    pool.filter((block) => isSelectable(block, asOf)));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("diagnostic delivery boundary", () => {
  it("canonicalises multi-band choices and accepts explicit empty selections without guessing", () => {
    const result = parsePlanDiagnostic({ ...completeAnswers(), age_band: ["13-14", "5–10", "13–14"] });
    expect(result.age_bands).toEqual(["5-10", "13-14"]);
    expect(result.answers_jsonb.age_band).toEqual(["5–10", "13–14"]);
    expect(result.answers_jsonb.devices_used).toEqual([]);
    expect(result.free_text).toBeNull();
    expect(result.child_age_band).toBeNull();
  });

  it("does not score a valid partial draft as a complete household", () => {
    try {
      parsePlanDiagnostic({ age_band: "13–14", devices_used: [] });
      throw new Error("Expected incomplete diagnostic");
    } catch (error) {
      expect(error).toBeInstanceOf(IncompleteDiagnosticError);
      const missing = (error as IncompleteDiagnosticError).missingKeys;
      expect(missing).toContain("accounts_private");
      expect(missing).toContain("would_tell_you");
      expect(missing).not.toContain("priority_note");
      expect(missing).not.toContain("devices_used");
    }
  });

  it.each([
    { social_platforms: ["None that I know of", "Snapchat"] },
    { messaging_apps: ["Don't know", "WhatsApp"] },
    { ai_tools: ["Don't know", "None that I know of"] },
    { gaming_platforms: ["None", "Minecraft"] },
    { age_band: ["5–10", "13–14"], household_children: "1" },
    { age_band: ["5–10", "13–14", "17–18"], household_children: "2" },
  ])("rejects contradictory structured choices: case %#", (change) => {
    expect(() => parsePlanDiagnostic({ ...completeAnswers(), ...change })).toThrow(InvalidDiagnosticError);
  });

  it("never turns the marketing intake/free quiz into invented diagnostic answers", () => {
    expect(() => parsePlanDiagnostic({ age_band: "13–14", startingPoint: "first_phone", selectedTools: ["phone"] }))
      .toThrow(InvalidDiagnosticError);
    expect(() => parsePlanDiagnostic({ age_band: "13–14", account_privacy: "No, or I don't know" }))
      .toThrow(InvalidDiagnosticError);
  });

  it("rejects narratives and client authority without echoing their values", () => {
    for (const field of ["priority_note", "child_name", "user_id", "household_id"]) {
      try {
        buildHouseholdPlan({ ...completeAnswers(), [field]: "private fixture value" });
        throw new Error("Expected invalid diagnostic");
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidDiagnosticError);
        expect((error as Error).message).not.toContain("private fixture value");
      }
    }
  });
});

describe("mixed-band assembly and deterministic receipts", () => {
  it("represents both bands, uses exact per-block interpolation and deduplicates shared actions/services", () => {
    supplyPool(completePool());
    const result = buildHouseholdPlan({
      ...completeAnswers(), age_band: ["13–14", "5–10"],
      social_platforms: ["Snapchat"], messaging_apps: ["Snapchat"],
    }, { asOf: AS_OF });
    const agreement = result.assembly.slots.find((section) => section.slot === "family-agreement")!.blocks;
    expect(agreement).toHaveLength(2);
    expect(agreement.find((block) => block.id === "band.fixture.5-10")!.body).toContain("for 5–10.");
    expect(agreement.find((block) => block.id === "band.fixture.5-10")!.body).not.toContain("13–14");
    const apps = result.assembly.slots.find((section) => section.slot === "platform-notes")!.blocks;
    expect(apps).toHaveLength(2); // A specific older-band guide plus a younger-band fallback.
    expect(apps[0].ageBands).toEqual(["13-14"]);
    expect(apps[0].body).toContain("Applies to ages 13–14.");
    expect(apps[0].body).not.toContain("5–10");
    expect(apps[1].id).toBe("platform.fallback-generic.all");
    expect(apps[1].ageBands).toEqual(["5-10"]);
    expect(apps[1].body).toContain("Applies to ages 5–10.");
    const actions = result.assembly.slots.find((section) => section.slot === "top3")!.blocks;
    expect(actions.map((block) => block.id)).toEqual(["action.alpha.all", "action.beta.all", "action.zeta.all"]);
    expect(new Set(actions.map((block) => block.id)).size).toBe(3);
    expect(result.assembly.log.renderedBlocks!.find((block) => block.id === "band.fixture.5-10")!.interpolation.ageBands)
      .toBe("5–10");
    expect(result.contentHash).toBe(createHash("sha256").update(result.document.markdown).digest("hex"));
  });

  it("retains both age-specific guides for one service and prefers one adequate all-band guide", () => {
    const younger = fixture("platform.snapchat.5-10", "platform", "platform-notes", {
      ageBands: ["5-10"], platforms: ["snapchat"], weight: 70,
      triggers: [{ key: "social_platforms", op: "includes", value: "Snapchat" }],
      body: "**Younger fixture.** Applies to {{ageBands}}.",
    });
    const answers = { ...completeAnswers(), age_band: ["5–10", "13–14"], social_platforms: ["Snapchat"] };
    const pool = [...completePool(), younger];
    const supplier = vi.spyOn(registry, "selectableBlocks").mockReturnValue(pool);
    const result = buildHouseholdPlan(answers, { asOf: AS_OF });
    const apps = result.assembly.slots.find((section) => section.slot === "platform-notes")!.blocks;
    expect(apps.map((block) => block.id)).toEqual(["platform.snapchat.13-14", "platform.snapchat.5-10"]);
    expect(apps.map((block) => block.ageBands)).toEqual([["13-14"], ["5-10"]]);
    expect(result.assembly.fallbackPlatforms).toEqual([]);
    supplier.mockReturnValue([...pool].reverse());
    expect(buildHouseholdPlan(answers, { asOf: AS_OF })).toEqual(result);

    supplier.mockReturnValue([...pool, fixture("platform.snapchat.all", "platform", "platform-notes", {
      platforms: ["snapchat"], weight: 10, body: "**Shared fixture.** For {{ageBands}}.",
    })]);
    const shared = buildHouseholdPlan(answers, { asOf: AS_OF }).assembly.slots
      .find((section) => section.slot === "platform-notes")!.blocks;
    expect(shared).toHaveLength(1);
    expect(shared[0].id).toBe("platform.snapchat.all");
    expect(shared[0].ageBands).toEqual(["5-10", "13-14"]);
  });

  it("names an unserved service/band even when that service has a valid guide for another band", () => {
    supplyPool(completePool().filter((block) => block.id !== "platform.fallback-generic.all"));
    try {
      buildHouseholdPlan({ ...completeAnswers(), age_band: ["5–10", "13–14"], social_platforms: ["Snapchat"] }, { asOf: AS_OF });
      throw new Error("Expected missing service/band coverage");
    } catch (error) {
      expect(error).toBeInstanceOf(InsufficientPlanCoverageError);
      expect((error as InsufficientPlanCoverageError).gaps).toContainEqual({
        code: "missing_platform_guidance", labels: ["Snapchat"],
        applicability: [{ label: "Snapchat", ageBands: ["5-10"] }],
      });
    }
  });

  it("produces identical output/receipt for reordered JSON, bands, selections and block pool", () => {
    const pool = completePool();
    const supplier = vi.spyOn(registry, "selectableBlocks").mockReturnValue(pool);
    const first = buildHouseholdPlan({
      ...completeAnswers(), age_band: ["13–14", "5–10"], social_platforms: ["YouTube", "Snapchat", "Snapchat"],
    }, { asOf: AS_OF });
    supplier.mockReturnValue([...pool].reverse());
    const reordered = Object.fromEntries(Object.entries({
      ...completeAnswers(), age_band: ["5-10", "13-14"], social_platforms: ["Snapchat", "YouTube"],
    }).reverse());
    const second = buildHouseholdPlan(reordered, { asOf: AS_OF });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("matches metadata and age predicates on the same band", () => {
    const inconsistent = fixture("band.inconsistent.5-10", "band", "family-agreement", {
      ageBands: ["5-10"], triggers: [{ key: "age_band", op: "equals", value: "13–14" }],
    });
    expect(blockFires(inconsistent, { age_band: ["5–10", "13–14"] })).toBe(false);
  });

  it("does not serve an older-band guide to a younger-only household", () => {
    const plan = assemblePlan({ age_band: "5–10", social_platforms: ["Snapchat"] }, {
      asOf: AS_OF, pool: completePool(),
    });
    const apps = plan.slots.find((section) => section.slot === "platform-notes")!.blocks;
    expect(apps.map((block) => block.id)).toEqual(["platform.fallback-generic.all"]);
    expect(apps[0].body).toContain("**Snapchat**");
    expect(apps[0].body).not.toContain("13–14");
  });

  it("recognises an equivalent messaging label without inventing social answers in the receipt", () => {
    const pool = completePool();
    const guide = pool.find((block) => block.id === "platform.snapchat.13-14")!;
    const plan = assemblePlan({ age_band: "13–14", messaging_apps: ["Snapchat"] }, { asOf: AS_OF, pool });
    expect(plan.slots.find((section) => section.slot === "platform-notes")!.blocks[0].id).toBe(guide.id);
    expect(plan.log.answerOptions).not.toHaveProperty("social_platforms");
  });

  it("deduplicates an identical block candidate and rejects conflicting same-version bytes", () => {
    const pool = completePool();
    const plan = assemblePlan(completeAnswers(), { asOf: AS_OF, pool: [...pool, { ...pool[1] }] });
    expect(plan.slots.find((section) => section.slot === "top3")!.blocks).toHaveLength(3);
    expect(() => assemblePlan(completeAnswers(), {
      asOf: AS_OF, pool: [...pool, { ...pool[1], body: "Conflicting fixture bytes." }],
    })).toThrow("Conflicting content for the same block version.");
  });
});

describe("coverage failures are explicit and never promote drafts", () => {
  it("reports the real current pool's insufficient first-action coverage", () => {
    try {
      buildHouseholdPlan(completeAnswers(), { asOf: AS_OF });
      throw new Error("Expected insufficient source coverage");
    } catch (error) {
      expect(error).toBeInstanceOf(InsufficientPlanCoverageError);
      expect((error as InsufficientPlanCoverageError).gaps).toContainEqual({ code: "first_actions", required: 3, available: 0 });
    }
  });

  it("does not count a draft, stale or reviewer-invalid action as useful coverage", () => {
    for (const change of [
      { status: "draft" as const }, { reviewBy: "2026-01-01" }, { checkedBy: null },
    ]) {
      const pool = completePool().map((block) => block.id === "action.alpha.all" ? { ...block, ...change } : block);
      const result = assemblePlan(completeAnswers(), { asOf: AS_OF, pool });
      expect(result.slots.find((section) => section.slot === "top3")!.blocks).toHaveLength(2);
    }
  });

  it("reports a missing age-band fragment rather than returning the other band's agreement", () => {
    supplyPool(completePool().filter((block) => block.id !== "band.fixture.5-10"));
    try {
      buildHouseholdPlan({ ...completeAnswers(), age_band: ["5–10", "13–14"] }, { asOf: AS_OF });
      throw new Error("Expected missing-band failure");
    } catch (error) {
      expect(error).toBeInstanceOf(InsufficientPlanCoverageError);
      expect((error as InsufficientPlanCoverageError).gaps).toContainEqual({ code: "age_band", band: "5-10" });
    }
  });

  it("never uses an age-inapplicable or trigger-inapplicable generic fallback", () => {
    for (const change of [
      { ageBands: ["17-18"] },
      { triggers: [{ key: "family_rules", op: "equals" as const, value: "None" }] },
    ]) {
      const pool = completePool().map((block) => block.id === "platform.fallback-generic.all" ? { ...block, ...change } : block);
      const plan = assemblePlan({ ...completeAnswers(), social_platforms: ["YouTube"] }, { asOf: AS_OF, pool });
      expect(plan.fallbackPlatforms).toEqual([]);
      expect(plan.coverage.missingPlatforms).toEqual(["YouTube"]);
    }
  });

  it("reports unsupported hardware instead of using app text or silently omitting it", () => {
    supplyPool(completePool());
    try {
      buildHouseholdPlan({ ...completeAnswers(), devices_used: ["Own laptop/PC", "Smart TV/streaming"] }, { asOf: AS_OF });
      throw new Error("Expected device guidance failure");
    } catch (error) {
      expect(error).toBeInstanceOf(InsufficientPlanCoverageError);
      const gap = (error as InsufficientPlanCoverageError).gaps.find((item) => item.code === "missing_platform_guidance");
      expect(gap).toEqual({ code: "missing_platform_guidance", labels: ["Own laptop/PC", "Smart TV/streaming"],
        applicability: [
          { label: "Own laptop/PC", ageBands: ["13-14"] },
          { label: "Smart TV/streaming", ageBands: ["13-14"] },
        ] });
    }
  });

  it("reports selections beyond the five-note limit", () => {
    supplyPool(completePool());
    try {
      buildHouseholdPlan({ ...completeAnswers(), social_platforms: ["TikTok", "Instagram", "YouTube", "Reddit", "Twitch", "X"] }, { asOf: AS_OF });
      throw new Error("Expected overflow failure");
    } catch (error) {
      expect(error).toBeInstanceOf(InsufficientPlanCoverageError);
      const gap = (error as InsufficientPlanCoverageError).gaps.find((item) => item.code === "platform_limit");
      expect(gap?.code).toBe("platform_limit");
      if (gap?.code === "platform_limit") expect(gap.labels).toHaveLength(1);
    }
  });
});

describe("the existing protected delivery path remains authoritative", () => {
  it("preserves deliverPlan's document API and makes the receipt available without a second assembly", () => {
    supplyPool(completePool());
    const answers = parsePlanDiagnostic(completeAnswers()).answers_jsonb;
    expect(deliverPlan(answers, { asOf: AS_OF })).toEqual(deliverPlanWithReceipt(answers, { asOf: AS_OF }).document);
    const receipt = deliverPlanWithReceipt(answers, { asOf: AS_OF });
    expect(receipt.assembly.log.signpostHash).toBe(signpost.signpostHash());
    expect(receipt.document.sections.filter((section) => section.slot === "emergency")).toHaveLength(1);
  });

  it("stops before loading content when delivery is paused", () => {
    vi.stubEnv("PLAN_GENERATION_PAUSED", "1");
    const load = vi.spyOn(registry, "selectableBlocks");
    expect(() => buildHouseholdPlan(completeAnswers(), { asOf: AS_OF })).toThrow(PlanGenerationPausedError);
    expect(load).not.toHaveBeenCalled();
  });

  it("does not catch or bypass a failed locked-signpost verification", () => {
    supplyPool(completePool());
    vi.spyOn(signpost, "verifySignpost").mockImplementation(() => { throw new Error("Synthetic signpost mismatch"); });
    expect(() => buildHouseholdPlan(completeAnswers(), { asOf: AS_OF })).toThrow("Synthetic signpost mismatch");
  });
});
