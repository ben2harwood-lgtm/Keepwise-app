import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { connection } from "next/server";
import Trust from "../../app/trust/page";
import GuideRoute from "../../app/guides/[slug]/page";
import FreshnessPage from "../../app/trust/freshness/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { MemberGuideChanges } from "../../components/guides/MemberGuideChanges";
import { SiteFooter } from "../../components/SiteFooter";
import { stillCurrent } from "../../components/trust/FooterCheckDate";
import * as guides from "../../lib/guides";
import * as release from "../../lib/release";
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
// The footer date is drawn in the browser; this stand-in shows in the built page whether the footer offers it at all.
vi.mock("../../components/trust/FooterCheckDate", async (load) => ({
  ...(await load<typeof import("../../components/trust/FooterCheckDate")>()),
  FooterCheckDate: ({ on, dueOn }: { on: string; dueOn: string }) => <span data-footer-check={on} data-footer-due={dueOn} />,
}));
// What the reader's browser has found (components/trust/still-current.ts). By default it has looked and found each
// check current; checks dated in `expired` have run out there, as on a tab left open past the due day; with `browser.js`
// false it has never looked, as a page read without JavaScript or whose script failed.
const { expired, browser } = vi.hoisted(() => ({ expired: new Set<string>(), browser: { js: true } }));
vi.mock("../../components/trust/still-current", async (load) => ({
  ...(await load<typeof import("../../components/trust/still-current")>()),
  useCheckState: (on: string) => (!browser.js ? "unknown" : expired.has(on) ? "overdue" : "current"),
}));
vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd".repeat(5), checker: "ab".repeat(32), answer: "cd".repeat(32), passedOn: "2026-12-10", benAgreedOn: "2026-12-11" },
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
  vi.mocked(connection).mockClear();
});
afterEach(() => {
  expired.clear();
  browser.js = true;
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

it("trust page and guide list: the rule's meaning and overdue sentence, and Check overdue in place of a date", async () => {
  const trust = render(<Trust />);
  expect(trust).toContain(esc(CHECK_RULE.meaning));
  expect(trust).toContain(esc(CHECK_RULE.overdue));
  expect(trust).toContain("We show confirmed check dates and any gaps in our guide list.");
  const list = render(await FreshnessPage());
  // Worked out when asked for, not at build time, so an overdue check can't show as current.
  expect(connection).toHaveBeenCalled();
  expect(list).toContain(esc(CHECK_RULE.meaning));
  expect(list).toContain('<td data-label="Sources checked"><time dateTime="2027-01-15">');
  expect(list).toContain(`<td data-label="Sources checked">${CHECK_RULE.listOverdue}</td>`);
  expect(list).not.toContain('<time dateTime="2026-10-01"');
});

it("guide page: says how long a saved offline copy stays true, to the day its check is due", () => {
  const keep = (guide: typeof current | typeof none, marks = false) => render(<GuidePage guide={guide} today={TODAY} showFreshness={marks} />).match(/<main[^>]*>/)![0];
  expect(keep(current)).toContain('data-kw-keep="2027-04-15"');
  expect(keep(none)).toContain('data-kw-keep="any"');
  expect(keep(overdue)).toContain('data-kw-keep="any"');
  expect(keep(current, true)).not.toContain("data-kw-keep");
});

it("guide route: rendered when asked for while dates are unlocked", async () => {
  vi.spyOn(guides, "getGuide").mockReturnValue(current);
  render(await GuideRoute({ params: Promise.resolve({ slug: current.slug }) }));
  expect(connection).toHaveBeenCalled();
});

it("footer: offered with the newest current check, but not on a guide whose own check is overdue or unconfirmed", () => {
  vi.spyOn(release, "servedPath").mockImplementation((href) => href); // the footer's trust line needs /about served
  expect(render(<SiteFooter />)).toContain('data-footer-check="2027-01-15"');
  expect(render(<GuidePage guide={current} today={TODAY} />)).toContain('data-footer-check="2027-01-15" data-footer-due="2027-04-15"');
  // On a guide page it is that guide's own check, even when another guide was checked more recently.
  const newer = { ...base, slug: "newer-guide", title: "Newer guide", sourcesCheckedOn: "2027-01-25" };
  vi.mocked(guides.getGuides).mockReturnValue([current, newer, overdue, none]);
  expect(render(<SiteFooter />)).toContain('data-footer-check="2027-01-25"');
  const own = render(<GuidePage guide={current} today={TODAY} />);
  expect(own).toContain('data-footer-check="2027-01-15" data-footer-due="2027-04-15"');
  expect(own).not.toContain('data-footer-check="2027-01-25"');
  expect(render(<GuidePage guide={overdue} today={TODAY} />)).not.toContain("data-footer-check");
  expect(render(<GuidePage guide={none} today={TODAY} />)).not.toContain("data-footer-check");
});

it("footer: drawn in the browser only while the check is current", () => {
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-02-01")).toBe(true);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-04-15")).toBe(true);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-04-16")).toBe(false);
  expect(stillCurrent("2027-01-15", "2027-04-15", "2027-01-14")).toBe(false);
});

