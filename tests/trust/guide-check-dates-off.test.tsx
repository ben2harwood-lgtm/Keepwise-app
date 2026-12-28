import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Home from "../../app/page";
import HowItWorksPage from "../../app/how-it-works/page";
import Trust from "../../app/trust/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { MemberGuideChanges } from "../../components/guides/MemberGuideChanges";
import { SiteFooter } from "../../components/SiteFooter";
import { contentCheckedOn } from "../../lib/content";
import * as guides from "../../lib/guides";
import { GUIDE_CHECK_DATES_OPEN, isLaunchPath } from "../../lib/launch";
import * as trustClaims from "../../lib/trust/claims";
import * as freshnessPage from "../../lib/trust/freshness-page";
import { collectMdx } from "../../scripts/generate-mdx.mjs";
import { connection } from "next/server";
import FreshnessPage from "../../app/trust/freshness/page";
import { CHECK_RULE } from "../../lib/trust/check-rule";

/**
 * Guide check dates are locked until the approval record is valid (lib/launch.ts; Astra roll-20 Q02, roll-25 Q01):
 * with the record null, no guide shows a confirmed check date anywhere, and nothing promises one, even with every
 * line signed and a guide carrying a date. tests/trust/guide-check-dates-unlocked.test.tsx covers a valid record.
 */

vi.mock("../../components/Mdx", () => ({ Mdx: () => null }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
// This file checks the locked state: pin the approval record to null whatever the build holds, so it is checked
// the same way before and after the dates open. tests/trust/guide-check-dates-unlocked.test.tsx checks a valid record,
// and tests/trust/guide-check-dates-lock.test.ts checks the record the build actually holds.
vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: null,
}));
afterEach(() => vi.restoreAllMocks());

const DATED = "2026-12-01";
const PROMISES = [
  "We show confirmed check dates and any gaps in our guide list.",
  "See guide check dates and gaps.",
  "We show when a review is overdue.",
  "shows when it was last checked",
  "Sources checked",
  "AI checked the product instructions",
  "No full source check confirmed",
  "No full source checks are confirmed",
  "Recent guide checks",
  "Next source review due",
  "Our check was due",
  "See confirmed guide checks and gaps.",
  "Checked against",
  // The one guide check rule's words (lib/trust/check-rule.ts).
  ...Object.values(CHECK_RULE).map((words) => words.split("[date]")[0]),
];

function everythingSigned() {
  vi.spyOn(trustClaims, "trustPageClaim").mockReturnValue(true);
  vi.spyOn(trustClaims, "templateClaim").mockReturnValue(true);
  vi.spyOn(trustClaims, "guideTemplateClaim").mockReturnValue(true);
  vi.spyOn(trustClaims, "trustClaim").mockReturnValue(true);
  vi.spyOn(trustClaims, "checkRuleClaim").mockReturnValue(true);
  vi.spyOn(trustClaims, "claimSignedOff").mockReturnValue(true);
  vi.spyOn(freshnessPage, "freshnessListAvailable").mockReturnValue(true);
}

it("is off", () => {
  expect(GUIDE_CHECK_DATES_OPEN).toBe(false);
  expect(isLaunchPath("/trust/freshness")).toBe(false);
  expect(freshnessPage.freshnessListAvailable()).toBe(false);
});

it("records no confirmed date for any guide, at build time or from the generated file", async () => {
  const { docs } = await collectMdx({ check: true });
  const guideDocs = docs.filter((d: { data: { type?: string } }) => d.data.type === "guide");
  expect(guideDocs.length).toBeGreaterThan(30);
  for (const doc of guideDocs) expect(doc, doc.file).not.toHaveProperty("checkedOn");
  for (const g of guides.getGuides()) {
    expect(g.sourcesCheckedOn, g.slug).toBeUndefined();
    expect(contentCheckedOn(`content/guides/${g.slug}.mdx`), g.slug).toBeUndefined();
  }
});

it("shows no check date and makes no promise of one, even with every line signed and a dated guide", async () => {
  everythingSigned();
  const guide = { ...guides.getGuides()[0], sourcesCheckedOn: DATED };
  vi.spyOn(guides, "getGuides").mockReturnValue([guide]);
  const pages: [string, string][] = [
    ["guide", render(<GuidePage guide={guide} />)],
    ["trust", render(<Trust />)],
    ["footer", render(<SiteFooter />)],
    ["home", render(<Home />)],
    ["how it works", render(HowItWorksPage())],
    ["what's changed", render(<MemberGuideChanges route="/library/whats-changed" showRecent />)],
    ["what's changing", render(<MemberGuideChanges route="/library/whats-changing" />)],
  ];
  for (const [name, built] of pages) {
    const html = built.replace(/&#x27;/g, "'");
    for (const promise of PROMISES) expect(html, `${name}: ${promise}`).not.toContain(promise);
    expect(html, name).not.toContain(`dateTime="${DATED}"`);
  }
});

it("keeps the Sourced card on home and how-it-works, with words that are true while dates are off", () => {
  // Ben's rule: the home page keeps its layout; only the words change (CLM-433-014, Astra roll-20 Q02).
  const card = "<h3>Sourced</h3><p>Each guide lists its sources. If we correct published advice, we record it in our public correction log.</p>";
  for (const [name, html] of [["home", render(<Home />)], ["how it works", render(HowItWorksPage())]] as const) {
    expect(html, name).toContain(card);
    expect(html, name).not.toContain("<h3>Sourced and dated</h3>");
    expect(html, name).not.toContain("Every step links to its source");
  }
  // What the words rest on: every free guide lists at least one source, and the correction log is served.
  for (const g of guides.getGuides()) expect(g.sourceLinks.length, g.slug).toBeGreaterThan(0);
  expect(isLaunchPath("/trust/corrections")).toBe(true);
});

it("locked, the guide list has no dates to go stale, so it isn't held for each request", async () => {
  everythingSigned();
  vi.spyOn(freshnessPage, "freshnessPageReady").mockReturnValue(true);
  vi.mocked(connection).mockClear();
  const html = render(await FreshnessPage());
  expect(connection).not.toHaveBeenCalled();
  expect(html).not.toMatch(/<td data-label="Sources checked"><time/);
});
