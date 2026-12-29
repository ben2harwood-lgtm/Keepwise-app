import React from "react";
import fs, { readFileSync } from "node:fs";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Home from "../../app/page";
import Terms from "../../app/terms/page";
import Checkout from "../../app/checkout/[tier]/page";
import About from "../../app/about/page";
import PeoplePage from "../../app/trust/people/page";
import Trust from "../../app/trust/page";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { GuidePage } from "../../components/guides/GuidePage";
import { Research } from "../../components/trust/Research";
import { getEvidenceCard } from "../../lib/trust/evidence";
import { getDigest } from "../../lib/research/library";
import { People } from "../../components/trust/People";
import { Testimonials } from "../../components/trust/Testimonials";
import people from "../../content/trust/people.json";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import { addPendingClaims } from "../setup/pending-claims";
import * as guides from "../../lib/guides";
import * as freshnessPage from "../../lib/trust/freshness-page";
import { getGuides } from "../../lib/guides";
import { freshnessSummary } from "../../lib/trust/freshness";
import * as release from "../../lib/release";
import { isLaunchPath } from "../../lib/launch";
import { company } from "../../lib/company";
import { trustViolations } from "../../scripts/trust-lint.mjs";

vi.mock("../../components/Mdx", () => ({ Mdx: () => null }));
// Guide check dates are off for opening (lib/launch.ts, Astra roll-20 Q02). A test can switch them on to check the
// lines that show when they are.
const dates = vi.hoisted(() => ({ open: false }));
vi.mock("../../lib/launch", async (load) => {
  const launch = await load<typeof import("../../lib/launch")>();
  return { ...launch, get GUIDE_CHECK_DATES_OPEN() { return dates.open; } };
});

addPendingClaims(claims);
const original = claims.slice();
const today = new Date().toISOString().slice(0, 10);
const guide = getGuides()[0];
const headline = "Built by an educator and a father, for families facing the AI age.";

afterEach(() => {
  dates.open = false;
  claims.splice(0, claims.length, ...original);
  vi.restoreAllMocks();
});

function allowAbout() {
  vi.spyOn(release, "servedPath").mockImplementation(href => href);
}

function confirmClaims() {
  claims.forEach((claim, i) => {
    if (claim.owner === "KW-TRUST-A") claims[i] = Object.assign({}, claim, {
      status: "approved", approvedBy: "Ben", approvedOn: today,
    });
  });
}

// Puts every About claim back to pending, so a test can prove pending copy stays hidden.
function pendClaims() {
  claims.forEach((claim, i) => {
    if (claim.owner === "KW-TRUST-A") {
      const { approvedBy: _by, approvedOn: _on, ...rest } = claim as typeof claim & { approvedBy?: string; approvedOn?: string };
      claims[i] = Object.assign({}, rest, { status: "pending-ben" }) as typeof claim;
    }
  });
}

it("holds the additions off the launch lists even with confirmed copy", () => {
  confirmClaims();
  expect(isLaunchPath("/about")).toBe(false);
  expect(release.isFreeSitePath("/about")).toBe(false);
  expect(() => render(<About />)).toThrow(/404/);
  for (const html of [render(<SiteHeader />), render(<PeoplePage />), render(<Trust />), render(<GuidePage guide={guide} />)]) {
    expect(html).not.toMatch(/href="\/about"|Sources checked|Research we draw on|17364736/);
  }
});

it("keeps pending copy hidden even with a reachable About page", () => {
  allowAbout();
  pendClaims();
  const records = claims.filter(c => c.owner === "KW-TRUST-A");
  expect(records.map(c => c.wording)).toContain(headline);
  const html = render(<About />);
  expect(html).toContain("AI models draft");
  expect(html).not.toMatch(/Ben, founder|Lisa|neuroscien|Why we started|What KeepWise is, exactly|See what you get|Research we draw on|17364736|Sources checked/);
});