// The review of 3f33a295: per-guide dates on pages rendered when asked for were frozen at render. Each now gives way in
// the browser once its check runs out there.
it("a check that runs out on an open page: the guide line, recent checks, next review and the guide list give way", async () => {
  const [before] = CHECK_RULE.guideChecked.split("[date]");
  expired.add("2027-01-15");
  expect(render(<GuidePage guide={current} today={TODAY} />)).not.toContain(before);
  // Recent checks drop it; with only that guide, the next review reads as overdue on the same due day.
  const member = render(<MemberGuideChanges route="/library/whats-changed" showRecent />);
  expect(member).not.toContain('<time dateTime="2027-01-15">');
  vi.mocked(guides.getGuides).mockReturnValue([current]);
  const only = render(<MemberGuideChanges route="/library/whats-changed" showRecent />);
  expect(only).toContain('Our check was due on <time dateTime="2027-04-15">');
  expect(only).not.toContain("Next source review due on");
  // The guide list shows the rule's overdue words in place of the date.
  const list = render(await FreshnessPage());
  expect(list).toContain(`<td data-label="Sources checked">${CHECK_RULE.listOverdue}</td>`);
  expect(list).not.toContain('<td data-label="Sources checked"><time dateTime="2027-01-15">');
  // Still current in the browser, all of them show as sent.
  expired.clear();
  expect(render(<MemberGuideChanges route="/library/whats-changed" showRecent />)).toContain("Next source review due on <time dateTime=\"2027-04-15\">");
  expect(render(await FreshnessPage())).toContain('<td data-label="Sources checked"><time dateTime="2027-01-15">');
});

// Astra roll-101 Q01 J01-2 and Q02 J01-1: a date the server sends stays on a page read without JavaScript however long
// it is left open, so no per-guide date is sent at all; each shows only once the browser confirms it is current.
it("without JavaScript no check date shows anywhere: guide line, recent checks, next review, guide list or footer", async () => {
  browser.js = false;
  const [before] = CHECK_RULE.guideChecked.split("[date]");
  vi.spyOn(release, "servedPath").mockImplementation((href) => href);
  const page = render(<GuidePage guide={current} today={TODAY} />);
  expect(page).not.toContain(before);
  expect(page).not.toContain('dateTime="2027-01-15"');
  const member = render(<MemberGuideChanges route="/library/whats-changed" showRecent />);
  expect(member).not.toContain('dateTime="2027-01-15"');
  vi.mocked(guides.getGuides).mockReturnValue([current]);
  const only = render(<MemberGuideChanges route="/library/whats-changed" showRecent />);
  expect(only).not.toMatch(/Next source review due on|Our check was due on/);
  const list = render(await FreshnessPage());
  // The cell is empty: neither the date nor words that would be wrong while the check is current.
  expect(list).toContain('<td data-label="Sources checked"></td>');
  expect(list).not.toContain('<time dateTime="2027-01-15"');
});
