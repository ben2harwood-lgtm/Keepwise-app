import { describe, expect, it } from "vitest";
import type { SourceRecord } from "../../../contracts/source";
import type { FirstPhoneChoices } from "../../../lib/first-phone/choices";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { draftLesson, publishedFixture } from "../../../scripts/content/fixture";
import { actionCoverage, currentNotices, householdBriefing, type ChangeNotice } from "../../../features/household-changes/changes";
import { providerHealth, reviewPrompt } from "../../../features/household-changes/review";

const day = "2026-11-27";
const context = { locale: "en-GB", platform: "web", region: "GB", variant: "adult" } as const;
const affected = { id: "CUR-01-L1", version: 1 };
const source: SourceRecord = {
  id: "fictional-source", version: 3, status: "published", claims: ["fictional-correction", "duplicate-correction"],
  url: "https://example.org/fictional-source", consulted: day, sourceUpdated: null,
  supportingSection: "Fictional correction", reviewBy: "2026-12-02",
  review: { reviewer: "Fictional reviewer", scope: "Test only", role: "subject", date: day, outcome: "approved", findings: [] },
  applicability: [{ platform: "any", versions: [], locales: ["en-GB"] }],
  contentHash: "a".repeat(64), licence: "Test data", replacement: null, withdrawalReason: null,
};
const notice: ChangeNotice = {
  id: "fictional-correction", kind: "correction", date: day, affected, context,
  source: { id: source.id, version: source.version }, consultationIds: ["app:roblox"], consequence: "Use the revised practice.",
  replacement: { ...affected, version: 2 },
};
const choices: FirstPhoneChoices = { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: ["roblox"] };

describe("household notices", () => {
  it("requires a current claim source and traces the specific affected version", () => {
    const catalogue = { academy: [], sources: [source] };
    expect(currentNotices(catalogue, [notice], day))
      .toEqual([{ ...notice, sourceUrl: source.url, consultedOn: day, reviewBy: source.reviewBy }]);
    expect(currentNotices({ ...catalogue, sources: [{ ...source, version: 4 }] }, [notice], day)).toEqual([]);
    expect(currentNotices({ ...catalogue, sources: [{ ...source, status: "draft" }] }, [notice], day)).toEqual([]);
    expect(currentNotices({ ...catalogue, sources: [{ ...source, claims: [] }] }, [notice], day)).toEqual([]);
    expect(currentNotices(catalogue, [notice], "2026-12-03")).toEqual([]);
    expect(currentNotices(catalogue, [{ ...notice, date: "2026-11-28" }], day)).toEqual([]);
  });

  it("matches only household choices, respects opt-in, and omits duplicates and unknown software versions", () => {
    const catalogue = { academy: [], sources: [source] };
    const notices = currentNotices(catalogue, [notice, notice, { ...notice, id: "duplicate-correction" }], day);
    const consultations = getHouseholdConsultations();
    expect(householdBriefing(notices, consultations, choices, true)).toHaveLength(1);
    expect(householdBriefing(notices, consultations, choices, false)).toEqual([]);
    expect(householdBriefing(notices, consultations, null, true)).toEqual([]);
    expect(householdBriefing(notices, consultations, { ...choices, apps: ["youtube"] }, true)).toEqual([]);
    expect(householdBriefing(notices.map((row) => ({ ...row, context: { ...context, version: "26" } })),
      consultations, choices, true)).toEqual([]);
  });

  it("closes old advice and exposes only an exact current replacement", () => {
    const old = publishedFixture(draftLesson(affected.id), day);
    const next = publishedFixture(draftLesson(affected.id), day);
    next.content.version = 2;
    const catalogue = { academy: [old, next], sources: [source] };
    expect(actionCoverage(catalogue, affected, context, day, [])).toMatchObject({ state: "current", record: old });
    expect(actionCoverage(catalogue, affected, context, day, [notice]))
      .toMatchObject({ state: "correction", replacement: next });
    const withdrawn = { ...notice, kind: "withdrawal" } as const;
    const output = actionCoverage({ ...catalogue, academy: [old] }, affected, context, day, [withdrawn]);
    expect(output).toMatchObject({ state: "withdrawn", replacement: undefined });
    expect(output).not.toHaveProperty("record");
    expect(actionCoverage({ ...catalogue, sources: [] }, affected, context, day, [notice]))
      .toEqual({ state: "correction", notice: undefined, replacement: undefined });
    expect(actionCoverage(catalogue, affected, context, day, [notice, { ...notice, affected: next.content }]))
      .toMatchObject({ state: "correction", replacement: undefined });
  });

  it("has distinct stale and unknown states and never guesses the latest version", () => {
    const current = publishedFixture(draftLesson(affected.id), day);
    const catalogue = { academy: [current], sources: [] };
    expect(actionCoverage(catalogue, affected, context, "2026-11-28", [])).toMatchObject({ state: "stale" });
    expect(actionCoverage(catalogue, { ...affected, version: 2 }, context, day, [])).toEqual({ state: "unknown" });
    expect(actionCoverage({ ...catalogue, academy: [] }, affected, context, day, [])).toEqual({ state: "unknown" });
  });

  it("assigns a review date only from a chosen event and a valid day", () => {
    expect(reviewPrompt("travel", day)).toMatchObject({ reviewOn: "2026-12-27", label: "Travel" });
    expect(reviewPrompt("new-device", "2026-02-30")).toBeNull();
  });

  it("shows missing, disconnected, expired and outage states apart from a current connection report", () => {
    const evidence = { status: "connected", checkedOn: day, expiresOn: day, sourceUrl: source.url } as const;
    expect(providerHealth(undefined, day).state).toBe("unknown");
    expect(providerHealth(evidence, day).state).toBe("connected");
    expect(providerHealth({ ...evidence, status: "outage" }, day).state).toBe("outage");
    expect(providerHealth(evidence, "2026-11-28").state).toBe("stale");
    expect(providerHealth({ ...evidence, status: "disconnected" }, "2026-11-28").state).toBe("disconnected");
    expect(providerHealth({ ...evidence, expiresOn: "2026-11-26" }, day).state).toBe("unknown");
  });
});
