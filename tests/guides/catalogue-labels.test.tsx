import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MDXRemote } from "next-mdx-remote/rsc";
import * as mdx from "../../components/Mdx";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import PlatformPage from "../../app/library/platforms/[slug]/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { GuideLabels } from "../../components/guides/GuideLabels";
import { PlatformEntryPage } from "../../components/topics/PlatformEntryPage";
import { getGuide, getGuides, type Guide } from "../../lib/guides";
import { getPlatformEntries, getPlatformEntry } from "../../lib/topics/platforms";
import { apps } from "../../lib/first-phone/facts";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Resolve the async server component before React's synchronous static render.
async function renderGuide(guide: Guide) {
  vi.stubGlobal("React", React);
  const remote = mdx.Mdx({ source: guide.body }).props.children;
  const body = await MDXRemote(remote.props);
  vi.spyOn(mdx, "Mdx").mockReturnValueOnce(<div>{body}</div>);
  return renderToStaticMarkup(<GuidePage guide={guide} />);
}

describe("catalogue evidence labels", () => {
  const roblox = getGuide("roblox-chat-and-spending")!;
  const labels = (overrides: Partial<Guide>) => renderToStaticMarkup(<GuideLabels guide={{ ...roblox, ...overrides }} />);

  it("checks the rendered claims across every app and guide", async () => {
    function check(route: string, html: string) {
      // Preserve block boundaries as innerText does, including the break after the site header.
      const copy = html.replace(/<\/(?:header|h[1-6]|p|li|section|div)>/g, "\n").replace(/<[^>]+>/g, " ");
      expect(checkRenderedClaims(route, copy, claims), route).toEqual([]);
    }
    for (const entry of getPlatformEntries()) {
      check(`/apps/${entry.slug}`, renderToStaticMarkup(<PlatformEntryPage entry={entry} />));
    }
    for (const guide of getGuides()) check(`/guides/${guide.slug}`, await renderGuide(guide));
  });

  it("ties each dated source to the recorded audit and makes no current device claim", () => {
    const audit = readFileSync("docs/content/guides-qa-2026-12.md", "utf8");
    for (const guide of getGuides()) {
      const source = guide.sourceLinks.find((s) => s.consultedOn);
      expect(source?.consultedOn, guide.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (source?.consultedOn === "2026-12-12") expect(audit, guide.slug).toContain(`(${source.url})`);
      expect(guide.deviceTest, guide.slug).toBeUndefined();
      expect(labels(guide), guide.slug).not.toContain("Device-tested");
    }
  });

  it("shows the same guide evidence on the app and guide, with separate provider rules", async () => {
    const app = apps.find((a) => a.id === "roblox")!;
    const entry = getPlatformEntry("roblox")!;
    for (const html of [renderToStaticMarkup(<PlatformEntryPage entry={entry} />), await renderGuide(roblox)]) {
      expect(html).toContain("Full guide");
      expect(html).toContain("Pointer to the maker’s help");
      expect(html).toContain(`href="${app.parentPages[0].url}"`);
      expect(html).toContain('Source consulted <time dateTime="2026-12-12">12 December 2026</time>');
      expect(html).toContain("Reader ages 5 to 10");
      expect(html).toContain(`href="${app.source}"`);
      expect(html).toContain("Roblox’s minimum age and account rules");
      expect(html).not.toMatch(/Device-tested|Suits ages|Last checked:/);
    }
  });

  it("distinguishes a prepared member pointer from a full library guide", async () => {
    vi.stubGlobal("React", React);
    const page = async (slug: string) => renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug }) }));
    const pointer = await page("xbox");
    expect(pointer).toContain("Pointer to the maker’s help");
    expect(pointer).toContain('Source consulted <time dateTime="2026-11-12">');
    expect(pointer).not.toMatch(/Full guide|Device-tested/);
    vi.spyOn(mdx, "Mdx").mockReturnValueOnce(<div />);
    const full = await page("roblox");
    expect(full).toContain("Full guide");
    expect(full).toContain("Reader ages");
    expect(full).not.toMatch(/Source consulted|Device-tested/);
  });

  it("uses marked help only, never a third-party citation or an edit date", () => {
    const iphone = getGuide("first-iphone")!;
    expect(iphone.sourceLinks.find((s) => s.makerHelp)?.url).toBe("https://support.apple.com/en-gb/108806");
    expect(labels(iphone)).toContain("Pointer to the maker’s help");
    expect(labels(getGuide("reddit-for-teens")!)).not.toContain("Pointer to the maker’s help");
    const pointer = { title: "Example help", url: "https://example.org/help", makerHelp: true };
    const html = labels({ body: " ", sourceLinks: [pointer] });
    expect(html).toContain("Pointer to the maker’s help");
    expect(html).not.toMatch(/Full guide|Source consulted|Device-tested/);
    expect(labels({ sourceLinks: [{ ...pointer, consultedOn: "2026-02-30" }] })).not.toContain("Source consulted");
  });

  it("requires a dated device record and keeps its internal reference out of the page", () => {
    const deviceTest = { date: "2026-10-01", device: "Example phone", record: "fixture-walkthrough" };
    const html = labels({ deviceTest });
    expect(html).toContain('Device-tested <time dateTime="2026-10-01">1 October 2026</time> on Example phone');
    expect(html).not.toContain(deviceTest.record);
    for (const missing of [{ date: "2026-02-30" }, { date: "2999-01-01" }, { device: " " }, { record: "" }]) {
      expect(labels({ deviceTest: { ...deviceTest, ...missing } })).not.toContain("Device-tested");
    }
  });
});
