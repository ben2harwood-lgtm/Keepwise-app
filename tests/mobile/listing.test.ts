import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NEVER } from "../../scripts/gate/claims-lint.mjs";

/** The App Store and Google Play listing drafts (docs/mobile/LISTING.md) must follow the claims rules and store limits. */
const listing = readFileSync("docs/mobile/LISTING.md", "utf8");
// Only the version 3 text goes into the stores. The superseded version 2 text below it is a record and is not checked.
const v3 = listing.split("<!-- store-text v3 start -->")[1].split("<!-- store-text v3 end -->")[0];
const apple = v3.split("### Google Play")[0];
const play = v3.split("### Google Play")[1];
// The quoted description and the bolded fields, not the notes about rules. A bolded field runs on over indented lines.
const fields = (text: string) => [...text.matchAll(/^- \*\*[^*]+:\*\* (.*(?:\n {2,}\S.*)*)/gm)].map((m) => m[1].replace(/\n\s+/g, " "));
const quoted = (text: string) => [...text.matchAll(/^> ?(.*)$/gm)].map((m) => m[1]);
const storeText = [...quoted(v3), ...fields(v3)].join("\n");
const field = (name: string) => v3.match(new RegExp(`\\*\\*${name}[^:]*:\\*\\* (.*)`))![1];

describe("store listing drafts (version 3)", () => {
  it("make none of the never-claims", () => {
    for (const rule of NEVER as { re: RegExp; label: string }[]) {
      rule.re.lastIndex = 0;
      expect(rule.re.test(storeText), rule.label).toBe(false);
    }
  });

  it("name no price, trial or web checkout in either store", () => {
    expect(storeText).not.toMatch(/£|\$|€|\bprice|pricing|free trial|checkout|keepwise\.uk\/(plan|join|gift|founding|checkout)/i);
  });

  it("say on the App Store that the membership is an auto-renewing Apple subscription (Apple 2.3.2)", () => {
    const text = quoted(apple).join("\n");
    expect(text).toMatch(/need an active paid membership/);
    expect(text).toMatch(/subscribe in the app through Apple/);
    expect(text).toMatch(/renew automatically/);
    expect(text).toMatch(/https:\/\/keepwise\.uk\/terms/);
    expect(text).toMatch(/https:\/\/keepwise\.uk\/privacy/);
  });

  it("offer no buying on Google Play (consumption-only), in the description as it will be pasted", () => {
    // The Play description is the App Store body with its MEMBERSHIP section removed and the two listed replacements.
    const replacements = [...play.matchAll(/^ {2}\d\. .*?: "(.*)"$/gm)].map((m) => m[1]);
    expect(replacements).toHaveLength(2);
    const [lock, membership] = replacements;
    const body = quoted(apple).join("\n");
    const appleLock = body.match(/On iPhone and iPad you can keep[^\n]*/)![0];
    const withoutMembership = body.replace(/MEMBERSHIP\n[^\n]*\n/, "");
    expect(withoutMembership).not.toBe(body);
    // roll-112: Apple's licence agreement line (CLM-9324) is App Store only; Play adds the independence line (CLM-9323).
    const eula = body.match(/Apple's standard licence agreement \(EULA\)[^\n]*\n?/)![0];
    const independent = play.match(/^ {5}> (KeepWise is independent[^\n]*)$/m)![1];
    const playDescription = withoutMembership.replace(eula, "").replace(appleLock, lock)
      .replace(/(PRIVATE BY DESIGN)/, `MEMBERSHIP\n${membership}\n\n$1`) + "\n" + independent;
    expect(playDescription).toContain("doesn't represent the government, the police or the NHS");
    expect(playDescription).toContain("Memberships can't be bought in this app.");
    const rest = [playDescription.replace("Memberships can't be bought in this app.", ""), field("Short description")].join("\n");
    expect(rest).not.toMatch(/\bbuy|bought|subscri|purchase|upgrade|apple|iphone|ipad|face id|touch id|£|\$|€|\bprice|pricing|checkout|free trial/i);
  });

  it("fit the store field limits, with every keyword longer than two characters and no What's New for 1.0", () => {
    expect(field("Subtitle").length).toBeLessThanOrEqual(30);
    expect(field("Promotional text").length).toBeLessThanOrEqual(170);
    expect(Buffer.byteLength(field("Keywords"))).toBeLessThanOrEqual(100);
    for (const keyword of field("Keywords").split(",")) expect(keyword.trim().length, keyword).toBeGreaterThan(2);
    expect(field("Short description").length).toBeLessThanOrEqual(80);
    expect(quoted(apple).join("\n").length).toBeLessThanOrEqual(4000);
    expect(v3).not.toMatch(/\*\*What's New/);
  });

  it("keep the held emergency lines out until Ben decides", () => {
    expect(storeText).not.toMatch(/works with no signal|never sits behind a lock|Who to call offline/);
  });
});
