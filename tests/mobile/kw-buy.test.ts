import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The iPhone and Android apps hide anything marked data-kw-buy (App Store rule 3.1.1: no prices or
 * buying inside the app; docs/mobile/README.md). Every link to /pricing or /checkout in these files
 * must sit in a data-kw-buy element. Other teams' files join this list as they are tagged.
 * Owners: SiteHeader, SiteFooter (Team 1, done by Team 13 with the coordinator's OK); the rest Team 13 by agreement.
 */
const FILES = [
  "components/SiteHeader.tsx",
  "components/SiteFooter.tsx",
  "components/StartSafetyCheck.tsx",
  "components/FirstPhonePlan.tsx",
  "app/sample/page.tsx",
  "app/checklist/page.tsx",
  "app/concierge/page.tsx",
];

describe("buy elements are tagged for the store apps", () => {
  for (const file of FILES) {
    it(file, () => {
      const src = readFileSync(file, "utf8");
      const lines = src.split("\n");
      lines.forEach((line, i) => {
        const buys = /href=["{][^>]*\/(pricing|checkout)|<BuyBox|href=\{recommendation\.primaryHref\}/.test(line);
        if (!buys) return;
        const near = lines.slice(Math.max(0, i - 2), i + 3).join("\n");
        expect(near, `${file}:${i + 1} needs data-kw-buy`).toMatch(/data-kw-buy/);
      });
    });
  }
});

describe("hiding buying in the store apps never hides the safety line", () => {
  it("FirstPhonePlan tags the buying parts inside BuyBox, not a wrapper around it (its 999 line must show)", () => {
    const src = readFileSync("components/FirstPhonePlan.tsx", "utf8");
    expect(src).not.toMatch(/data-kw-buy[^>]*>\s*<BuyBox/);
    expect(src).toMatch(/<BuyBox[^>]*>\{children && <div data-kw-buy="">\{children\}<\/div>\}<\/BuyBox>/);
    // BuyBox's own boundary paragraph carries no buy tag.
    expect(readFileSync("components/BuyBox.tsx", "utf8")).toMatch(/<p className="fine" data-boundary>/);
  });
});
