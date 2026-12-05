import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { type SourceRecord } from "../../../contracts/source";
import { parseWorkflow, readEligibleWorkflow, type Workflow, type WorkflowContext } from "../../../contracts/workflow";
import { compileCatalogue } from "../../../scripts/content/compile";

// Dated fictional evidence only; these identities are not actual review/publication decisions.
const DAY = "2026-12-02";
const context: WorkflowContext = { platform: "macos", version: "25A12", locale: "en-GB", region: "GB" };
const applicability = [{ platform: "macos", versions: ["25A12"], locales: ["en-GB"], region: "GB" }];
const review = {
  reviewer: "Synthetic fixture reviewer", role: "subject" as const, scope: "Fictional book club fixture only.",
  date: "2026-12-01", outcome: "approved" as const, findings: [],
};
const source: SourceRecord = {
  id: "synthetic-workflow-source", version: 1, status: "published", claims: ["fictional-meeting-date"],
  url: "https://example.invalid/fictional-calendar", supportingSection: "Synthetic meeting date",
  consulted: "2026-12-01", sourceUpdated: null, applicability, reviewBy: "2026-12-31", review,
  contentHash: "ab".repeat(32), replacement: null, withdrawalReason: null, licence: "Synthetic fixture only",
};
const legacy: Workflow = {
  id: "synthetic-workflow", capabilityId: "KW012", version: 1, title: "Fictional book club time change",
  status: "draft", sources: [{ id: source.id, version: source.version }], firstStepId: "start",
  scope: "Synthetic meeting reminder only.", steps: [
    { id: "start", prompt: "Check the fictional calendar?", choices: [
      { id: "check", label: "Check separately", nextStepId: "stop" },
    ], guidance: null, completion: null, actionId: null },
    { id: "stop", prompt: "Pause here.", choices: [], guidance: "Use the fictional calendar.", completion: "pause", actionId: null },
  ],
};
const published: Workflow = {
  ...legacy, status: "published", review, reviewBy: "2026-12-31", effectiveDate: DAY, applicability,
};
function eligible(value: unknown = published, sources: SourceRecord[] = [source], target = context, day = DAY) {
  return readEligibleWorkflow(value, sources, target, day);
}
function without(value: Workflow, field: keyof Workflow) {
  const copy: Record<string, unknown> = { ...value };
  delete copy[field];
  return copy;
}
function jsonFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? jsonFiles(path) : path.endsWith(".json") ? [path] : [];
  }).sort();
}

