import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AppEntryPage from "../../app/apps/[slug]/page";
import EmergencyPage from "../../app/emergency/page";
import AiTopicPage from "../../app/topics/ai/page";
import { getGuide, getGuides, guideArea, guideForPlatform, guidesForArea } from "../../lib/guides";
import { getPlatformEntries } from "../../lib/topics/platforms";
import { AREAS } from "../../lib/topics/areas";
import config from "../../scripts/gate/config.json";

/** Public free guides (Team 8): every guide is dated, sourced, in a real area, and links only to pages that exist. */
const guides = getGuides();

function routeExists(href: string): boolean {
  const clean = href.split(/[?#]/)[0].replace(/\/$/, "");
  if (clean.startsWith("/guides/")) return !!getGuide(clean.slice("/guides/".length));
  const dir = path.join(process.cwd(), "app", clean);
  return fs.existsSync(path.join(dir, "page.tsx"));
}

describe("free guides", () => {
  const aiGuides = ["/guides/ai-companions", "/guides/nudify-apps", "/guides/deepfake-of-your-child"];

  it.each(["ai-chatbots", "other-ai-apps", "growing-up-online", "cyberbullying", "snapchat-family-center"])(
    "links from %s to all three AI harm guides",
    (slug) => {
      const body = getGuide(slug)!.body;
      for (const href of aiGuides) expect(body).toContain(`](${href})`);
    },
  );

  it("links to all three AI harm guides from the AI topic and emergency signpost", () => {
    const topic = renderToStaticMarkup(AiTopicPage());
    const emergency = renderToStaticMarkup(EmergencyPage());
    for (const href of aiGuides) {
      expect(topic).toContain(`href="${href}"`);
      expect(emergency).toContain(`href="${href}"`);
    }
  });

  it("has the priority sale guides", () => {
    for (const slug of ["first-iphone", "first-android", "hi-mum-texts", "parcel-texts", "ai-and-schoolwork"]) {
      expect(getGuide(slug), slug).toBeDefined();
    }
  });

  it("dates, sources and places every guide", () => {
    for (const g of guides) {
      expect(g.updatedAt, g.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.summary.length, g.slug).toBeGreaterThan(40);
      expect(g.sourceLinks.length, g.slug).toBeGreaterThan(0);
      for (const s of g.sourceLinks) expect(s.url, g.slug).toMatch(/^https:\/\//);
      expect(guideArea(g), g.slug).toBeDefined();
    }
  });

  it.each([
    ["ai-and-schoolwork", "/lesson-plan-ai-and-your-coursework-accessible--2", "/senior-leadership-team-briefing-pack"],
    ["discord-family-center", "/blog/safer-for-teens-same-discord-for-adults", "/press-releases/discord-launches-teen"],
    ["mac-screen-time", "/guide/child-safety/kmp239668ukx/web", "/108784"],
  ])("points %s at the replacement guidance", (slug, current, obsolete) => {
    const urls = getGuide(slug)!.sourceLinks.map(({ url }) => url);
    expect(urls.some((url) => url.endsWith(current))).toBe(true);
    expect(urls.some((url) => url.includes(obsolete))).toBe(false);
  });

  it("distinguishes Fortnite time limits from weekly reports", () => {
    const { summary, body } = getGuide("fortnite-settings")!;
    expect(summary).not.toMatch(/play each week/i);
    expect(body).toMatch(/daily limit/i);
    expect(body).not.toMatch(/weekly limit/i);
    expect(body).toMatch(/weekly time reports/i);
  });

  it.each([
    ["pinterest-and-bereal", /under 18s don't show up in search|discovery feed/i],
    ["whatsapp-settings", /no parent dashboard|WhatsApp is for 13 and over/i],
    ["twitch-settings", /no parent(?:al controls| account)/i],
  ] as const)("keeps unsupported blanket claims out of the %s summary and steps", (slug, claim) => {
    const { summary, body } = getGuide(slug)!;
    expect(summary).not.toMatch(claim);
    expect(body).not.toMatch(claim);
  });

  it("links only to public pages that exist, never into the member library", () => {
    for (const g of guides) {
      const internal = [...g.body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
      for (const href of internal) {
        expect(href.startsWith("/library"), `${g.slug} → ${href}`).toBe(false);
        expect(routeExists(href), `${g.slug} → ${href}`).toBe(true);
      }
    }
  });

  it("gives the gate a sample for every guide", () => {
    const samples = (config.dynamicSamples as Record<string, string[]>)["/guides/[slug]"];
    expect(new Set(samples)).toEqual(new Set(guides.map((g) => `/guides/${g.slug}`)));
  });

  it("gives every /apps entry page a free guide", () => {
    for (const entry of getPlatformEntries()) {
      expect(guideForPlatform(entry.slug), entry.slug).toBeDefined();
    }
  });

  it("gives every topic area at least one free guide", () => {
    for (const area of AREAS) {
      expect(guidesForArea(area.slug).length, area.slug).toBeGreaterThan(0);
    }
  });

  it("opens the settings guide, not the scam guide, for WhatsApp", () => {
    expect(guideForPlatform("whatsapp")?.slug).toBe("whatsapp-settings");
  });

  it("reserves the WhatsApp setup steps for ages 13 and over and cites the age rule", () => {
    const guide = getGuide("whatsapp-settings")!;
    expect(guide.ageBands).toEqual(["11-12", "13-14", "15-16", "17-18"]);
    const [younger, older] = guide.body.split("## Ages 13 and over");
    expect(younger).toContain("## Ages 11–12");
    expect(younger).toMatch(/parent-managed account.*if WhatsApp offers/i);
    expect(younger).toContain("wait until they're 13");
    expect(older).toMatch(/UK.*at least 13.*own WhatsApp account/i);
    expect(older.match(/^### \d+\./gm)).toHaveLength(6);
    expect(guide.sourceLinks.map(({ url }) => url)).toContain("https://faq.whatsapp.com/695318248185629");
    expect(guide.updatedAt).toBe("2026-12-13");
  });

  it("shows both UK account options on the public WhatsApp app page", async () => {
    const page = await AppEntryPage({ params: Promise.resolve({ slug: "whatsapp" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toMatch(/UK[^<]*11–12[^<]*parent-managed account[^<]*wait until 13/);
    expect(html).toMatch(/13 and over[^<]*manage their own account/);
    expect(html).toContain('href="/guides/whatsapp-settings"');
    expect(html).not.toMatch(/no parental dashboard/i);
  });
});
