/** KW-RECHECK: what the bundle holds, the dark flag, and the wording claims. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import register from "../../content/claims/register.json";
import { startMap, updatePerson } from "../../lib/household/state";
import { BUNDLE_LINKS, buildBundle } from "../../lib/recheck/bundle";
import { RECHECK_COPY, RECHECK_EMAIL } from "../../lib/recheck/copy";
import { yearlyRecheckOn } from "../../lib/recheck/flag";
import { changedPages } from "../../lib/recheck/pages";

const map = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, "2027-01-15"), "p2", { bandOn: "2027-01-15" });

describe("bundle", () => {
  it("has the four parts: phone check, plan dates, changed guides and the family agreement", () => {
    const bundle = buildBundle(map, "2028-01-15", []);
    expect(bundle).toEqual({
      phoneCheck: BUNDLE_LINKS.phoneCheck,
      plan: { href: BUNDLE_LINKS.plan, checkInDueOn: "2027-04-16", bandsToConfirm: 1 },
      changed: [],
      agreement: BUNDLE_LINKS.agreement,
    });
  });
  it("lists guides with a source change since the plan was made, once each, oldest first", () => {
    const pages = [
      { path: "/guides/b", title: "B", raisedOn: "2027-06-01" },
      { path: "/guides/a", title: "A", raisedOn: "2027-03-01" },
      { path: "/guides/b", title: "B", raisedOn: "2027-09-01" },
      { path: "/guides/old", title: "Old", raisedOn: "2026-12-01" }, // before the plan
      { path: "/guides/future", title: "Future", raisedOn: "2028-02-01" }, // after today
    ];
    expect(buildBundle(map, "2028-01-15", pages).changed.map((p) => p.path)).toEqual(["/guides/a", "/guides/b"]);
  });
  it("reads the source watcher's open rechecks, published guides only", () => {
    const pages = changedPages([
      { url: "https://www.gov.uk/x", raisedOn: "2027-03-01", bits: 9, pages: ["/guides/parcel-texts", "/library/closed", "/guides/not-a-guide"], reason: "changed" },
    ]);
    expect(pages.every((p) => p.path.startsWith("/guides/") && p.title.length > 0 && p.raisedOn === "2027-03-01")).toBe(true);
    expect(pages.map((p) => p.path)).not.toContain("/library/closed");
    expect(pages.map((p) => p.path)).not.toContain("/guides/not-a-guide");
  });
});

describe("dark flag", () => {
  it("is off by default, in production whatever is set, on the free site and in the preview build", () => {
    expect(yearlyRecheckOn({ NODE_ENV: "development" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "test" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "production", KEEPWISE_YEARLY_RECHECK: "1" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "development", KEEPWISE_YEARLY_RECHECK: "1", KEEPWISE_RELEASE: "r0" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "development", KEEPWISE_YEARLY_RECHECK: "1", KEEPWISE_PREVIEW: "1" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "development", KEEPWISE_YEARLY_RECHECK: "true" })).toBe(false);
    expect(yearlyRecheckOn({ NODE_ENV: "development", KEEPWISE_YEARLY_RECHECK: "1" })).toBe(true);
  });
  it("is listed, off, in the settings template and is not on the launch list, sitemap or robots", () => {
    expect(readFileSync(".env.example", "utf8")).toMatch(/^KEEPWISE_YEARLY_RECHECK=0$/m);
    for (const file of ["lib/launch.ts", "app/sitemap.ts", "app/robots.ts", "lib/release.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/recheck|re-check/i);
    }
  });
  it("adds no page or API route of its own", () => {
    const page = readFileSync("app/library/household/page.tsx", "utf8");
    expect(page).toContain("recheck={recheck}");
    expect(readFileSync("components/household/HouseholdPageBody.tsx", "utf8")).toContain("{recheck && <YearlyRecheckCard");
    expect(readFileSync("lib/recheck/load.ts", "utf8")).toMatch(/if \(!yearlyRecheckOn\(\)\) return null;/);
  });
});

describe("wording", () => {
  const claims = register.claims.filter((c) => /^CLM-17\d\d$/.test(c.id));
  it("every sentence is a pending-ben claim in this piece's range, never approved", () => {
    const sentences = [...Object.values(RECHECK_COPY), ...Object.values(RECHECK_EMAIL)];
    for (const s of sentences) expect(claims.some((c) => c.wording === s), s).toBe(true);
    for (const c of claims) {
      expect(c.status).toBe("pending-ben");
      expect(c).not.toHaveProperty("approvedBy");
    }
  });
  it("never mentions Plus, a price, a buy link or banned words", () => {
    const text = [...Object.values(RECHECK_COPY), ...Object.values(RECHECK_EMAIL)].join(" ");
    expect(text).not.toMatch(/plus|£|\bbuy\b|upgrade|safe|protected|guarantee|verified/i);
    expect(readFileSync("components/recheck/YearlyRecheckCard.tsx", "utf8")).not.toMatch(/data-kw-buy|£|Plus/);
  });
});