it("shows only confirmed profiles, with the headline for Ben and no empty story", () => {
  const ben = { ...people[0], confirmed: true, story: "" };
  expect(render(<People people={people.map(p => ({ ...p, confirmed: false }))} />)).toBe("");
  const one = render(<People people={[ben]} />);
  expect(one).toContain(ben.name);
  expect(one).toContain(headline);
  expect(one).toContain("Taught in international schools");
  expect(one).not.toMatch(/Lisa|Why we started|neuroscien/i);
  const withStory = render(<People people={[{ ...ben, story: "A family story." }]} />);
  expect(withStory).toContain("Why we started");
  expect(withStory).toContain("A family story.");
});

it("has one person, no Lisa and no neuroscientist wording in people, claims or alt text", () => {
  expect(people.map(p => p.id)).toEqual(["ben"]);
  expect(JSON.stringify([people, claims.filter(c => c.owner === "KW-TRUST-A")])).not.toMatch(/Lisa|neuroscien/i);
  expect(fs.existsSync("public/people/lisa.jpg")).toBe(false);
});

it("renders the What KeepWise is block only once its claims are confirmed", () => {
  allowAbout();
  pendClaims();
  expect(render(<About />)).not.toContain("What KeepWise is, exactly");
  const ben = people[0];
  const saved = ben.confirmed;
  try {
    ben.confirmed = true;
    confirmClaims();
    const html = render(<About />);
    expect(html).toContain("What KeepWise is, exactly");
    expect(html).toContain('href="/what-you-get"');
    expect(html).toContain(headline);
    expect(html).not.toMatch(/Lisa|neuroscien|accredited|approved|expert|clinically proven|£|\/checkout/i);
  } finally {
    ben.confirmed = saved;
  }
});

it("withholds teaching descriptions until teaching is confirmed", () => {
  const ben = { ...people[0], hasTaught: false, confirmed: true, story: "We were teachers." };
  expect(render(<People people={[ben]} />)).not.toContain("teachers");
  expect(render(<People people={[{ ...ben, hasTaught: true }]} />)).toContain(ben.story);
});

it("requires a local file, alt text and explicit photo consent", () => {
  const person = { ...people[0], confirmed: true, photo: "/people/ben.jpg", alt: "Ben", photoConsent: true };
  const photo = (changes = {}) => render(<People people={[{ ...person, ...changes }]} />);
  expect(photo()).not.toContain("<img");
  const file = vi.spyOn(fs, "existsSync").mockReturnValue(true);
  expect(photo()).toContain('alt="Ben"');
  expect(file).toHaveBeenCalledWith(expect.stringContaining("/public/people/ben.jpg"));
  for (const change of [{ alt: "" }, { photoConsent: false }, { confirmed: false }, { photo: "/../private.jpg" }]) {
    expect(photo(change)).not.toContain("<img");
  }
});

const quote = {
  quote: "A test quotation.", firstName: "Example", role: "parent of a 12-year-old", relationship: "friend of Ben",
  dateGiven: "2026-01-01", usedKeepWise: true, consentToPublish: true, paidOrIncentivised: false,
};

it("renders no section or heading for an empty testimonials file", () => {
  expect(render(<Testimonials />)).toBe("");
  allowAbout();
  confirmClaims();
  expect(render(<Testimonials />)).toBe("");
});

it.each([{ usedKeepWise: false }, { consentToPublish: false }, { paidOrIncentivised: true },
  { paidOrIncentivised: undefined }, { dateGiven: "2999-01-01" }, { quote: " " }, { relationship: undefined }])(
  "withholds an incomplete or ineligible testimonial %j", changes => {
    expect(render(<Testimonials entries={[{ ...quote, ...changes }]} />)).toBe("");
  },
);

it("discloses the relationship and permission, without ratings", () => {
  const html = render(<Testimonials entries={[quote]} />);
  for (const s of [quote.quote, quote.firstName, quote.role, quote.relationship, "shared with permission"]) expect(html).toContain(s);
  expect(html).not.toMatch(/★|stars/i);
});

