import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getPlatformCatalogue } from "../lib/catalogue";
import { apps, pairings } from "../lib/first-phone/facts";
import { parseCapabilityManifest } from "../contracts/capability";
import { manifest } from "../features/platform-guides/manifest";
import { gaming, guideProfile, householdRules, preparation, sources } from "../features/platform-guides/guidance";
import PlatformGuides from "../features/platform-guides/ui";

describe("H6 platform guides preview", () => {
  it("stays withdrawn (folded into /library/platforms) with declared provider sources", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW043", slug: "platform-guides", release: "dark", reviewStatus: "withdrawn" });
    expect(manifest.sourceIds).toEqual(Object.keys(sources));
  });

  it("reuses all 19 existing and 31 prepared guide records and the interactive explorer", () => {
    const catalogue = getPlatformCatalogue();
    expect(catalogue.filter(({ coverage }) => coverage === "existing-guide")).toHaveLength(19);
    expect(catalogue.filter(({ coverage }) => coverage === "prepared-guide")).toHaveLength(31);
    const html = renderToStaticMarkup(<PlatformGuides />);
    expect(html).toContain("50 of 50 guides match.");
    expect(html).toContain('id="platform-control"');
    expect(html).toContain("First guide");
    expect(html).toContain("Second guide");
    expect(html).toContain("Household rule to preview");
    for (const { id } of pairings) expect(html).toContain(`value="${id}"`);
    expect(html).toContain("What differs on your screen?");
  });

  it("separates provider eligibility, experience rating, contact and controls with their evidence", () => {
    const roblox = guideProfile("roblox");
    expect(roblox.eligibility?.text).toContain("minimum age for creating an account");
    expect(roblox.contact?.text).toContain("age check");
    expect(roblox.rating).toBeUndefined();
    expect(roblox.eligibility?.url).not.toBe(roblox.contact?.url);
    expect(guideProfile("fortnite").rating?.text).toContain("experiences have their own ratings");
    expect(guideProfile("fortnite").eligibility?.text).toContain("Some features need parental consent");
    expect(guideProfile("fortnite").spending?.text).toContain("Console payments");
    expect(guideProfile("whatsapp").eligibility?.date).toBe(apps.find(({ id }) => id === "whatsapp")?.lastChecked);
    for (const key of ["google-classroom", "uncovered", "constructor", "__proto__"]) expect(guideProfile(key)).toEqual({});
  });

  it("distinguishes chat, other contacts, real-money spending, gifting and sign-in guidance", () => {
    const coverage = ["Chat:", "Purchases:", "Account sign-in:"];
    for (const game of Object.values(gaming)) {
      for (const label of coverage) expect(game.some(({ text }) => text.startsWith(label))).toBe(true);
      expect(game.every(({ url, date }) => url.startsWith("https://") && date === "2026-11-27")).toBe(true);
    }
    expect(gaming.roblox.some(({ text }) => text.includes("gift card redemption"))).toBe(true);
    expect(gaming.fortnite.some(({ text }) => text.includes("V-Bucks separately"))).toBe(true);
    expect(householdRules.spending).toContain("in-game currency separately");
    expect(preparation.every(({ action, check }) => action.url.startsWith("https://") && check.length > 0)).toBe(true);
    const html = renderToStaticMarkup(<PlatformGuides />);
    expect(html.match(/type="checkbox"/g)).toHaveLength(4);
    expect(html).not.toContain("Travel connection");
    expect(html).toContain('value="trip"');
  });
});
