import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Trust from "../../app/trust/page";
import FreshnessPage from "../../app/trust/freshness/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { MemberGuideChanges } from "../../components/guides/MemberGuideChanges";
import { SiteFooter } from "../../components/SiteFooter";
import { stillCurrent } from "../../components/trust/FooterCheckDate";
import * as guides from "../../lib/guides";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { CHECK_RULE } from "../../lib/trust/check-rule";
import * as trustClaims from "../../lib/trust/claims";
import * as freshnessPage from "../../lib/trust/freshness-page";

/**
 * The full version with a valid approval record (here mocked): every surface shows what the one guide check rule
 * allows (lib/trust/check-rule.ts). tests/trust/guide-check-dates-off.test.tsx covers the record as it is, null.
 */

vi.mock("../../components/Mdx", () => ({ Mdx: () => null }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd", passedOn: "2027-01-10", benAgreedOn: "2027-01-11" },
}));

const TODAY = "2027-02-01";
const base = guides.getGuides().find((g) => g.kind === "Setup guide")!;
const current = { ...base, slug: base.slug, sourcesCheckedOn: "2027-01-15" };
const overdue = { ...base, slug: "overdue-guide", title: "Overdue guide", sourcesCheckedOn: "2026-10-01" };
const none = { ...base, slug: "unchecked-guide", title: "Unchecked guide", sourcesCheckedOn: undefined };
const esc = (text: string) => text.replace(/'/g, "&#x27;");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
  for (const fn of ["checkRuleClaim", "trustPageClaim", "templateClaim", "guideTemplateClaim", "trustClaim", "claimSignedOff"] as const) {
    vi.spyOn(trustClaims, fn).mockReturnValue(true);
  }
  vi.spyOn(freshnessPage, "freshnessListAvailable").mockReturnValue(true);
  vi.spyOn(freshnessPage, "freshnessPageReady").mockReturnValue(true);
  vi.spyOn(guides, "getGuides").mockReturnValue([current, overdue, none]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("is unlocked by the record", () => expect(GUIDE_CHECK_DATES_OPEN).toBe(true));

it("guide page: the current date, the overdue line without a date, or no check", () => {
  const [before] = CHECK_RULE.guideChecked.split("[date]");
  const cur = render(<GuidePage guide={current} today={TODAY} />);
  expect(cur).toContain(`${before}<time dateTime="2027-01-15">15 January 2027</time>.`);
  expect(cur).toContain("Checked against");
  const late = render(<GuidePage guide={overdue} today={TODAY} />);
  expect(late).toContain(esc(CHECK_RULE.guideOverdue));
  expect(late).not.toMatch(/dateTime="2026-10-01"|An AI model checked|Checked against|No full source check/);
  const nothing = render(<GuidePage guide={none} today={TODAY} />);
  expect(nothing).toContain("No full source check confirmed for this version.");
  expect(nothing).not.toMatch(/An AI model checked|overdue/);
});

it("member pages: the rule's meaning, only current checks in recent checks, and the overdue one by its due day", () => {
  const html = render(<MemberGuideChanges route="/library/whats-changed" showRecent />);
  expect(html).toContain(CHECK_RULE.meaning);
  expect(html).toContain("Recent guide checks");
  expect(html).toContain('<time dateTime="2027-01-15">');
  expect(html).not.toContain('dateTime="2026-10-01"');
  expect(html).toContain("Our check was due on <time dateTime=\"2026-12-30\">");
});

it("trust page and guide list: the rule's meaning and overdue sentence, and Check overdue in place of a date", () => {
  const trust = render(<Trust />);
  expect(trust).toContain(esc(CHECK_RULE.meaning));
  expect(trust).toContain(esc(CHECK_RULE.overdue));
  expect(trust).toContain("We show confirmed check dates and any gaps in our guide list.");
  const list = render(<FreshnessPage />);
  expect(list).toContain(esc(CHECK_RULE.meaning));
  expect(list).toContain('<td data-label="Sources checked"><time dateTime="2027-01-15">');
  expect(list).toContain(`<td data-label="Sources checked">${CHECK_RULE.listOverdue}</td>`);
  expect(list).not.toContain('<time dateTime="2026-10-01"');
});

it("footer: drawn in the browser only while the check is current, never in the built page", () => {
  expect(render(<SiteFooter />)).not.toContain("Sources checked");
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-02-01")).toBe(true);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-04-15")).toBe(true);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-04-16")).toBe(false);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-01-14")).toBe(false);
});
