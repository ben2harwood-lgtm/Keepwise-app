import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { serve } from "../../middleware";
import { RENAMED_GUIDES } from "../../lib/guide-renames";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getGuide, guideMetaDescription, guideTabTitle } from "../../lib/guides";
import { SHARE_METADATA } from "../../lib/search";
import { generateMetadata } from "../../app/guides/[slug]/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { answerOffline } from "../../lib/ask/answer";
import { ASK_SEARCH_TERMS } from "../../lib/ask/library";

// The live address, as tests/search-go-live.test.tsx sets it, so the search tags can switch on.
vi.mock("../../lib/brand", async (importOriginal) => {
  const { brand } = await importOriginal<typeof import("../../lib/brand")>();
  return { brand: { ...brand, url: "https://keepwise.uk" } };
});

// Astra roll-11 Q04 J01-1: the address and tab title of these two guides could give away a watched child.
describe("renamed guides", () => {
  it.each(Object.entries(RENAMED_GUIDES))("%s sends the visitor to %s without being cached", (from, to) => {
    for (const suffix of ["", "/", "?from=email"]) {
      const response = serve(new NextRequest(`https://keepwise.uk${from}${suffix}`));
      expect(response.status).toBe(307);
      const query = suffix.startsWith("?") ? suffix : "";
      expect(response.headers.get("location")).toBe(`https://keepwise.uk${to}${query}`);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("serves the new addresses with the neutral tab titles and the same page headings", () => {
    const photo = getGuide("ai-photo-apps")!;
    const picture = getGuide("picture-help")!;
    expect(guideTabTitle(photo)).toBe("AI photo apps");
    expect(guideTabTitle(picture)).toBe("Picture help");
    expect(photo.title).toBe("\"Nudify\" and AI image apps: what to say to your child");
    expect(picture.title).toBe("When someone makes a fake picture or video of your child");
    for (const from of Object.keys(RENAMED_GUIDES)) {
      expect(getGuide(from.replace("/guides/", ""))).toBeUndefined();
      expect(fs.existsSync(path.join(process.cwd(), "content", `${from}.mdx`))).toBe(false);
    }
  });

  it("leaves other guides' tab titles as their headings", () => {
    const guide = getGuide("cyberbullying")!;
    expect(guideTabTitle(guide)).toBe(guide.title);
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  // A shared link's preview and the page head mustn't name the subject either (coordinator, 27 Dec, after Q04 J01-1).
  const subject = /nudif|undress|deepfake|fake|nude|sexual|image|blackmail|abuse/i;
  it.each(["ai-photo-apps", "picture-help"])("%s has a neutral title, description, share card and structured data", async (slug) => {
    const guide = getGuide(slug)!;
    expect(guideMetaDescription(guide)).toBe("Steps for parents on pictures and apps, with official help links.");
    expect(guide.summary).not.toBe(guideMetaDescription(guide));
    // With search switched on the page carries its share card, canonical link and structured data.
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_SEARCH_LIVE", "1");
    const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(meta.openGraph).toBeTruthy();
    // The site-wide share card from the layout is merged under the page's own tags.
    expect(JSON.stringify({ ...SHARE_METADATA, ...meta })).not.toMatch(subject);
    expect(meta.title).toBe(guideTabTitle(guide));
    expect(meta.description).toBe(guideMetaDescription(guide));
    const html = renderToStaticMarkup(React.createElement(GuidePage, { guide, showFreshness: false }));
    const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    expect(ld.length).toBeGreaterThan(0);
    for (const block of ld) expect(block).not.toMatch(subject);
  });

  it("keeps the summary as the description for other guides", () => {
    const guide = getGuide("cyberbullying")!;
    expect(guideMetaDescription(guide)).toBe(guide.summary);
  });

  // Ask still finds the renamed guides from the subject words, through server-side search terms only (lib/ask/library.ts).
  it.each([["What are nudify apps?", "ai-photo-apps"], ["What are undress apps?", "ai-photo-apps"]])("Ask: %s cites %s", async (q, slug) => {
    const result = await answerOffline(q);
    expect(result.status).toBe("answer");
    if (result.status === "answer") {
      expect(result.sentences.some(s => s.cite.startsWith(`guide:${slug}#`))).toBe(true);
      expect(JSON.stringify(result)).not.toContain("searchTerms");
    }
  });

  it("keeps the Ask search terms out of the guide files, so no page or head tag can show them", () => {
    for (const [slug, words] of Object.entries(ASK_SEARCH_TERMS)) {
      const file = fs.readFileSync(path.join(process.cwd(), "content", "guides", `${slug}.mdx`), "utf8");
      const head = file.slice(0, file.indexOf("\n---", 4));
      for (const word of words) expect(head.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });
});
