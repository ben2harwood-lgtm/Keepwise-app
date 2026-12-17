import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXRemote } from "next-mdx-remote/rsc";
import { afterEach, expect, it, vi } from "vitest";
import GuideRoute, { generateMetadata, generateStaticParams } from "../../app/guides/[slug]/page";
import GuidesIndex from "../../app/guides/page";
import robots from "../../app/robots";
import sitemap, { sitemapPaths } from "../../app/sitemap";
import { Mdx } from "../../components/Mdx";
import { claims } from "../../content/claims/register.json";
import * as drafts from "../../content/guides/scam-texts";
import { getGuide, guidesForArea } from "../../lib/guides";

const slugs = [
  "royal-mail-parcel-fee", "hmrc-refund", "hi-mum-new-number", "dvla-vehicle-tax",
  "bank-fraud-team-call", "whatsapp-code-request", "deepfake-voice-call", "delivery-app-refund",
];
const paths = slugs.map(slug => `/guides/${slug}`);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps pending drafts out of the guide route, catalogues and search, even with the page flag set", async () => {
  vi.stubGlobal("React", React);
  expect(drafts.scamTextGuides.map(g => g.slug)).toEqual(slugs);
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
  vi.spyOn(drafts, "publishedScamTexts").mockReturnValue(drafts.scamTextGuides);
  expect(generateStaticParams()).toEqual(expect.arrayContaining(slugs.map(slug => ({ slug }))));
  expect(sitemapPaths()).toEqual(expect.arrayContaining(paths));
  expect(sitemap()).toEqual([]);
});

it.each(slugs)("renders a short answer and practical next steps for %s", async slug => {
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
  expect(registered.every(c => c.status === "pending-ben")).toBe(true);
  // Require an exact match for the whole guide, including the table-formatted draft.
  const footer = registered.find(c => c.id === "CLM-233")!.wording;
  const wording = registered.map(c => c.wording);
  expect(wording).toContain(guide.title);
  expect(guide.body.endsWith("\n\n" + footer)).toBe(true);
  const copy = guide.summary + "\n\n" + guide.body.slice(0, -footer.length - 2);
  expect(wording).toContain(slug === "hi-mum-new-number" ? copy : copy
    .replace(/^## (.+)$/gm, "**$1**").replace(/\n/g, "<br>"));
});