describe("additive workflow review contract", () => {
  it("preserves legacy draft/held shapes without inserting metadata or mutating inputs", () => {
    for (const status of ["draft", "held"] as const) {
      const value = Object.freeze({ ...legacy, status });
      expect(parseWorkflow(value)).toBe(value);
      expect(eligible(value)).toBeNull();
      expect(Object.keys(value)).toEqual(Object.keys(legacy));
    }
  });

  it("reads all 17 existing workflows unchanged and keeps them ineligible", () => {
    const files = jsonFiles(join(process.cwd(), "content/workflows"));
    expect(files).toHaveLength(17);
    const statuses: Record<string, number> = {};
    for (const file of files) {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      expect(parseWorkflow(raw), file).toBe(raw);
      expect(eligible(raw), file).toBeNull();
      statuses[raw.status] = (statuses[raw.status] ?? 0) + 1;
    }
    expect(statuses).toEqual({ draft: 9, held: 8 });
  });

  it.each(["review", "reviewBy", "effectiveDate", "applicability"] as const)(
    "rejects published evidence missing %s while preserving legacy nonpublished data", (field) => {
      expect(parseWorkflow(without(published, field))).toBeNull();
      expect(eligible(without(published, field))).toBeNull();
    },
  );

  it.each([
    { review: null }, { reviewBy: null }, { effectiveDate: null }, { applicability: [] }, { sources: [] },
    { review: { ...review, outcome: "held" } }, { review: { ...review, outcome: "withdrawn" } },
    { review: { ...review, date: "2026-12-03" } }, { reviewBy: "2026-12-01" },
    { reviewBy: "2026-02-30" }, { effectiveDate: "2026-11-31" },
    { review: { ...review, reviewer: " " } }, { review: { ...review, role: "invented-role" } },
    { review: { ...review, date: "2026-12-01T00:00:00Z" } },
    { review: { ...review, approval: true } }, { applicability: [{ ...applicability[0], platform: "" }] },
    { applicability: [{ ...applicability[0], unknown: "field" }] },
  ])("rejects incomplete, unapproved, invalid or contradictory metadata: %o", (change) => {
    expect(parseWorkflow({ ...published, ...change })).toBeNull();
  });

  it("validates optional metadata on drafts/held too, while allowing a pending review", () => {
    expect(parseWorkflow({ ...published, status: "held", review: { ...review, outcome: "held" } })).not.toBeNull();
    expect(parseWorkflow({ ...legacy, review: null, reviewBy: null, effectiveDate: null })).not.toBeNull();
    expect(parseWorkflow({ ...legacy, reviewBy: "2026-02-30" })).toBeNull();
    expect(parseWorkflow({ ...legacy, reviewBy: "2026-11-30", review })).toBeNull();
  });

  it("retains strict field, descriptor and dense-array validation", () => {
    expect(parseWorkflow({ ...published, publishPermission: true })).toBeNull();
    expect(parseWorkflow({ ...published, review: Object.create(review) })).toBeNull();
    expect(parseWorkflow({ ...published, applicability: new Array(1) })).toBeNull();
    const accessor = Object.defineProperty({ ...published }, "review", {
      enumerable: true, get() { throw new Error("Must not invoke authored accessors"); },
    });
    expect(parseWorkflow(accessor)).toBeNull();
    expect(parseWorkflow({ ...published, steps: [{ ...legacy.steps[0], execute: "live-action" }] })).toBeNull();
  });

  it("preserves finite, reachable branches and rejects duplicate or missing references", () => {
    const start = legacy.steps[0];
    const stop = legacy.steps[1];
    const choose = (nextStepId: string) => ({ ...start, choices: [{ ...start.choices[0], nextStepId }] });
    for (const steps of [
      [choose("start"), stop], [choose("missing"), stop], [start, stop, { ...stop, id: "orphan" }],
      [start, stop, stop], [{ ...start, choices: [start.choices[0], start.choices[0]] }, stop],
      [start, { ...stop, guidance: null }], [start, { ...stop, completion: null }],
      [{ ...start, completion: "pause", guidance: "Cannot both branch and terminate." }, stop],
    ]) expect(parseWorkflow({ ...published, steps })).toBeNull();
    const chain = (length: number): Workflow["steps"] => Array.from({ length }, (_, index) => index === length - 1
      ? { ...stop, id: `step-${index}` }
      : { ...start, id: `step-${index}`, choices: [{ ...start.choices[0], nextStepId: `step-${index + 1}` }] });
    expect(parseWorkflow({ ...published, firstStepId: "step-0", steps: chain(60) })).not.toBeNull();
    expect(parseWorkflow({ ...published, firstStepId: "step-0", steps: chain(61) })).toBeNull();
  });
});

