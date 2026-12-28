import { COURSE_OPEN } from "./helpers/switch-state";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import HowItWorksPage from "../app/how-it-works/page";
import WhatYouGetPage from "../app/what-you-get/page";
import TrustPage from "../app/trust/page";
import EvidenceCardRoute from "../app/trust/evidence/[slug]/page";
import * as release from "../lib/release";
import * as product from "../components/marketing/product";
import { parsePage } from "../scripts/content/free-launch-link-audit.mjs";
import { serve as middleware } from "../middleware";

beforeEach(() => {
  for (const flag of ["KEEPWISE_RELEASE", "KEEPWISE_STUDY", "KEEPWISE_PREVIEW", "LAUNCH_ALL"]) vi.stubEnv(flag, "");
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const pages = () => [HomePage, HowItWorksPage, WhatYouGetPage].map(page => renderToStaticMarkup(page()));
const rows = (html: string): string[] => parsePage(html)
  .querySelectorAll(".kw-mk-list > li, .kw-mk-moments > li")
  .map((row: { outerHTML: string }) => row.outerHTML);

it.each(["r0", "r1"])("ties every comparison badge to a linked feature in %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const page = parsePage(renderToStaticMarkup(WhatYouGetPage()));
  const badges = page.querySelectorAll(".kw-mk-now");
  expect(badges.length).toBeGreaterThan(0);
  for (const badge of badges) {
    expect(badge.closest("li")?.querySelector("a[href]")?.getAttribute("href"), badge.parentNode.text).toBeTruthy();
  }
});

it("never uses a member-only path to mark a linkless free feature available", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.spyOn(product, "FEATURES", "get").mockReturnValue([
    { name: "Missing free link", what: "", pillar: "spot", access: "free", status: "now", memberPath: "/library/household" },
  ]);
  expect(renderToStaticMarkup(WhatYouGetPage())).not.toContain("Missing free link");
});

it("keeps privacy visible and only offers pricing from Trust when served", () => {
  const money = () => parsePage(renderToStaticMarkup(TrustPage())).querySelector('[aria-labelledby="q-money"]');
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(money().querySelector('a[href="/privacy"]')).toBeTruthy();
  expect(money().text).not.toContain("what membership costs");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(money().querySelector('[data-kw-buy] a[href="/pricing"]')).toBeTruthy();
  const { servedPath } = release;
  vi.spyOn(release, "servedPath").mockImplementation(path => path === "/pricing" ? undefined : servedPath(path));
  expect(money().querySelector('a[href="/pricing"]')).toBeNull();
  expect(money().querySelector('a[href="/privacy"]')).toBeTruthy();
});

it.each(["check-ai-answers-another-way", "dont-trust-how-it-looks-or-sounds"])(
  "%s lists the course only when the study route is open", async slug => {
    // On the members site (r1) the course is open by study, or for everyone once /course is on the launch list; never on R0.
    for (const [release, study, open] of [["r0", "", false], ["r0", "1", false], ["r1", "", COURSE_OPEN], ["r1", "1", true]] as const) {
      vi.stubEnv("KEEPWISE_RELEASE", release);
      vi.stubEnv("KEEPWISE_STUDY", study);
      const card = await EvidenceCardRoute({ params: Promise.resolve({ slug }) });
      const used = parsePage(renderToStaticMarkup(card)).querySelector('[aria-labelledby="used-title"]');
      expect(used.querySelector('a[href="/guides/ai-chatbots"]')).toBeTruthy();
      expect(used.text.includes("Family course")).toBe(open);
      expect(Boolean(used.querySelector('a[href="/course"]'))).toBe(open);
    }
  },
);

