import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MDXRemote } from "next-mdx-remote/rsc";
import * as mdx from "../../components/Mdx";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import GuidesIndex from "../../app/guides/page";
import PlatformPage from "../../app/library/platforms/[slug]/page";
import PlatformsIndex from "../../app/library/platforms/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { GuideLabels } from "../../components/guides/GuideLabels";
import { PlatformEntryPage } from "../../components/topics/PlatformEntryPage";
import { getGuide, getGuides, type Guide } from "../../lib/guides";
import { getPlatformEntries, getPlatformEntry } from "../../lib/topics/platforms";
import { apps } from "../../lib/first-phone/facts";
import { byType } from "../../lib/content";
import * as release from "../../lib/release";
import FirstPhonePage from "../../app/first-phone/page";
import * as homeEntries from "../../lib/home-entries";
import FreshnessPage from "../../app/trust/freshness/page";
import { TopicAreaPage } from "../../components/topics/TopicAreaPage";
import { AREAS } from "../../lib/topics/areas";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn(), canAccessLibrary: vi.fn(async () => true) }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The text a reader sees: block elements break lines, as innerText does; inline elements join their neighbours,
// so "Set up <b>School</b>time." reads "Set up Schooltime." rather than gaining a space.
const BLOCK = /<\/?(?:address|article|aside|blockquote|br|dd|details|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>/gi;
export function visibleCopy(html: string) {
  return html.replace(BLOCK, "\n").replace(/<[^>]+>/g, "");
}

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
      expect(checkRenderedClaims(route, visibleCopy(html), claims), route).toEqual([]);
    }
    check("/guides", renderToStaticMarkup(<GuidesIndex />));
    for (const entry of getPlatformEntries()) {
      check(`/apps/${entry.slug}`, renderToStaticMarkup(<PlatformEntryPage entry={entry} />));
    }
    for (const guide of getGuides()) check(`/guides/${guide.slug}`, await renderGuide(guide));
  });

  // The signed-out gate cannot reach member pages, so check the signed-in platform guides here too.
  it("checks the rendered claims on every signed-in platform guide", async () => {
    vi.stubGlobal("React", React);
    const problems: string[] = [];
    for (const doc of byType("platform")) {
      const remote = mdx.Mdx({ source: doc.body }).props.children;
      const body = await MDXRemote(remote.props);
      vi.spyOn(mdx, "Mdx").mockReturnValueOnce(<div>{body}</div>);
      const html = renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug: doc.slug }) }));
      problems.push(...checkRenderedClaims(`/library/platforms/${doc.slug}`, visibleCopy(html), claims));
    }
    expect(problems).toEqual([]);
  });

  it("checks the rendered claims on the signed-in app catalogue, unfiltered", async () => {
    const html = renderToStaticMarkup(await PlatformsIndex());
    for (const doc of byType("platform")) expect(html, doc.slug).toContain(`/library/platforms/${doc.slug}`);
    expect(checkRenderedClaims("/library/platforms", visibleCopy(html), claims)).toEqual([]);
  });

  // Astra round 5, B8: zero missing sentences must also mean the pages pass once Ben approves the pending wording.
  // Approve every pending entry in memory only and check the real consumers of each guide and platform field.
  it("passes on every guide, platform, catalogue, topic and freshness page once the pending wording is approved", async () => {
    const approved = claims.map((c) => (c.status === "pending-ben" ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-20" } : c));
    const problems: string[] = [];
    const check = (route: string, html: string) => problems.push(...checkRenderedClaims(route, visibleCopy(html), approved));
    check("/guides", renderToStaticMarkup(<GuidesIndex />));
    for (const entry of getPlatformEntries()) check(`/apps/${entry.slug}`, renderToStaticMarkup(<PlatformEntryPage entry={entry} />));
    for (const guide of getGuides()) check(`/guides/${guide.slug}`, await renderGuide(guide));
    vi.stubGlobal("React", React);
    for (const doc of byType("platform")) {
      const remote = mdx.Mdx({ source: doc.body }).props.children;
      const body = await MDXRemote(remote.props);
      vi.spyOn(mdx, "Mdx").mockReturnValueOnce(<div>{body}</div>);
      check(`/library/platforms/${doc.slug}`, renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug: doc.slug }) })));
    }
    check("/library/platforms", renderToStaticMarkup(await PlatformsIndex()));
    for (const area of AREAS) check(`/topics/${area.slug}`, renderToStaticMarkup(<TopicAreaPage area={area} />));
    vi.spyOn(homeEntries, "showHomeEntries").mockReturnValue(true);
    check("/first-phone", renderToStaticMarkup(<FirstPhonePage />));
    check("/trust/freshness", renderToStaticMarkup(<FreshnessPage />));
    expect(problems).toEqual([]);
  }, 120_000);

  it("fails an unapproved sentence even inside approved wording, and an instruction is never a skipped label", () => {
    const guide = "content/guides/roblox-chat-and-spending.mdx";
    const sentence = "Check the store and console settings too.";
    const html = `<p>${sentence}</p>`;
    const longer = { id: "CLM-9101", wording: `Never ${sentence.toLowerCase()}`, status: "approved", sources: [guide], surfaces: ["/guides/roblox-chat-and-spending"] };
    expect(checkRenderedClaims("/guides/roblox-chat-and-spending", visibleCopy(html), [longer]).join("\n")).toContain("sentence not registered for this route");
    const stop = { id: "CLM-9102", wording: "Stop.", status: "pending-ben", sources: ["x"], surfaces: ["/elsewhere"] };
    expect(checkRenderedClaims("/somewhere", "Stop.\nKeep going", [stop]).join("\n")).toContain("CLM-9102 is pending-ben");
    const label = { id: "CLM-9103", wording: "Official help", status: "pending-ben", sources: ["x"], surfaces: ["/elsewhere"] };
    // A pending short label standing alone as its own block is public copy, so it fails too (Astra round 6, B5).
    expect(checkRenderedClaims("/somewhere", "Official help\nKeep going", [label]).join("\n")).toContain("CLM-9103 is pending-ben");
  });

  it("joins inline markup without adding spaces and breaks lines at blocks", () => {
    expect(visibleCopy("<p>Set up <b>School</b>time.</p><li>Next</li>")).toBe("\nSet up Schooltime.\n\nNext\n");
  });

  it("shows evidence only for guides the catalogue can open", () => {
    const { servedPath } = release;
    vi.spyOn(release, "servedPath").mockImplementation((path) =>
      path === "/guides/whatsapp-settings" ? undefined : servedPath(path));
    const index = renderToStaticMarkup(<GuidesIndex />);
    expect(index.includes('href="/guides/whatsapp-settings"')).toBe(false);
    expect(index).toContain('href="/guides/roblox-chat-and-spending"');
    expect(index.match(/>Full guide</g)).toHaveLength(getGuides().length - 1);
    expect(index).not.toContain("Device-tested");
  });

  it("pairs WhatsApp reader ages with the UK rule for independent use and a conditional fallback", async () => {
    const guide = getGuide("whatsapp-settings")!;
    const index = renderToStaticMarkup(<GuidesIndex />);
    const card = index.split('href="/guides/whatsapp-settings"')[1].split("</details>")[0];
    const app = renderToStaticMarkup(<PlatformEntryPage entry={getPlatformEntry("whatsapp")!} />);
    for (const html of [card, app, await renderGuide(guide)]) {
      expect(html).toContain("Reader ages 11 to 12, 13 to 14");
      expect(html).toContain('href="https://www.whatsapp.com/legal/terms-of-service-uk"');
      expect(html).toContain("UK terms say 13 or over to use it on your own");
      expect(html).toMatch(/Check whether a parent-managed account is available in the UK.*wait until 13/);
      expect(html).toContain("Pointer to the maker’s help");
      expect(html).toContain('Source consulted <time dateTime="2026-12-21">');
      expect(html).not.toContain("Device-tested");
    }
  });

  it("keeps undated and future sources out of Checked against", async () => {
    const help = { title: "Help page", url: "https://example.org/help", makerHelp: true };
    const later = { title: "Other page", url: "https://example.org/later", consultedOn: "2999-01-01" };
    const dated = { title: "Terms", url: "https://example.org/terms", consultedOn: "2026-11-01" };
    const html = await renderGuide({ ...roblox, sourceLinks: [help, dated, later] });
    // "Checked against" needs a recorded full source check; otherwise the dated list is "Sources consulted" (Astra round 6, B4).
    const checked = html.split(/(?:Checked against|Sources consulted)<\/h2>/)[1].split("</ul>")[0];
    expect(checked).toContain(dated.url);
    expect(checked).not.toContain(help.url);
    expect(checked).not.toContain(later.url);
    const undated = await renderGuide({ ...roblox, sourceLinks: [help, later] });
    expect(undated).toContain(later.url);
    expect(undated).not.toMatch(/Checked against|Sources? consulted<|Device-tested/);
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

  it("uses the final consultation for every guide affected by the 13 unverified URLs", () => {
    const audit = readFileSync("docs/content/guides-qa-2026-12.md", "utf8");
    const original = audit.split("## 2.")[0].split("\n").filter(line => line.includes("| Unverified."));
    const repairs = audit.split("## 4.")[1].split("## 5.")[0].split("\n");
    expect(original).toHaveLength(13);
    for (const row of original) {
      const [, number, cited, guides] = row.split("|").map(cell => cell.trim());
      const repair = repairs.find(line => line.startsWith(`| ${number} | `))!;
      const oldUrl = cited.match(/\((https:[^)]+)\)/)![1];
      const finalUrl = repair.match(/\((https:[^)]+)\)/)![1];
      for (const slug of guides.replace(/`/g, "").split(", ")) {
        const links = getGuide(slug)!.sourceLinks;
        // The 12 Dec repair, or a later full source review (20 Dec) that consulted the same final page again.
        expect(links.find(s => s.url === finalUrl)?.consultedOn ?? "", `${slug} ${finalUrl}`).toMatch(/^2026-12-(12|20|21)$/);
        if (oldUrl !== finalUrl) expect(links.map(s => s.url), slug).not.toContain(oldUrl);
      }
    }
  });

  it("dates the UK Xbox link only once the UK page itself was opened (20 Dec full source review)", async () => {
    const guide = getGuide("game-consoles")!;
    expect(guide.sourceLinks.find((s) => s.url === "https://www.xbox.com/en-GB/family-hub")?.consultedOn).toBe("2026-12-20");
    const [checked] = (await renderGuide(guide)).split("Further reading</h2>");
    expect(checked).toContain("www.xbox.com/en-GB/family-hub");
    expect(guide.summary + guide.body).not.toMatch(/console has a free family app/i);
  });

  it("keeps Twitch's label announcement separate from current settings help", () => {
    const guide = getGuide("twitch-settings")!;
    expect(guide.body).not.toMatch(/current help linked|filters are on automatically/i);
    expect(guide.body).toContain("check which filters are on");
  });

  it("keeps the indexed Steam FAQ as maker help and dates it once it was read (21 Dec, real browser)", async () => {
    const guide = getGuide("steam-families")!;
    const [intro, sources] = (await renderGuide(guide)).split(/(?:Checked against|Sources consulted)<\/h2>/);
    const [checked] = sources.split("Further reading</h2>");
    expect(intro).toContain("Pointer to the maker’s help");
    expect(intro).toContain("help.steampowered.com");
    expect(checked).toContain("www.pcworld.com/article/2270024/");
    expect(checked).toContain("help.steampowered.com/en/faqs/view/054C-3167-DD7F-49D4");
    expect(guide.sourceLinks.find((s) => s.url.includes("054C-3167"))?.consultedOn).toBe("2026-12-21");
    expect(guide.summary + guide.body).not.toMatch(/six people|Account Details/i);
  });

  it("shows the same guide evidence on the app and guide, with separate provider rules", async () => {
    const app = apps.find((a) => a.id === "roblox")!;
    const entry = getPlatformEntry("roblox")!;
    for (const html of [renderToStaticMarkup(<PlatformEntryPage entry={entry} />), await renderGuide(roblox)]) {
      expect(html).toContain("Full guide");
      expect(html).toContain("Pointer to the maker’s help");
      expect(html).toContain(`href="${app.parentPages[0].url}"`);
      expect(html).toContain('Source consulted <time dateTime="2026-12-21">21 December 2026</time>');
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
    // Reddit's guide now cites Reddit's own help pages, marked as maker help. A guide citing only news and
    // government pages (growing up online) still shows no pointer.
    expect(labels(getGuide("reddit-for-teens")!)).toContain("Pointer to the maker’s help");
    expect(labels(getGuide("growing-up-online")!)).not.toContain("Pointer to the maker’s help");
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
