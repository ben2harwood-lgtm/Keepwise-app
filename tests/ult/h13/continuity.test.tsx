import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ContinuityPackScreen from "../../../features/continuity-pack/ui";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import source from "../../../content/sources/contact-move/h13-google-recovery-phone.json";
import { moveDependencies } from "../../../features/contact-move/dependencies";
import { manifest as moveManifest } from "../../../features/contact-move/manifest";
import { changeTrack, moveGap, moveText, nextStep } from "../../../features/contact-move/plan";
import { emptyMove, emptyTrack, readSlice, STEPS } from "../../../features/contact-move/state";
import { manifest as packManifest } from "../../../features/continuity-pack/manifest";
import {
  authorityGap, canRehearse, DEATH_AND_INCAPACITY_SCENARIOS_ENABLED, GOV_UK, packText, SCENARIOS, scenarioIds,
} from "../../../features/continuity-pack/pack";
import lpa from "../../../content/sources/continuity-pack/continuity-govuk-lasting-power-of-attorney.json";
import afterDeath from "../../../content/sources/continuity-pack/continuity-govuk-when-someone-dies.json";
import type { RecoveryMap } from "../../../features/recovery-map/state";
import { parseBackupFile } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";

const day = "2026-11-27";
const later = "2026-12-04";
const schema: MemberSchema = {
  lessonKeys: [], tools: [], practice: [], phoneStepKeys: [], sliceReaders: { "contact-move": readSlice },
};

function startMove() {
  const inventoried = changeTrack(emptyTrack(), { kind: "inventory" }, day);
  return changeTrack(inventoried, { kind: "fallback", fallback: "works-separately" }, day);
}

describe("phone number and email move", () => {
  it("prioritises a saved map's affected categories and uses the marked example when absent", () => {
    const map: RecoveryMap = {
      startingPoints: { "primary-phone": "independent", "mobile-account": "independent", "cloud-account": "dependent" },
      routes: [{ target: "cloud-account", required: "primary-phone", also: null, certainty: "known" }],
      access: [],
    };
    expect(moveDependencies("phone", map)).toMatchObject({
      source: "Saved recovery map", entries: [
        { id: "cloud-account", priority: true },
        { id: "mobile-account", priority: false },
      ],
    });
    expect(moveDependencies("email", map).entries.find(({ id }) => id === "cloud-account")).toMatchObject({
      priority: false, detail: "Modelled alternative via Primary phone.",
    });
    expect(moveDependencies("phone", null).source).toBe("Fictional recovery map");
  });

  it("does not advance a circular or unknown backup, skip a prerequisite, or abandon the current method", () => {
    const inventoried = changeTrack(emptyTrack(), { kind: "inventory" }, day);
    for (const fallback of ["unknown", "depends-on-move"] as const) {
      const track = changeTrack(inventoried, { kind: "fallback", fallback }, day);
      expect(changeTrack(track, { kind: "advance", step: "recovery" }, day)).toBe(track);
      expect(moveGap(track)).toContain("The existing working method stays");
    }
    const started = startMove();
    expect(changeTrack(started, { kind: "advance", step: "invitations" }, day)).toBe(started);
    const first = changeTrack(started, { kind: "advance", step: "recovery" }, day);
    const paused = changeTrack(first, { kind: "fallback", fallback: "unknown" }, day);
    expect(nextStep(paused)).toBeUndefined();
    expect(paused.steps.recovery).toBe("pending");
  });

  it("resumes a dated pending replacement from the shared backup and keeps the two moves separate", () => {
    const pending = changeTrack(startMove(), { kind: "advance", step: "recovery" }, day);
    const move = { ...emptyMove(), phone: pending };
    const restored = parseBackupFile(JSON.stringify({
      version: 2, member: { version: 2, lessons: {}, tools: {}, practice: {}, slices: { "contact-move": move } },
      choices: null, progress: { version: 2, activeStage: "today", completed: {} },
    }), schema);
    const parsed = restored?.member.version === 2 ? readSlice(restored.member.slices["contact-move"]) : null;
    expect(parsed).toEqual(move);
    expect(parsed?.email).toEqual(emptyTrack());
    expect(parsed?.phone.steps.recovery).toBe("pending");
    expect(nextStep(parsed!.phone)).toBe("recovery");
    expect(moveText("phone", parsed!.phone, later, moveDependencies("phone", null))).toContain("Timing unknown");
    const resumed = changeTrack(parsed!.phone, { kind: "advance", step: "recovery" }, later);
    expect(nextStep(resumed)).toBe("authentication");
    expect(resumed.updatedOn).toBe(later);
  });

  it("rejects extra data and impossible order on import and keeps limits in finished output", () => {
    const started = startMove();
    expect(readSlice({ ...emptyMove(), email: { ...started, address: "example" } })).toBeNull();
    expect(readSlice({ ...emptyMove(), email: { ...started, steps: { ...started.steps, "sign-in": "confirmed" } } })).toBeNull();
    let track = started;
    for (const step of STEPS) {
      track = changeTrack(track, { kind: "advance", step }, day);
      if (track.steps[step] === "pending") track = changeTrack(track, { kind: "advance", step }, day);
    }
    expect(nextStep(track)).toBeUndefined();
    const output = moveText("email", track, day, moveDependencies("email", null));
    expect(output).toContain("Fictional email address move checklist");
    expect(output).toContain("Actual dependencies and provider timing remain unknown");
    expect(output).toContain("The existing working method stays");
  });
});

