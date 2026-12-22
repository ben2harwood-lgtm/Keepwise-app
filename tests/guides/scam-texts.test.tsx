import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXRemote } from "next-mdx-remote/rsc";
import { afterEach, expect, it, vi } from "vitest";
import GuideRoute, { generateMetadata, generateStaticParams } from "../../app/guides/[slug]/page";
import GuidesIndex from "../../app/guides/page";
import robots from "../../app/robots";
import sitemap, { sitemapPaths } from "../../app/sitemap";
import { Mdx } from "../../components/Mdx";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import * as drafts from "../../content/guides/scam-texts";
import { getGuide, guidesForArea } from "../../lib/guides";

const claimStatuses = {
  "royal-mail-parcel-fee": { "CLM-200": "approved", "CLM-201": "approved" },
  "hmrc-refund": { "CLM-202": "approved", "CLM-203": "approved" },
  "hi-mum-new-number": { "CLM-204": "approved", "CLM-205": "approved" },
  "dvla-vehicle-tax": { "CLM-206": "approved", "CLM-207": "approved" },
  "bank-fraud-team-call": { "CLM-208": "approved", "CLM-209": "approved" },
  "whatsapp-code-request": { "CLM-241": "approved", "CLM-242": "approved" },
  "deepfake-voice-call": { "CLM-243": "approved", "CLM-244": "approved" },
  "delivery-app-refund": { "CLM-245": "approved", "CLM-246": "approved" },
};
const slugs = Object.keys(claimStatuses);
const paths = slugs.map(slug => `/guides/${slug}`);
const afterApproval = Date.parse("2026-12-17T22:00:00Z");

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps pending drafts out of the guide route, catalogues and search, even with the page flag set", async () => {
  vi.useFakeTimers({ now: afterApproval, toFake: ["Date"] });
  vi.stubGlobal("React", React);
  expect(drafts.scamTextGuides.map(g => g.slug)).toEqual(slugs);
  // One pending reporting footer must withhold all eight guides.
  vi.spyOn(claims.find(c => c.id === "CLM-233")!, "status", "get").mockReturnValue("pending-ben");
  for (const flag of [undefined, "1"]) {
    vi.stubEnv("KEEPWISE_SCAM_TEXT_PAGES", flag);
    const html = renderToStaticMarkup(<GuidesIndex />);
    for (const slug of slugs) {
      const props = { params: Promise.resolve({ slug }) };
      expect(getGuide(slug)).toBeUndefined();
      expect(generateStaticParams()).not.toContainEqual({ slug });
      expect(guidesForArea("scams-and-money").some(g => g.slug === slug)).toBe(false);
      expect(html).not.toContain(`/guides/${slug}`);
      expect(sitemapPaths()).not.toContain(`/guides/${slug}`);
      expect(await generateMetadata(props)).toEqual({ robots: { index: false, follow: false } });
      await expect(GuideRoute(props)).rejects.toThrow(/404/);
    }
  }
  expect(sitemap()).toEqual([]);
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  expect(getGuide("parcel-texts")).toBeDefined();
  expect(getGuide("hi-mum-texts")).toBeDefined();
});

it("includes the guides in static paths and sitemap candidates only after release", () => {
  vi.useFakeTimers({ now: afterApproval, toFake: ["Date"] });
  vi.stubEnv("KEEPWISE_SCAM_TEXT_PAGES", undefined);
  expect(drafts.publishedScamTexts()).toEqual([]);
  vi.stubEnv("KEEPWISE_SCAM_TEXT_PAGES", "1");
  expect(generateStaticParams()).toEqual(expect.arrayContaining(slugs.map(slug => ({ slug }))));
  expect(sitemapPaths()).toEqual(expect.arrayContaining(paths));
  expect(sitemap()).toEqual([]);
});

it.each(Object.entries(claimStatuses))("renders a short answer and practical next steps for %s", async (slug, statuses) => {
  vi.stubGlobal("React", React);
  const guide = drafts.scamTextGuides.find(g => g.slug === slug)!;
  const remote = Mdx({ source: guide.body }).props.children;
  const html = renderToStaticMarkup(await MDXRemote(remote.props));
  const answer = html.split("<h2>")[0].replace(/<[^>]+>/g, " ").trim();
  const words = (guide.summary + " " + answer).split(/\s+/).length;
  expect(words).toBeGreaterThanOrEqual(120);
  expect(words).toBeLessThanOrEqual(180);
  expect(html).toContain("Fictional example");
  expect(html).toContain("<h2>What to do now</h2>");
  expect(html.match(/<ol>/g)).toHaveLength(1);
  expect(html.split("<ol>")[1].split("</ol>")[0].match(/<li>/g)).toHaveLength(3);
  expect(guide.sourceLinks.length).toBeGreaterThanOrEqual(2);
  for (const link of guide.sourceLinks) expect(new URL(link.url).protocol).toBe("https:");
  expect(html).toContain('href="/code-word"');
  expect(html).toContain('href="/first-hour"');
  expect(html).toContain("Ask someone");
  expect(decodeURIComponent(html)).toMatch(/href="mailto:\?body=Could you call me/);
  expect(html).toContain("nude or sexual image of anyone under 18");
  expect(html.indexOf("nude or sexual image")).toBeLessThan(html.indexOf("7726"));
  expect(html).toContain("7726");
  expect(html).toContain("mailto:report@phishing.gov.uk");
  expect(html).toMatch(/England, Wales and Northern Ireland.*reportfraud.police.uk.*0300 123 2040/);
  expect(html).toMatch(/Scotland.*Police Scotland.*101/);
  expect(html).toContain(guide.updatedAt);
  expect(guide.title + guide.summary + html.replace(/<[^>]+>/g, "")).not.toMatch(/\b(safe|genuine|protected|guarantee)\b|checker/i);
  expect(html).not.toMatch(/<form|<input|<textarea|scam-checker/i);
  const registered = claims.filter(c => c.surfaces.includes(`/guides/${slug}`));
  expect(registered.length).toBeGreaterThan(0);
  expect(Object.fromEntries(registered.map(c => [c.id, c.status]))).toEqual({
    ...statuses,
    "CLM-233": "approved",
  });
  // Require an exact match for the whole guide, including the table-formatted draft.
  const footer = registered.find(c => c.id === "CLM-233")!.wording;
  const wording = registered.map(c => c.wording);
  expect(wording).toContain(guide.title);
  expect(guide.body.endsWith("\n\n" + footer)).toBe(true);
  const copy = guide.summary + "\n\n" + guide.body.slice(0, -footer.length - 2);
  expect(wording).toContain(slug === "hi-mum-new-number" ? copy : copy
    .replace(/^## (.+)$/gm, "**$1**").replace(/\n/g, "<br>"));
});