it("links the reachable page, research, company and recorded checks only after confirmation", () => {
  allowAbout();
  confirmClaims();
  const about = render(<About />);
  expect(render(<SiteHeader />)).toContain('href="/about"');
  const footer = render(<SiteFooter />);
  expect(footer).toContain('href="/about"');
  expect(footer).toContain('href="/trust/corrections"');
  expect(footer).toContain("Report a mistake / see corrections");
  // Only a confirmed full source check gives the footer a date (Astra B61, J01-2).
  expect(freshnessSummary(today).guides.every(g => !g.checkedOn)).toBe(true);
  expect(footer).not.toContain("Sources checked");
  vi.spyOn(guides, "getGuides").mockReturnValue([{ ...guide, sourcesCheckedOn: "2026-12-01" }, { ...guide, slug: "later", sourcesCheckedOn: "2999-01-01" }]);
  // The date links to the guide check list, so it waits for that list to be served (Astra R21, J01-4).
  expect(render(<SiteFooter />)).not.toContain("Sources checked");
  vi.spyOn(freshnessPage, "freshnessListAvailable").mockReturnValue(true);
  // While guide check dates are off, not even a list and a dated guide give the footer a date.
  expect(render(<SiteFooter />)).not.toContain("Sources checked");
  // Unlocked, the footer's date is drawn in the reader's browser, and only while that check is current there
  // (components/trust/FooterCheckDate.tsx), so the page built ahead of time never carries it.
  dates.open = true;
  expect(render(<SiteFooter />)).not.toContain("Sources checked");
  dates.open = false;
  vi.mocked(guides.getGuides).mockRestore();
  expect(footer).toContain("KeepWise is a trading name of FRM SYSTEMS LTD, registered in England and Wales, no. 17364736");
  expect(footer).toContain(`mailto:${company.contactEmail}`);
  expect(about).toContain(company.registeredOffice);
  const page = render(<GuidePage guide={guide} />);
  // The edit date is "Updated", never a check. A check date shows only when a review confirms this version.
  expect(page).toContain(`Updated <time dateTime="${guide.updatedAt}"`);
  expect(page).not.toMatch(/Last checked|AI checked/);
  // Off for opening: no check date and no line about a missing one, even for a guide that has a date.
  expect(page).not.toContain("No full source check confirmed");
  expect(render(<GuidePage guide={{ ...guide, sourcesCheckedOn: "2026-12-01" }} />)).not.toMatch(/AI checked|No full source check|Checked against/);
  dates.open = true;
  expect(render(<GuidePage guide={guide} />)).toContain("No full source check confirmed for this version.");
  expect(render(<GuidePage guide={{ ...guide, updatedAt: "2999-12-01" }} />)).not.toContain("Updated <time");
  // The one guide check rule (lib/trust/check-rule.ts): current, overdue or none.
  const checked = render(<GuidePage guide={{ ...guide, sourcesCheckedOn: "2026-12-01" }} today="2026-12-21" />);
  // The dated line is drawn in the reader's browser once it confirms the check is current, so the page sent from the
  // server carries no date (Astra roll-101 Q01 J01-2; tests/trust/guide-check-dates-unlocked.test.tsx shows it drawn).
  expect(checked).not.toMatch(/An AI model checked|dateTime="2026-12-01"/);
  expect(checked).toContain("Checked against");
  expect(checked).not.toContain("No full source check confirmed");
  const overdue = render(<GuidePage guide={{ ...guide, sourcesCheckedOn: "2026-12-01" }} today="2027-06-01" />);
  expect(overdue).toContain("This guide&#x27;s source check is overdue, so we no longer show its date.");
  expect(overdue).not.toMatch(/An AI model checked|dateTime="2026-12-01"|Checked against/);
  expect(render(<GuidePage guide={{ ...guide, sourcesCheckedOn: "2999-12-01" }} />)).not.toContain("An AI model checked");
  for (const html of [about, render(<Trust />), page]) {
    expect(html).toContain("Research we draw on");
    expect(html).toContain("We cite these sources. None of them endorse KeepWise.");
    expect(html).toContain('href="/trust/evidence/turn-on-automatic-updates"');
    expect(html).toContain('href="/research/social-media-and-teenage-mental-health"');
  }
});

