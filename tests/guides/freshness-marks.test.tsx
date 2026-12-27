import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GuideRoute from "../../app/guides/[slug]/page";
import AppRoute from "../../app/apps/[slug]/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { PlatformEntryPage } from "../../components/topics/PlatformEntryPage";
import * as marks from "../../components/guides/FreshnessMark";
import { getGuide, getGuides, type Guide } from "../../lib/guides";
import { getPlatformEntries, getPlatformEntry } from "../../lib/topics/platforms";
import * as watch from "../../lib/trust/rechecks";
import recorded from "../../content/watch/state.json";

vi.mock("../../components/Mdx", () => ({ Mdx: () => null }));
// A fixed snapshot of the Roblox guide's sources (as of 20 Dec 2026), so these checks of the mark's
// rules don't move whenever the live guide is re-checked against its sources.
const { robloxLinks } = vi.hoisted(() => ({ robloxLinks: [{"title": "Roblox Help: monthly spending limits", "url": "https://en.help.roblox.com/hc/en-us/articles/55228551609620-Monthly-Spending-Limits"}, {"title": "Roblox Help: how do I add trusted friends?", "url": "https://en.help.roblox.com/hc/en-us/articles/46158344285204"}, {"title": "Roblox Help: how do I change my age?", "url": "https://en.help.roblox.com/hc/en-us/articles/360031323611"}, {"title": "Roblox Help: what happens as my child gets older on Roblox", "url": "https://en.help.roblox.com/hc/en-us/articles/30428367965460"}, {"title": "Roblox: age checks required to chat", "url": "https://about.roblox.com/newsroom/2026/01/roblox-age-checks-required-to-chat"}, {"title": "Roblox: what families should know about Roblox Kids and Roblox Select", "url": "https://about.roblox.com/newsroom/2026/05/what-families-should-know-roblox-kids-select", "consultedOn": "2026-12-12"}, {"title": "Roblox: about facial age estimation", "url": "https://about.roblox.com/age-estimation"}, {"title": "Roblox Help: Parental Controls FAQ", "url": "https://en.help.roblox.com/hc/en-us/articles/30428248050068-Parental-Controls-FAQ", "consultedOn": "2026-12-20"}] }));
vi.mock("../../lib/guides", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../lib/guides")>();
  const pin = <T extends { slug: string } | undefined>(g: T): T =>
    g && g.slug === "roblox-chat-and-spending" ? ({ ...g, sourceLinks: robloxLinks, sourcesCheckedOn: undefined } as T) : g;
  return { ...real, getGuide: (slug: string) => pin(real.getGuide(slug)), getGuides: () => real.getGuides().map(pin), guideForPlatform: (slug: string) => pin(real.guideForPlatform(slug)) };
});

vi.mock("next/server", () => ({ connection: vi.fn() }));

// The watcher rewrites this file each week, so its type must not depend on which sources it holds.
const state = recorded as { sources: Record<string, object> };
const guide = getGuide("roblox-chat-and-spending")!;
const entry = getPlatformEntry("roblox")!;
const source = guide.sourceLinks.find(s => s.consultedOn)!;
const on = "2026-12-20";
const run = { on, total: 3, firstRecorded: 0, compared: 3, failures: [], lastSuccessOn: on };
const baseline = { recordedOn: "2026-12-10", fingerprint: "0123456789abcdef" };
const guideHtml = (changes: Partial<Guide> = {}) =>
  renderToStaticMarkup(<GuidePage guide={{ ...guide, ...changes }} showFreshness />);
const appHtml = () => renderToStaticMarkup(<PlatformEntryPage entry={entry} showFreshness />);

function rechecking(html: string) {
  expect(html).toContain("No current source check shown ·");
  expect(html).toContain('href="/trust#q-wrong"');
  expect(html).not.toMatch(/We consulted|Source consulted|<time/);
}

