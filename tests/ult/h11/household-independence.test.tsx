import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseSourceRecord } from "../../../contracts/source";
import { capabilityVisible, createCatalogue } from "../../../features/_shell/catalogue";
import { manifest as ladder } from "../../../features/independence-ladder/manifest";
import { manifest as conversations } from "../../../features/supportive-conversation/manifest";
import { manifest as ask } from "../../../features/ask-trusted-person/manifest";
import { manifest as helping } from "../../../features/help-without-taking-over/manifest";
import { manifest as handshake } from "../../../features/help-handshake/manifest";
import { manifest as practice } from "../../../features/practice-before-freedom/manifest";
import IndependenceLadder from "../../../features/independence-ladder/ui";
import SupportiveConversation from "../../../features/supportive-conversation/ui";
import AskTrustedPerson from "../../../features/ask-trusted-person/ui";
import HelpWithoutTakingOver from "../../../features/help-without-taking-over/ui";
import HelpHandshake from "../../../features/help-handshake/ui";
import PracticeBeforeFreedom from "../../../features/practice-before-freedom/ui";

const entries = [
  [ladder, IndependenceLadder], [conversations, SupportiveConversation], [ask, AskTrustedPerson],
  [helping, HelpWithoutTakingOver], [handshake, HelpHandshake], [practice, PracticeBeforeFreedom],
] as const;

describe("ULT-H11 household independence", () => {
  it("registers all six capabilities as adult and dark; four are withdrawn in the focused release", () => {
    const catalogue = createCatalogue(entries.map(([manifest, Screen]) => ({ directory: manifest.slug, manifest, Screen })));
    expect([...catalogue.values()].map(({ manifest }) => manifest.id)).toEqual([
      "KW047", "KW048", "KW069", "KW070", "KW124", "KW125",
    ]);
    for (const { manifest } of catalogue.values()) {
      expect(manifest.audience).toEqual(["adult"]);
      // KW047, KW048, KW069 and KW125 were folded into live pages and withdrawn (focused release, 21 Dec 2026).
      const withdrawn = ["KW047", "KW048", "KW069", "KW125"].includes(manifest.id);
      expect(manifest.reviewStatus).toBe(withdrawn ? "withdrawn" : "draft");
      expect(manifest.release).toBe("dark");
      expect(capabilityVisible(manifest, false)).toBe(false);
      expect(capabilityVisible(manifest, true)).toBe(!withdrawn);
    }
  });

  it("links existing agreement, practice and planner paths", () => {
    const ladderPage = renderToStaticMarkup(<IndependenceLadder />);
    expect(ladderPage).toContain('href="/library/tools/independence-review"');
    expect(ladderPage).toContain('href="/library/x/practice-before-freedom"');
    const handshakePage = renderToStaticMarkup(<HelpHandshake />);
    expect(handshakePage).toContain('href="/library/first-phone/pack"');
    expect(handshakePage).toContain('href="/library/practice/trust-come-to-me"');
    expect(handshakePage).toContain('href="/emergency"');
    expect(handshakePage).toContain('href="https://www.childline.org.uk/"');
  });

  it("loads the starter set from the existing conversation and planner records", () => {
    const conversationPage = renderToStaticMarkup(<SupportiveConversation />);
    expect(conversationPage).toContain('value="trust-come-to-me"');
    expect(conversationPage).toContain('value="app-asks-permissions"');
    const practicePage = renderToStaticMarkup(<PracticeBeforeFreedom />);
    expect(practicePage).toContain("Bring a reason for wanting a new app");
    expect(practicePage).toContain("End an activity at the agreed time");
    expect(practicePage).toContain('type="date"');
    expect(practicePage).not.toContain("Your choice");
  });

  it("starts with no export, contact form or private text input", () => {
    for (const [, Screen] of entries) {
      const html = renderToStaticMarkup(<Screen />);
      expect(html).not.toMatch(/download=|data:text|mailto:|<textarea|type="(?:email|tel|text)"/);
    }
  });

  it("uses dated primary source records with no review decision", () => {
    const sourceIds = new Set(entries.flatMap(([manifest]) => manifest.sourceIds));
    for (const id of sourceIds) {
      const file = new URL(`../../../content/sources/household-independence/${id}.json`, import.meta.url);
      const source = parseSourceRecord(JSON.parse(readFileSync(file, "utf8")));
      expect(source).toMatchObject({ id, status: "draft", consulted: "2026-11-27", review: null });
      expect(new URL(source!.url).hostname).toMatch(/^(www\.nspcc\.org\.uk|www\.esafety\.gov\.au)$/);
    }
  });
});
