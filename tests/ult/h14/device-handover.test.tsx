import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIRST_HOUR_LINES } from "../../../lib/safety/help-page-lines";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { emptyBackup, parseBackupFile } from "../../../lib/member/state";
import { getMemberSchema } from "../../../lib/member/content";
import { makerGuidance } from "../../../features/device-handover/guidance";
import { manifest } from "../../../features/device-handover/manifest";
import { checkBoundary, compareHandoverExample, stepsFor } from "../../../features/device-handover/model";
import { changeScenario, emptyHandover, readSlice, toggleStep } from "../../../features/device-handover/state";
import { HandoverView } from "../../../features/device-handover/ui/studio";

const day = "2026-11-27";

describe("fictional device handover", () => {
  it("has one strict, dark registration linked to the existing backup drill", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW110", slug: "device-handover", dependencies: ["KW108"], reviewStatus: "draft", release: "dark" });
  });

  it("uses distinct owner and recipient steps and isolates permanent-transfer guidance", () => {
    expect(stepsFor("lend", "donor")).toContain("owner-return");
    expect(stepsFor("transfer", "donor")).toContain("owner-stop");
    expect(stepsFor("sell", "recipient")).not.toContain("owner-recovery");
    expect(stepsFor("recycle", "recipient")).toContain("recipient-recycle");
    expect(makerGuidance("lend", "apple").links).toEqual([]);
    expect(makerGuidance("lend", "android").links.map(({ id }) => id)).toEqual(["handover-android-users"]);
    expect(makerGuidance("sell", "apple")).toMatchObject({ ownerOnly: true, links: [{ consultedOn: day, href: "https://support.apple.com/en-gb/109511" }] });
    expect(makerGuidance("transfer", "android").links.map(({ id }) => id)).toEqual(["handover-android-accounts", "handover-android-reset"]);
    expect(makerGuidance("recycle", "other").links).toEqual([]);
  });

  it("distinguishes all synthetic remnant surfaces and an incomplete inspection", () => {
    for (const id of ["owner-account", "owner-session", "owner-item"] as const) {
      const result = checkBoundary(id);
      expect(result.checks.filter(({ outcome }) => outcome === "Owner item shown")).toEqual([
        expect.objectContaining({ id }),
      ]);
      expect(result.next).toMatch(/Pause the handover/);
    }
    expect(checkBoundary("limited").checks.filter(({ outcome }) => outcome === "Unknown in this example")).toHaveLength(2);
    expect(checkBoundary("limited").next).toMatch(/could not be examined/);
    expect(checkBoundary("none").next).toMatch(/own owner-led review/);
  });

  it("uses T4 to measure the generated matching and changed samples", async () => {
    const matching = await compareHandoverExample("matching");
    const changed = await compareHandoverExample("changed");
    expect(matching).toMatchObject({ check: "sample-file-comparison", outcome: "match", adultReportedLocation: "not-provided" });
    expect(changed).toMatchObject({ check: "sample-file-comparison", outcome: "different", adultReportedLocation: "not-provided" });
    expect(matching.sampleId).not.toBe(changed.sampleId);
    expect(matching.referenceSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("reopens the same rehearsal through S2 and clears old marks when the scope changes", () => {
    const owner = toggleStep(emptyHandover(), "owner-copy", day);
    const recipient = toggleStep({ ...owner, role: "recipient" }, "recipient-scope", day);
    const finished = { ...recipient, boundary: { example: "owner-item", day } } as const;
    const schema = { ...getMemberSchema(), sliceReaders: { "device-handover": readSlice } };
    const backup = emptyBackup(schema);
    if (backup.version !== 2) throw new Error("Expected a sliced backup");
    backup.member.slices["device-handover"] = finished;
    const roundTrip = parseBackupFile(JSON.stringify(backup), schema);
    expect(roundTrip).toEqual(backup);
    expect(toggleStep(recipient, "owner-copy", day)).toBe(recipient);
    expect(changeScenario(finished, "lend", "apple")).toBe(finished);
    expect(changeScenario(finished, "sell", "apple")).toMatchObject({
      kind: "sell", role: "recipient", marks: { donor: [], recipient: [] }, boundary: null,
    });
  });

  it("rejects private free text, impossible dates, cross-role marks and invented observations", () => {
    const state = emptyHandover();
    expect(readSlice(readSlice(state))).toEqual(state);
    for (const input of [
      { ...state, donorName: "Fictional" },
      { ...state, device: "Personal phone" },
      { ...state, boundary: { day, example: "owner-account", verified: true } },
      { ...state, boundary: { day: "2026-02-30", example: "owner-account" } },
      { ...state, marks: { donor: [{ step: "recipient-scope", day }], recipient: [] } },
      { ...state, marks: { donor: [{ step: "owner-copy", day }, { step: "owner-copy", day }], recipient: [] } },
    ]) expect(readSlice(input)).toBeNull();
  });

  it("renders only the selected role’s evidence and keeps setup actions rehearsal-only", () => {
    const owner = toggleStep({ ...emptyHandover(), kind: "sell" }, "owner-copy", day);
    const actions = { onScenario: () => {}, onRole: () => {}, onToggle: () => {}, onBoundary: () => {} };
    const donor = renderToStaticMarkup(<HandoverView state={owner} ready message="" {...actions} />);
    expect(donor).toMatch(/Owner checklist|Owner rehearsal record/);
    expect(donor).toContain("Marked complete by you");
    expect(donor).toContain('href="/library/x/backup-restore-drill"');
    expect(donor).toContain('href="/library/first-phone/pack"');
    expect(donor).toMatch(/<details><summary>Owner only/);
    expect(donor).not.toMatch(/input type="file"|<form/);

    const state = { ...owner, role: "recipient", boundary: { day, example: "owner-session" } } as const;
    const recipient = renderToStaticMarkup(<HandoverView state={state} ready message="" {...actions} />);
    expect(recipient).toMatch(/Recipient checklist|Recipient rehearsal record/);
    expect(recipient).toContain("Observed by the fictional boundary check");
    expect(recipient).toContain("App session list · Owner item shown");
    expect(recipient).not.toMatch(/Owner checklist|marked complete by you|backup-restore-drill|support.apple.com/i);
  });

  it("says what this browser keeps and offers a clear only where the page saves (full launch, tools group 1)", () => {
    const actions = { onScenario: () => {}, onRole: () => {}, onToggle: () => {}, onBoundary: () => {} };
    const withClear = renderToStaticMarkup(<HandoverView state={emptyHandover()} ready message="" {...actions} onClear={() => {}} />);
    expect(withClear).toContain("included in the household backup file when you download it from Household");
    expect(withClear).toContain("Anyone who uses this browser profile can see them.");
    expect(withClear).toContain(">Clear this rehearsal</button>");
    const preview = renderToStaticMarkup(<HandoverView state={emptyHandover()} ready message="" {...actions} />);
    expect(preview).not.toContain("Clear this rehearsal</button>");
  });

  it("puts the shared abuse question before the erase guidance, and not on a loan", () => {
    const actions = { onScenario: () => {}, onRole: () => {}, onToggle: () => {}, onBoundary: () => {} };
    const sell = renderToStaticMarkup(<HandoverView state={{ ...emptyHandover(), kind: "sell" }} ready message="" {...actions} />).replace(/&#x27;/g, "'");
    const details = sell.slice(sell.indexOf("<details>"));
    const watched = details.indexOf(FIRST_HOUR_LINES.WATCHED);
    expect(watched).toBeGreaterThan(-1);
    expect(details.indexOf(FIRST_HOUR_LINES.ABUSE_LINES)).toBeGreaterThan(watched);
    expect(details.indexOf("Read the instructions for your exact model")).toBeGreaterThan(details.indexOf(FIRST_HOUR_LINES.ABUSE_LINES));
    const lend = renderToStaticMarkup(<HandoverView state={emptyHandover()} ready message="" {...actions} />).replace(/&#x27;/g, "'");
    expect(lend).not.toContain(FIRST_HOUR_LINES.WATCHED);
  });

  it("cites a source record for every maker link it shows", () => {
    for (const kind of ["lend", "transfer", "sell", "recycle"] as const) for (const device of ["apple", "android", "other"] as const) {
      for (const { id } of makerGuidance(kind, device).links) expect(manifest.sourceIds, id).toContain(id);
    }
  });
});