it("distinguishes a member benefit from a free link on all three pages", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  for (const html of pages()) {
    const items = rows(html);
    const pack = items.find(item => item.includes("Step-by-step set-up and printable pack"));
    expect(pack).toContain(">With membership<");
    expect(pack).not.toMatch(/<a |Available now/);
    expect(items.find(item => item.includes('href="/library/household"'))).toContain(">With membership<");
    expect(items.find(item => item.includes('href="/code-word"'))).toContain(">Available now<");
    for (const item of items.filter(row => row.includes(">Available now<"))) {
      const href = item.match(/href="([^"]+)"/)?.[1];
      expect(href, item).toBeTruthy();
      expect(href).not.toMatch(/^\/library/);
      expect(middleware(new NextRequest(new URL(href!, "https://example.invalid"))).status).toBe(200);
    }
  }
});

it("keeps member and future entries off R0 even with study and launch-all flags", () => {
  vi.stubEnv("KEEPWISE_RELEASE", " R0 ");
  vi.stubEnv("KEEPWISE_STUDY", "1");
  vi.stubEnv("LAUNCH_ALL", "1");
  for (const html of pages()) {
    expect(html).toContain('href="/code-word"');
    expect(html.match(/With membership|Make it your household plan|In four steps|What membership gives you today|Household map|printable pack|Planned|February|href="\/library/g)).toBeNull();
  }
});

it("does not promote a closed free route or link a planned entry even if its route is served", () => {
  vi.spyOn(product, "FEATURES", "get").mockReturnValue([
    { name: "Closed tool", what: "", pillar: "spot", access: "free", status: "now", href: "/family-pact" },
    { name: "Study course", what: "", pillar: "grow", access: "free", status: "planned", href: "/course" },
    { name: "Open guide", what: "", pillar: "grow", access: "free", status: "now", href: "/guides?from=home#help" },
  ]);
  vi.stubEnv("KEEPWISE_STUDY", "1");
  const home = renderToStaticMarkup(HomePage());
  expect(home).not.toMatch(/Closed tool|Study course/);
  const items = rows(renderToStaticMarkup(WhatYouGetPage()));
  expect(items.some(item => item.includes("Closed tool"))).toBe(false);
  const planned = items.find(item => item.includes("Study course"));
  expect(planned).toContain(">Planned<");
  expect(planned).not.toContain("<a ");
  expect(items.find(item => item.includes("Open guide"))).toContain('href="/guides?from=home#help"');
});

it("does not mark preview items as live in markup or styling", () => {
  vi.stubEnv("KEEPWISE_PREVIEW", " 1 ");
  for (const html of pages()) {
    expect(html.match(/Available now|With membership|>Planned<|data-status="now"|kw-mk-moment--now/g)).toBeNull();
  }
});

it.each([
  ["r0", "1", "1", false, false],
  ["r1", "", "", COURSE_OPEN, false],
  ["r1", "1", "", true, false],
  ["r1", "", "1", true, true],
] as const)("checks route flags for current items (%s, study %s, all %s)", (release, study, all, course, pact) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  vi.stubEnv("KEEPWISE_STUDY", study);
  vi.stubEnv("LAUNCH_ALL", all);
  vi.spyOn(product, "FEATURES", "get").mockReturnValue([
    { name: "Course fixture", what: "", pillar: "grow", access: "free", status: "now", href: "/course" },
    { name: "Pact fixture", what: "", pillar: "grow", access: "free", status: "now", href: "/family-pact" },
  ]);
  const html = renderToStaticMarkup(HomePage());
  for (const [path, expected] of [["/course", course], ["/family-pact", pact]] as const) {
    expect(middleware(new NextRequest(new URL(path, "https://example.invalid"))).status).toBe(expected ? 200 : 404);
    expect(html.includes(`href="${path}"`)).toBe(expected);
  }
});

it("withdraws the printable pack from lists and membership summaries if its route closes in R1", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  const { servedPath } = release;
  vi.spyOn(release, "servedPath").mockImplementation(path =>
    path === "/library/first-phone/pack" ? undefined : servedPath(path));
  for (const html of pages()) {
    expect(html).toContain('href="/library/household"');
    expect(html.match(/printable pack|Membership today|What membership gives you today/gi)).toBeNull();
  }
});
