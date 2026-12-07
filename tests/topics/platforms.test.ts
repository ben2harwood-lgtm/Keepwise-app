import { describe, expect, it } from "vitest";
import { areaFor, getPlatformEntries, getPlatformEntry } from "../../lib/topics/platforms";
import { getArea } from "../../lib/topics/areas";
import { ageBandLabel, checkedLabel } from "../../components/topics/PlatformEntryPage";

describe("platform entry pages (KW-AG-102)", () => {
  const entries = getPlatformEntries();

  it("has 19 entries with unique slugs, including the gate samples", () => {
    expect(entries).toHaveLength(19);
    expect(new Set(entries.map((e) => e.slug)).size).toBe(19);
    expect(getPlatformEntry("roblox")).toBeDefined();
    expect(getPlatformEntry("whatsapp")).toBeDefined();
  });

  it("never carries a guide body", () => {
    for (const e of entries) expect(Object.keys(e), e.slug).not.toContain("body");
  });

  it("returns undefined for an unknown slug", () => {
    expect(getPlatformEntry("nope")).toBeUndefined();
  });

  it("has a short non-empty name for every entry, sorted by name", () => {
    for (const e of entries) {
      expect(e.name.length, e.slug).toBeGreaterThan(0);
      expect(e.name.length, e.slug).toBeLessThanOrEqual(e.title.length);
    }
    expect(getPlatformEntry("roblox")?.name).toBe("Roblox");
    const names = entries.map((e) => e.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en-GB")));
  });

  it("writes ages and dates the UK way", () => {
    expect(ageBandLabel("13-14")).toBe("13 to 14");
    expect(checkedLabel("2026-06-20")).toBe("20 June 2026");
  });

  it("puts every platform in a real area, devices and AI where they belong", () => {
    for (const e of entries) expect(getArea(e.areaSlug), e.slug).toBeDefined();
    expect(areaFor(getPlatformEntry("roblox")!).slug).toBe("apps-games-and-social");
    expect(areaFor(getPlatformEntry("broadband-router")!).slug).toBe("devices-and-home");
    expect(areaFor(getPlatformEntry("ai-chatbots")!).slug).toBe("ai");
  });
});