describe("dated applicable workflow evidence reader", () => {
  it("returns matching evidence at inclusive date boundaries without changing its status or fields", () => {
    expect(parseWorkflow(published)).toBe(published);
    expect(eligible()).toBe(published);
    expect(eligible(published, [source], context, "2026-12-31")).toBe(published);
    expect(eligible(published, [source], { ...context, locale: "en-gb" })).toBe(published);
    const before = JSON.stringify([published, source]);
    eligible();
    expect(JSON.stringify([published, source])).toBe(before);
  });

  it.each(["draft", "held", "withdrawn"] as const)("does not select a %s workflow", (status) => {
    expect(parseWorkflow({ ...published, status })).not.toBeNull();
    expect(eligible({ ...published, status })).toBeNull();
  });

  it("keeps structural parsing separate from stale/future eligibility", () => {
    const stale = { ...published, reviewBy: "2026-12-02" };
    const future = { ...published, effectiveDate: "2026-12-03" };
    expect(parseWorkflow(stale)).not.toBeNull();
    expect(parseWorkflow(future)).not.toBeNull();
    expect(eligible(stale, [source], context, "2026-12-03")).toBeNull();
    expect(eligible(future)).toBeNull();
    expect(eligible({ ...published, effectiveDate: "2026-12-03", review: { ...review, date: "2026-12-03" } })).toBeNull();
  });

  it.each([
    { platform: "ios" }, { version: "other" }, { version: undefined },
    { region: "US" }, { region: undefined }, { locale: "fr-FR" },
  ])("requires workflow applicability to match the explicit target: %o", (change) => {
    expect(eligible(published, [source], { ...context, ...change })).toBeNull();
  });

  it("allows explicit any-platform/unversioned evidence and never infers unsupported scope", () => {
    const broad = [{ platform: "any", versions: [], locales: ["en-GB"] }];
    const workflow = { ...published, applicability: broad };
    const broadSource = { ...source, applicability: broad };
    expect(eligible(workflow, [broadSource], { platform: "ios", locale: "en-GB" })).toBe(workflow);
    expect(eligible(workflow, [source], { platform: "ios", locale: "en-GB" })).toBeNull();
  });

  it("requires every source's exact version, rejects missing and ambiguous source records", () => {
    expect(eligible(published, [])).toBeNull();
    expect(eligible(published, [{ ...source, version: 2 }])).toBeNull();
    expect(eligible(published, [{ ...source, id: "different-source" }])).toBeNull();
    expect(eligible(published, [source, source])).toBeNull();
    expect(eligible({ ...published, sources: [...published.sources, { id: "missing", version: 1 }] })).toBeNull();
    expect(eligible(published, [source, { ...source, version: 2 }])).toBe(published);
  });

  it.each([
    { ...source, status: "withdrawn", withdrawalReason: "Synthetic withdrawal" },
    { ...source, status: "withdrawn", withdrawalReason: null },
    { ...source, status: "withdrawn", withdrawalReason: "" },
    { ...source, status: "withdrawn", withdrawalReason: "Synthetic withdrawal", reviewBy: "invalid" },
    { id: source.id, version: source.version, status: "withdrawn" },
  ])("fails closed on conflicting same-identity withdrawals in either order: %o", (withdrawal) => {
    const candidate = withdrawal as SourceRecord;
    expect(eligible(published, [source, candidate])).toBeNull();
    expect(eligible(published, [candidate, source])).toBeNull();
  });

  it("requires valid source inputs without treating valid unrelated held evidence as a conflict", () => {
    const unrelated: SourceRecord = { ...source, id: "unrelated-source", status: "held" };
    expect(eligible(published, [source, unrelated])).toBe(published);
    expect(eligible(published, [unrelated, source])).toBe(published);
    const malformed = { ...unrelated, supportingSection: "" };
    expect(eligible(published, [source, malformed])).toBeNull();
    expect(eligible(published, [malformed, source])).toBeNull();
  });

  it.each([
    { status: "draft" }, { status: "held" }, { status: "withdrawn", withdrawalReason: "Synthetic withdrawal" },
    { review: null }, { review: { ...review, outcome: "held" } },
    { consulted: "2026-12-03", review: { ...review, date: "2026-12-03" } },
    { review: { ...review, date: "2026-12-03" } }, { reviewBy: "2026-12-01" },
    { replacement: { id: source.id, version: 2 } }, { supportingSection: "" },
    { applicability: [{ ...applicability[0], platform: "ios" }] },
    { applicability: [{ ...applicability[0], versions: ["other"] }] },
    { applicability: [{ ...applicability[0], locales: ["fr-FR"] }] },
    { applicability: [{ ...applicability[0], region: "US" }] },
  ])("does not accept unavailable, stale, future or inapplicable source evidence: %o", (change) => {
    expect(eligible(published, [{ ...source, ...change } as SourceRecord])).toBeNull();
  });

  it.each(["2026-02-30", "", "2026-12-02T00:00:00Z"])("rejects an invalid eligibility day %s", (day) => {
    expect(eligible(published, [source], context, day)).toBeNull();
  });

  it("rejects malformed or unknown context fields rather than widening applicability", () => {
    expect(eligible(published, [source], { ...context, locale: "" })).toBeNull();
    expect(eligible(published, [source], { ...context, admin: true } as WorkflowContext)).toBeNull();
  });

  it("leaves FIN-CONTENT's compiler publication guard in force even for matching evidence", () => {
    const root = mkdtempSync(join(tmpdir(), "keepwise-fin-contract-"));
    try {
      for (const [file, record] of [
        ["content/sources/synthetic-workflow-source.json", source],
        ["content/workflows/synthetic-workflow.json", published],
      ] as const) {
        const path = join(root, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, JSON.stringify(record));
      }
      expect(eligible()).toBe(published);
      expect(() => compileCatalogue(root, DAY)).toThrow("Workflow publication requires a contract for dated review and applicability");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
