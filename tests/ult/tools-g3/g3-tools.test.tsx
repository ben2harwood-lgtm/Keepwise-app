import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import { CHILDLINE_UNDER_19, GROOMING_LEAD, TOOL_SAFETY_LINES } from "../../../lib/safety/tool-lines";
import { manifest as companion } from "../../../features/ai-companion-boundaries/manifest";
import CompanionBoundaries from "../../../features/ai-companion-boundaries/ui";
import { manifest as pack } from "../../../features/offline-household-pack/manifest";
import { buildPack, currentPackItems, MAX_PACK_BYTES } from "../../../features/offline-household-pack/pack";
import { publicItems } from "../../../features/offline-household-pack/public-items";
import { PackBuilder } from "../../../features/offline-household-pack/ui/pack-builder";
import { manifest as recovery } from "../../../features/recovery-map/manifest";
import { example } from "../../../features/recovery-map/logic/example";
import { AccessMap } from "../../../features/recovery-map/ui/editors";
import { manifest as creator } from "../../../features/creator-studio/manifest";
import { impersonationChoices, sponsorChoices } from "../../../features/creator-studio/project";
import CreatorStudio from "../../../features/creator-studio/ui";

/** astra-batches/rolling/shared-words.md, 28 December 2026, copied here so a change to the shared file is a deliberate one. */
const SHARED = {
  POLICE: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  NI_101: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  NI_101_PAPER: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 wherever this sheet says 101.",
  WATCHED: "Could someone who hurts or controls you be watching this device or your accounts? If you're afraid of them, don't change anything yet. Use a device they can't check and get domestic abuse advice first.",
  ABUSE_LINES: "England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you're under 19: Childline, 0800 1111.",
  GROOMING_NOW: "Is the abuse happening now, or is your child going to meet them, already with them, or missing? Call 999 now. Don't confront the person, and don't arrange a meeting yourself.",
  IMAGE_WARNING: "Never open, screenshot, record, save or share a nude or sexual image or video of anyone who may have been under 18 when it was taken, even as evidence. That includes fakes.",
  SELF_HARM: "Call 999 now for a serious injury or possible overdose, even if the person seems well. Call 999 if you can't keep yourself or someone else safe. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000. To talk to someone, any time: call Samaritans on 116 123, or text SHOUT to 85258. Under 19? Call Childline free on 0800 1111.",
};
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/</g, "&lt;");

describe("tools group 3 safety lines", () => {
  it("are the shared words, word for word", () => {
    expect(TOOL_SAFETY_LINES).toEqual(SHARED);
    expect(SHARED.ABUSE_LINES.endsWith(CHILDLINE_UNDER_19)).toBe(true);
  });

  it.each([companion, pack, recovery, creator])("$slug stays draft, dark and adult, with real source records", (manifest) => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest.reviewStatus).toBe("draft");
    expect(manifest.release).toBe("dark");
    expect(manifest.audience).toEqual(["adult"]);
    expect(manifest.sourceIds.length).toBeGreaterThan(0);
  });
});

describe("source records", () => {
  const dirs = ["tools-g3", "household-creative-ai", "monitoring-apps", "clean-up-whats-public"];
  const all = new Map<string, unknown>();
  for (const dir of dirs) {
    for (const name of readdirSync(`content/sources/${dir}`)) {
      const record = JSON.parse(readFileSync(`content/sources/${dir}/${name}`, "utf8"));
      all.set(record.id, record);
    }
  }
  it.each([companion, pack, recovery, creator])("$slug cites only records that exist and parse", (manifest) => {
    for (const id of manifest.sourceIds) {
      expect(all.has(id), id).toBe(true);
      expect(parseSourceRecord(all.get(id)), id).not.toBeNull();
    }
  });
});

describe("offline household pack", () => {
  const day = "2026-12-28";
  it("has public help cards made only of the shared lines", () => {
    const items = currentPackItems(publicItems, day);
    expect(items.map(({ id }) => id)).toEqual(["help-card-emergency", "help-card-self-harm", "help-card-abuse"]);
    const built = buildPack(publicItems, items.map(({ id }) => id), day);
    expect(built.state).toBe("available");
    if (built.state !== "available") throw new Error("Expected a pack");
    for (const line of Object.values(SHARED).filter((line) => line !== SHARED.NI_101)) expect(built.document).toContain(line);
    expect(built.document).not.toContain(SHARED.NI_101);
    expect(built.bytes).toBeLessThan(MAX_PACK_BYTES);
    // Item 13 never stands alone: "the abuse" and "them" need the lead.
    expect(built.document).toContain(`${GROOMING_LEAD} ${SHARED.GROOMING_NOW}`);
  });

  it("drops a card once its next check is overdue", () => {
    expect(currentPackItems(publicItems, "2027-03-29")).toEqual([]);
  });

  it("shows each card before it is saved", () => {
    const html = renderToStaticMarkup(<PackBuilder items={currentPackItems(publicItems, day)} day={day} />);
    expect(html).toContain(escape(SHARED.POLICE));
    expect(html).toContain("KeepWise can’t receive reports or give emergency help.");
    expect(html).not.toContain("style=");
  });
});

describe("AI companion boundaries", () => {
  it("shows the shared help lines, and no inline styles", () => {
    const html = renderToStaticMarkup(<CompanionBoundaries />);
    for (const line of [SHARED.POLICE, SHARED.NI_101, SHARED.GROOMING_NOW, SHARED.SELF_HARM]) expect(html).toContain(escape(line));
    expect(html).not.toContain("call 999 now if anyone is in immediate danger.");
    expect(html).toContain(`<strong>${escape(GROOMING_LEAD)}</strong> ${escape(SHARED.GROOMING_NOW)}`);
    // Item 11 sits beside the secrecy story's feedback (CLM-3557), which only shows after a choice.
    const ui = readFileSync("features/ai-companion-boundaries/ui/index.tsx", "utf8");
    expect(ui).toMatch(/situation\.id === "secrecy"[\s\S]{0,120}TOOL_SAFETY_LINES\.IMAGE_WARNING/);
    expect(html).not.toContain("style=");
  });
});

describe("recovery map", () => {
  it("asks the abuse question before any access change, and lists Childline in the support panel", () => {
    const html = renderToStaticMarkup(<AccessMap map={example} change={() => {}} locationSources={[]} />);
    const question = html.indexOf(escape(SHARED.WATCHED));
    expect(question).toBeGreaterThan(-1);
    expect(question).toBeLessThan(html.indexOf("Preview removal"));
    const ui = readFileSync("features/recovery-map/ui/editors.tsx", "utf8");
    const panel = ui.slice(ui.indexOf("{support ? <div>"), ui.indexOf("Return to access map"));
    expect(panel).toContain("{CHILDLINE_UNDER_19}");
  });

  it("keeps the editors closed until wanted", () => {
    const html = renderToStaticMarkup(<AccessMap map={example} change={() => {}} locationSources={[]} />);
    expect(html).toMatch(/<details[^>]*><summary>Add an access connection<\/summary>/);
  });
});

describe("creator studio", () => {
  it("is written to the parent, with no police reporting route", () => {
    const html = renderToStaticMarkup(<CreatorStudio />);
    expect(html).toContain("For a parent or carer.");
    expect(html).not.toContain("reportfraud.police.uk");
    expect(html).not.toContain("style=");
    const words = [...sponsorChoices, ...impersonationChoices].flatMap(({ label, feedback }) => [label, feedback]).join(" ");
    expect(words).not.toMatch(/an adult/i);
  });
});
