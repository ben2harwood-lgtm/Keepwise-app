import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GuideRoute, { generateMetadata } from "../../app/guides/[slug]/page";
import { FreshnessMark } from "../../components/guides/FreshnessMark";
import { SearchArticle } from "../../components/SearchArticle";
import { SiteHeader } from "../../components/SiteHeader";
import { getGuides } from "../../lib/guides";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { guideTemplateClaim } from "../../lib/trust/claims";
import { recordedDay } from "../../components/guides/GuideLabels";

/**
 * Astra roll-25 Q01: with guide check dates off, the real guide pages (the route module and its generateMetadata,
 * real MDX bodies, search switched on so the structured data renders) say or imply no check date anywhere.
 *
 * What they do carry, and why it stays:
 * - JSON-LD Article.dateModified, from the guide's updatedAt. schema.org defines it as the date the work was last
 *   modified: it is the edit date, the same one the page labels "Updated", and never a check. No datePublished,
 *   lastReviewed, reviewedBy, review or other date field is present.
 * - "Source consulted [date]" and a date beside each source link: when that one source was consulted. Astra
 *   (roll-25 Q01, answer 1) confirms consultation dates are legitimate.
 * The meta tags (title, description, canonical, Open Graph, robots) carry no date.
 */

vi.mock("next/server", () => ({ connection: vi.fn() }));
// This file checks the locked state: pin the approval record to null whatever the build holds, so it is checked
// the same way before and after the dates open. tests/trust/guide-check-dates-unlocked.test.tsx checks a valid record,
// and tests/trust/guide-check-dates-lock.test.ts checks the record the build actually holds.
vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: null,
}));
vi.mock("../../lib/brand", async (load) => {
  const { brand } = await load<typeof import("../../lib/brand")>();
  return { brand: { ...brand, url: "https://keepwise.uk" } };
});

beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_SEARCH_LIVE", "1");
});
afterEach(() => vi.unstubAllEnvs());

const ISO = /\d{4}-\d{2}-\d{2}/;
const CHECK_WORDS = /checked on|check date|last checked|sources checked|AI checked|checked against|full source check|reviewed on|verified on|last reviewed|confirmed check/i;
const LD_KEYS: Record<string, string[]> = {
  Organization: ["@type", "@id", "name", "url", "founder"],
  Article: ["@type", "headline", "dateModified", "url", "author"],
  BreadcrumbList: ["@type", "itemListElement"],
};
/** Each <time> must be a consulted date: "Source consulted <time>" or a source link's " · <time>". */
const ALLOWED_TIME = /(?:Source consulted |<\/a> · )<time dateTime="\d{4}-\d{2}-\d{2}">[^<]*<\/time>/g;

function visibleText(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
}

it("is checked with dates off", () => expect(GUIDE_CHECK_DATES_OPEN).toBe(false));

it.each(getGuides().map((g) => [g.slug, g] as const))("%s: no check date in its page, metadata or structured data", async (slug, guide) => {
  const params = Promise.resolve({ slug });
  const html = renderToStaticMarkup(await GuideRoute({ params }));
  const meta = await generateMetadata({ params });

  // Structured data: exactly the known nodes and keys; the only date is the edit date.
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts).toHaveLength(1);
  const graph = JSON.parse(scripts[0][1])["@graph"] as Record<string, unknown>[];
  expect(graph.map((n) => n["@type"])).toEqual(["Organization", "Article", "BreadcrumbList"]);
  for (const node of graph) expect(Object.keys(node), String(node["@type"])).toEqual(LD_KEYS[node["@type"] as string]);
  const article = graph[1];
  expect(article.dateModified).toBe(guide.updatedAt);
  const withoutEdit = JSON.stringify({ ...article, dateModified: null }) + JSON.stringify(graph[0]) + JSON.stringify(graph[2]);
  expect(withoutEdit).not.toMatch(ISO);
  expect(scripts[0][1]).not.toMatch(CHECK_WORDS);

  // Meta tags carry no date and no check wording.
  expect(JSON.stringify(meta)).not.toMatch(ISO);
  expect(JSON.stringify(meta)).not.toMatch(CHECK_WORDS);

  // Visible page, header and body included: only consulted dates, and no check wording.
  // The one other date allowed is the edit date, labelled "Updated", once its line is approved for this guide.
  // It must be exactly the guide's updatedAt; before approval it must not show at all.
  const times = html.match(/<time[^>]*>/g) ?? [];
  const updated = html.match(/<p class="[^"]*">Updated <time dateTime="([^"]+)">[^<]*<\/time><\/p>/g) ?? [];
  const editDateShown = Boolean(recordedDay(guide.updatedAt)) && guideTemplateClaim("Updated [date]", slug);
  expect(updated, "the edit date shows once, only when its line is approved").toEqual(editDateShown
    ? [expect.stringContaining(`Updated <time dateTime="${guide.updatedAt}">`)] : []);
  expect(html.match(ALLOWED_TIME) ?? [], "every other date is a consulted date").toHaveLength(times.length - updated.length);
  expect(visibleText(html)).not.toMatch(CHECK_WORDS);
  expect(html).not.toMatch(/itemprop="date|name="(?:date|last-modified|article:modified_time)"/i);
});

it("FreshnessMark, SiteHeader and SearchArticle say nothing about a check date", () => {
  for (const guide of getGuides()) {
    const mark = renderToStaticMarkup(<FreshnessMark guide={guide} page={`/guides/${guide.slug}`} />);
    // Either the plain no-mark line, or "We consulted [source] on [date]": a consultation, not a check.
    expect(mark, guide.slug).toMatch(/^(?:No current source check shown · |We consulted <a [^>]+>[^<]+<\/a> on <time dateTime="\d{4}-\d{2}-\d{2}">[^<]+<\/time> · )/);
    expect(mark.match(/<time/g)?.length ?? 0, guide.slug).toBeLessThanOrEqual(1);
    expect(visibleText(mark), guide.slug).not.toMatch(CHECK_WORDS);
  }
  const header = renderToStaticMarkup(<SiteHeader />);
  expect(header).not.toMatch(/<time|application\/ld\+json/);
  expect(visibleText(header)).not.toMatch(CHECK_WORDS);
  const article = renderToStaticMarkup(<SearchArticle path="/guides/first-iphone" headline="x" dateModified="2026-12-01" />);
  expect(article).toContain('"dateModified":"2026-12-01"');
  expect(article).not.toMatch(/datePublished|lastReviewed|reviewedBy|"review"/);
});