describe("continuity pack", () => {
  it("only reports completion for the selected, consented temporary-absence drill", () => {
    const chosen = ["device-routine"] as const;
    expect(canRehearse("away", true, [...chosen], "device-routine")).toBe(true);
    expect(canRehearse("away", true, [...chosen], "learning-plan")).toBe(false);
    expect(packText(day, "away", [...chosen], true, "device-routine", true)).toContain("Marked complete by you");
    const lackOfConsent = packText(day, "away", [...chosen], false, "device-routine", true);
    expect(lackOfConsent).toContain("waiting for the other adult to agree");
    expect(lackOfConsent).not.toContain("Marked complete");
    for (const scenario of ["incapacity", "death"] as const) {
      const output = packText(day, scenario, [...chosen], true, "device-routine", true);
      expect(output).toContain("The drill is paused.");
      expect(output).toContain("Drill completion remains open");
      expect(output).not.toContain("Marked complete");
    }
  });

  it("exports only selected cards with a creation date and boundary", () => {
    const output = packText(day, "away", ["learning-plan"], true, "learning-plan", true);
    expect(output).toContain(day);
    expect(output).toContain("Find the offline study activity");
    expect(output).not.toContain("Find the tablet routine");
    expect(output).toContain("gives no account access");
    expect(output).toContain("Created in this browser on");
  });

  it("registers only draft, dark previews and a source with pending human review", () => {
    expect(parseCapabilityManifest(packManifest)).toMatchObject({ release: "dark", reviewStatus: "draft" });
    // contact-move is withdrawn: folded into recovery-map (focused release).
    expect(parseCapabilityManifest(moveManifest)).toMatchObject({ release: "dark", reviewStatus: "withdrawn" });
    expect(parseSourceRecord(source)).toMatchObject({ status: "draft", review: null });
    expect(moveManifest.sourceIds).toContain(source.id);
  });

  it("keeps the illness and death examples off until Ben decides", () => {
    expect(DEATH_AND_INCAPACITY_SCENARIOS_ENABLED).toBe(false);
    expect(scenarioIds).toEqual(["away"]);
    expect(Object.keys(SCENARIOS)).toEqual(["away"]);
    const output = packText(day, "away", ["device-routine"], true, "device-routine", true);
    expect(output).not.toMatch(/died|death|unable to act|incapacity/i);
  });

  it("says nothing about waiting for agreement before a card is chosen", () => {
    expect(authorityGap("away", false, [])).toBeNull();
    expect(authorityGap("away", false, ["device-routine"])).toContain("waiting for the other adult");
  });

  it("cites the GOV.UK pages it points to", () => {
    for (const record of [lpa, afterDeath]) expect(parseSourceRecord(record)).toMatchObject({ status: "draft", review: null });
    expect(packManifest.sourceIds).toEqual([GOV_UK.attorney.id]);
    expect([lpa.url, afterDeath.url]).toEqual([GOV_UK.attorney.url, GOV_UK.death.url]);
    expect(packManifest.dependencies).toEqual([]);
  });

  it("opens without the orphan waiting line or any illness or death wording", () => {
    const html = renderToStaticMarkup(<ContinuityPackScreen />);
    expect(html).not.toContain("waiting for the other adult");
    expect(html).not.toMatch(/died|death|unable to act/i);
    expect(html).toContain("is not legal authority");
    expect(html).toContain("https://www.gov.uk/power-of-attorney");
    expect(html).not.toContain("style=");
  });
});
