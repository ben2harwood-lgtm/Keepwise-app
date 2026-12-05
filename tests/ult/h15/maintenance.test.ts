import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { householdBriefing, type DatedNotice } from "../../../features/household-changes/changes";
import { emptyHome, toggleConfirmation } from "../../../features/household-home/state";
import { manifest } from "../../../features/household-maintenance/manifest";
import { compileSession, sessionText } from "../../../features/household-maintenance/session";
import { emptyPreferences, readSlice, type Preferences } from "../../../features/household-maintenance/state";

const day = "2026-11-27";
const prefs: Preferences = { version: 1, goals: ["notifications", "permissions", "recheck"], quiet: false };

describe("household maintenance session", () => {
  it("starts empty and explains one relevant action per chosen goal", () => {
    expect(compileSession(emptyPreferences(), null, false, day)).toEqual([]);
    const items = compileSession(prefs, null, false, day);
    expect(items).toHaveLength(3);
    expect(items.every(({ why }) => why.startsWith("You chose"))).toBe(true);
    expect(items.map(({ id }) => id)).toEqual(["goal-notifications", "goal-permissions", "goal-recheck"]);
  });

  it("uses examples only when explicitly chosen and relevant, and honours quiet mode", () => {
    expect(compileSession(prefs, null, true, day).map(({ id }) => id)).toEqual([
      "fixture-source-change-2026-11-27", "goal-permissions", "fixture-sample-recheck-2026-11-24",
    ]);
    const quiet = compileSession({ ...prefs, quiet: true }, null, true, day);
    expect(quiet.map(({ id }) => id)).toEqual([
      "goal-notifications", "goal-permissions", "fixture-sample-recheck-2026-11-24",
    ]);
    expect(compileSession({ ...prefs, goals: ["permissions"] }, null, true, day).map(({ id }) => id))
      .toEqual(["goal-permissions"]);
    expect(compileSession(prefs, null, true, "2026-11-24").some(({ id }) => id.startsWith("fixture"))).toBe(false);
  });

  it("reads relevant unresolved H1 actions and leaves current completion records alone", () => {
    const home = { ...emptyHome(), event: "new-device" as const };
    const unresolved = compileSession(prefs, home, false, day);
    expect(unresolved.find(({ goal }) => goal === "permissions")).toMatchObject({
      id: "home-app-decision-1-open", why: expect.stringContaining("open in your household plan"),
    });
    const completed = toggleConfirmation(home, "app-decision", day);
    expect(compileSession(prefs, completed, false, day).find(({ goal }) => goal === "permissions")?.id)
      .toBe("goal-permissions");
    expect(completed.confirmations).toHaveLength(1);
  });

  it("uses only a matching, current H9 notice for the exact chosen H1 action revision", () => {
    const home = toggleConfirmation({ ...emptyHome(), event: "new-device" }, "app-decision", day);
    const notice: DatedNotice = {
      id: "fixture-app", kind: "withdrawal", date: day, source: { id: "source", version: 1 },
      affected: { id: "new-app-decision", version: 1 },
      context: { platform: "web", locale: "en-GB", variant: "adult" },
      consultationIds: ["app:youtube"], consequence: "Example guidance has changed.",
      sourceUrl: "https://example.invalid", consultedOn: day, reviewBy: "2026-12-01",
    };
    const choices = { childPhone: "android", parentPhone: "iphone", ageBand: "11-12", apps: ["youtube"] } as const;
    const matches = householdBriefing([notice], [{
      id: "app:youtube", app: "youtube", href: notice.sourceUrl, title: "Example", consultedOn: day,
    }], { ...choices, apps: [...choices.apps] }, true);
    const permission = (change: DatedNotice[], options = prefs, date = day) =>
      compileSession(options, home, false, date, change).find(({ goal }) => goal === "permissions")?.id;
    expect(permission(matches)).toBe("change-fixture-app");
    expect(permission(matches, { ...prefs, quiet: true })).toBe("goal-permissions");
    expect(permission(matches, prefs, "2026-12-02")).toBe("goal-permissions");
    expect(permission([{ ...notice, affected: { ...notice.affected, version: 2 } }])).toBe("goal-permissions");
    expect(home.confirmations).toHaveLength(1);
  });

  it("carries a dated output with marks and gaps, and rejects extra saved fields", () => {
    const actions = compileSession(prefs, null, true, day);
    const output = sessionText(prefs, actions, ["goal-permissions"], true, day);
    expect(output).toContain(day);
    expect(output).toContain("Marked complete by you");
    expect(output).toContain("Open.");
    expect(output).toContain("Current device and provider conditions remain unknown");
    expect(readSlice({ ...prefs, quiet: "true" })).toBeNull();
    expect(readSlice({ ...prefs, contacts: [] })).toBeNull();
    expect(readSlice({ ...prefs, goals: ["notifications", "notifications"] })).toBeNull();
    expect(parseCapabilityManifest(manifest)).toMatchObject({ release: "dark", reviewStatus: "draft" });
  });
});