it("links only to real entries and drops research digests while their route is closed", () => {
  confirmClaims();
  const paths = vi.spyOn(release, "servedPath").mockImplementation(href => href);
  const html = render(<Research surface="/trust" />);
  const links = Array.from(html.matchAll(/href="([^"]+)"/g), m => m[1]);
  expect(links).toHaveLength(4);
  for (const href of links) {
    expect(href).toMatch(/^\/(trust\/evidence|research)\//);
    const slug = href.split("/").at(-1)!;
    expect(href.startsWith("/research/") ? getDigest(slug) : getEvidenceCard(slug)).toBeDefined();
  }
  paths.mockImplementation(href => href?.startsWith("/research/") ? undefined : href);
  const limited = render(<Research surface="/trust" />);
  expect(limited).not.toMatch(/Ofcom|UK government|\/research\//);
  expect(limited).toContain("NCSC");
  expect(limited).toContain("None of them endorse KeepWise.");
});

it("shows a confirmed profile only after its wording clears on the page", () => {
  allowAbout();
  const ben = people[0];
  const saved = ben.confirmed;
  try {
    ben.confirmed = true;
    pendClaims();
    expect(render(<About />)).not.toContain("Ben, founder");
    confirmClaims();
    for (const html of [render(<About />), render(<PeoplePage />)]) {
      expect(html).toContain("Ben, founder");
      expect(html).toContain("Educator for 15 years");
      expect(html).not.toContain("Published author");
      expect(html).not.toMatch(/Lisa|neuroscien/);
      expect(html).toContain("Taught in international schools");
    }
  } finally {
    ben.confirmed = saved;
  }
});

it("uses the full company block on terms and checkout, plus a link in the home page body", async () => {
  allowAbout();
  confirmClaims();
  expect(render(<Home />).split("<main")[1].split("</main>")[0]).toContain('href="/about"');
  const checkout = await Checkout({ params: Promise.resolve({ tier: "system" }) });
  for (const html of [render(await Terms()), render(checkout)]) {
    expect(html).toContain(company.registeredOffice);
    expect(html).toContain(company.number);
    expect(html).toContain(`mailto:${company.contactEmail}`);
  }
});

it("fails closed on withdrawn registration and a withdrawn disclaimer", () => {
  allowAbout();
  confirmClaims();
  for (const [i, claim] of claims.entries()) {
    if (claim.owner === "KW-TRUST-A" && /registered in|None of them/.test(claim.wording)) {
      claims[i] = { ...claim, status: "withdrawn" };
    }
  }
  const html = render(<About />);
  expect(html).not.toContain(company.number);
  expect(html).not.toContain("Research we draw on");
});

it.each(["approved", "<Image src='/nspcc.svg' />", "<img src='x' />", "accredited", "approved by", "NCSC approved", "certified", "endorsed", "experts", "clinically proven"])(
  "rejects trust markup or copy %s", copy => {
    expect(trustViolations("components/trust/Example.tsx", copy)).not.toEqual([]);
  },
);

it.each(["NSPCC", "Ofcom", "NCSC", "ICO", "OpenAI", "ChatGPT", "police", "Daybreak"])("rejects a %s asset", name => {
  expect(trustViolations(`components/trust/marks/${name}.svg`, "")).not.toEqual([]);
});

it("provides the security mailbox and canonical file with a one-year expiry", () => {
  const file = readFileSync("public/.well-known/security.txt", "utf8");
  expect(file).toContain("Contact: mailto:security@keepwise.uk");
  expect(file).toContain("Canonical: https://keepwise.uk/.well-known/security.txt");
  expect(file).toContain("Expires: 2027-12-17T00:00:00Z");
});
