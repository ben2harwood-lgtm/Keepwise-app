import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NEVER } from "../../scripts/gate/claims-lint.mjs";

/** The App Store and Google Play listing drafts (docs/mobile/LISTING.md) must follow the claims rules and store limits. */
const listing = readFileSync("docs/mobile/LISTING.md", "utf8");
// Only the text that goes into the stores: the quoted description and the bolded fields, not the notes about rules.
// A bolded field runs on over indented continuation lines.
const storeText = [...listing.matchAll(/^> ?(.*)$/gm), ...listing.matchAll(/^- \*\*[^*]+:\*\* (.*(?:\n {2,}\S.*)*)/gm)]
  .map((m) => m[1].replace(/\n\s+/g, " "))
  .join("\n");
const field = (name: string) => listing.match(new RegExp(`\\*\\*${name}[^:]*:\\*\\* (.*)`))![1];

describe("store listing drafts", () => {
  it("make none of the never-claims", () => {
    for (const rule of NEVER as { re: RegExp; label: string }[]) {
      rule.re.lastIndex = 0;
      expect(rule.re.test(storeText), rule.label).toBe(false);
    }
  });

  it("include the whole of fields that run over several lines", () => {
    expect(storeText).toContain("Users can ask for deletion at keepwise.uk/account/delete.");
    expect(storeText).toContain("mature or suggestive themes");
  });

  it("name no price, membership or purchase (App Store rule 3.1.3)", () => {
    expect(storeText).not.toMatch(/£|\bprice|member|subscri|buy|purchase|pricing|free trial/i);
  });

  it("fit the store field limits", () => {
    expect(field("Subtitle").length).toBeLessThanOrEqual(30);
    expect(field("Promotional text").length).toBeLessThanOrEqual(170);
    expect(field("Keywords").length).toBeLessThanOrEqual(100);
    expect(field("Short description").length).toBeLessThanOrEqual(80);
    expect([...listing.matchAll(/^> ?(.*)$/gm)].map((m) => m[1]).join("\n").length).toBeLessThanOrEqual(4000);
  });
});
