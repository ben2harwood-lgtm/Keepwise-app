import React, { createElement } from "react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { manifest as backupManifest } from "../../../features/backup-restore-drill/manifest";
import BackupRestoreDrill from "../../../features/backup-restore-drill/ui";
import { makerGuidance } from "../../../features/device-handover/guidance";
import { manifest as handoverManifest } from "../../../features/device-handover/manifest";
import { emptyHandover } from "../../../features/device-handover/state";
import { HandoverView } from "../../../features/device-handover/ui/studio";
import { manifest as coordinationManifest } from "../../../features/household-coordination/manifest";
import HouseholdCoordinationScreen from "../../../features/household-coordination/ui";
import { manifest as myWayManifest } from "../../../features/my-way/manifest";
import { MyWayTask } from "../../../features/my-way/ui/task";
import { getMemberSchema } from "../../../lib/member/content";

const root = join(__dirname, "../../..");
const manifests = [handoverManifest, backupManifest, coordinationManifest, myWayManifest];

function sourceRecordIds() {
  const ids = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".json")) ids.add(JSON.parse(readFileSync(path, "utf8")).id);
    }
  };
  walk(join(root, "content/sources"));
  return ids;
}

const actions = { onScenario: () => {}, onRole: () => {}, onToggle: () => {}, onBoundary: () => {} };

describe("group 4 focused release", () => {
  it("keeps every tool adult-only, draft and dark, citing only source records that exist", () => {
    const records = sourceRecordIds();
    for (const manifest of manifests) {
      expect(parseCapabilityManifest(manifest)).toEqual(manifest);
      expect(manifest).toMatchObject({ audience: ["adult"], reviewStatus: "draft", release: "dark" });
      for (const id of manifest.sourceIds) expect(records.has(id), id).toBe(true);
    }
    expect(backupManifest.sourceIds.length).toBeGreaterThan(0);
    expect(coordinationManifest.sourceIds.length).toBeGreaterThan(0);
    expect(handoverManifest.sourceIds).toContain(makerGuidance("sell", "apple").links[0].id);
  });

  it("retires the merged stubs into device-handover and my-way", () => {
    for (const slug of ["shared-device-hand-back", "low-data-resume", "simple-adult-view"]) {
      expect(existsSync(join(root, "features", slug))).toBe(false);
    }
  });

  it("shows the lend-and-get-back hand-back as a radio group only for a loan recipient", () => {
    const lend = renderToStaticMarkup(<HandoverView state={{ ...emptyHandover(), role: "recipient" }} ready message="" {...actions} />);
    expect(lend).toContain("Lend and get back: practise the hand-back");
    expect(lend.match(/type="radio" name="hand-back-device"/g)).toHaveLength(3);
    expect(lend).not.toMatch(/aria-pressed="false">Guest session/);
    const sell = renderToStaticMarkup(<HandoverView state={{ ...emptyHandover(), kind: "sell", role: "recipient" }} ready message="" {...actions} />);
    expect(sell).not.toContain("practise the hand-back");
    const owner = renderToStaticMarkup(<HandoverView state={emptyHandover()} ready message="" {...actions} />);
    expect(owner).not.toContain("practise the hand-back");
    expect(owner).not.toMatch(/style="/);
  });

  it("styles the drill's file pickers as Version B buttons without inline styles", () => {
    const markup = renderToStaticMarkup(createElement(BackupRestoreDrill));
    expect(markup).toMatch(/<label class="button button-secondary[^"]*">Choose reference file<input type="file" class="visually-hidden"/);
    expect(markup).toContain('aria-describedby="drill-reference-file"');
    expect(markup).not.toMatch(/style="/);
  });

  it("says up front that an adult runs household coordination with a young person", () => {
    const markup = renderToStaticMarkup(createElement(HouseholdCoordinationScreen));
    expect(markup).toContain("An adult runs this with a young person.");
  });

  it("renders My Way choices as styled options and Version B buttons", () => {
    const markup = renderToStaticMarkup(<MyWayTask schema={getMemberSchema()} />);
    expect(markup.match(/type="radio" name="my-way-format"/g)).toHaveLength(3);
    expect(markup).toContain('class="button button-primary"');
    expect(markup).not.toMatch(/<button type="button"(?: disabled="")?>/);
  });
});