describe("public source checks", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
    vi.spyOn(watch, "getLastWatchRun").mockReturnValue(run);
    vi.spyOn(watch, "getRechecks").mockReturnValue([]);
    vi.spyOn(state, "sources", "get").mockReturnValue({ [source.url]: baseline });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it.each([undefined, "1"])("keeps pending wording off both routes with flag %s", async flag => {
    vi.stubEnv("KEEPWISE_FRESHNESS_MARKS", flag);
    // Before the mark's wording was approved.
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    const page = await GuideRoute({ params: Promise.resolve({ slug: guide.slug }) });
    const app = await AppRoute({ params: Promise.resolve({ slug: entry.slug }) });
    for (const html of [renderToStaticMarkup(page), renderToStaticMarkup(app)]) {
      expect(html).toContain("Source consulted");
      expect(html).not.toContain("How we handle corrections");
    }
  });

  it("wires both routes to the mark, including every page without a watcher run", async () => {
    vi.spyOn(marks, "showFreshnessMarks").mockResolvedValue(true);
    vi.mocked(watch.getLastWatchRun).mockReturnValue(undefined);
    for (const { slug } of getGuides()) {
      rechecking(renderToStaticMarkup(await GuideRoute({ params: Promise.resolve({ slug }) })));
    }
    for (const { slug } of getPlatformEntries()) {
      rechecking(renderToStaticMarkup(await AppRoute({ params: Promise.resolve({ slug }) })));
    }
  });

  it("names and links the consulted source on both pages, never the edit or fetch date", () => {
    for (const html of [guideHtml(), appHtml()]) {
      expect(html).toContain(`We consulted <a href="${source.url}" rel="noopener noreferrer">${source.title}</a> on <time dateTime="2026-12-12">12 December 2026</time>`);
      expect(html).toContain('href="/trust#q-wrong">How we handle corrections</a>');
      expect(html.match(/<time/g)).toHaveLength(1);
      expect(html).not.toMatch(/Source consulted|No current source check shown ·/);
    }
  });

  it("keeps links without a date when the check is missing, invalid, future or overdue", () => {
    for (const consultedOn of [undefined, "2026-02-30", "2026-12-22", "2026-09-16"]) {
      const html = guideHtml({ sourceLinks: [{ ...source, consultedOn }] });
      rechecking(html);
      expect(html).toContain(source.url);
    }
    rechecking(guideHtml({ sourceLinks: [] }));
    // An edit date neither earns nor withdraws a check: only the consultation dates count.
    expect(guideHtml({ updatedAt: "2026-09-16" })).toContain(`We consulted <a href="${source.url}"`);
    rechecking(appHtmlForMissingGuide());
  });

  it("uses the guide kind's inclusive deadline", () => {
    const changes = { kind: "AI guide", sourceLinks: [{ ...source, consultedOn: "2026-10-22" }] };
    expect(guideHtml(changes)).toContain("22 October 2026");
    vi.setSystemTime(new Date("2026-12-22T00:00:00Z"));
    rechecking(guideHtml(changes));
  });

  it("does not attribute a press article's date to the maker", () => {
    const steam = getGuide("steam-families")!;
    vi.spyOn(state, "sources", "get").mockReturnValue(Object.fromEntries(steam.sourceLinks.map(s => [s.url, baseline])));
    rechecking(guideHtml(steam));
  });

  it("requires a recent watcher run and a baseline for the exact source", () => {
    vi.mocked(watch.getLastWatchRun).mockReturnValueOnce(undefined).mockReturnValueOnce({ ...run, on: "2026-12-01" });
    rechecking(guideHtml());
    rechecking(appHtml());
    vi.spyOn(state, "sources", "get").mockReturnValue({});
    rechecking(guideHtml());
  });

  it("withholds a date when another official check has lapsed or a change is pending", () => {
    const another = { ...source, url: source.url + "-other", consultedOn: "2026-08-01" };
    vi.spyOn(state, "sources", "get").mockReturnValue({ [source.url]: baseline, [another.url]: baseline });
    rechecking(guideHtml({ sourceLinks: [source, another] }));
    vi.spyOn(state, "sources", "get").mockReturnValue({ [source.url]: { ...baseline, pendingFingerprint: "fedcba9876543210" } });
    rechecking(appHtml());
  });

  it("honours open changes and failed fetches by page or URL", () => {
    const change = { url: "https://example.org", pages: [`/guides/${guide.slug}`], raisedOn: on, bits: 12, reason: "changed" };
    vi.mocked(watch.getRechecks).mockReturnValue([change]);
    rechecking(guideHtml());
    rechecking(appHtml());
    vi.mocked(watch.getRechecks).mockReturnValue([{ ...change, pages: ["/apps/roblox"] }]);
    rechecking(appHtml());
    expect(guideHtml()).toContain("12 December 2026");
    vi.mocked(watch.getLastWatchRun).mockReturnValue({ ...run, failures: [{ pages: [], url: source.url, status: 503 }] });
    rechecking(guideHtml());
  });
});

function appHtmlForMissingGuide() {
  return renderToStaticMarkup(<PlatformEntryPage entry={{ ...entry, slug: "no-guide" }} showFreshness />);
}
