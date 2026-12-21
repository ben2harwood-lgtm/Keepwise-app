// KW-ADVLIB browser walk (18 Dec): the track and session links on the dark pages are at least 44px tall.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("notFound"); }, redirect: vi.fn() }));
vi.mock("../lib/guard", () => ({ requireLibraryAccess: vi.fn(async () => undefined) }));
vi.mock("../lib/member/ui", () => ({ MemberFrame: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));

import AdvancedLibraryPage from "../app/library/advanced/page";
import AdvancedTrackPage from "../app/library/advanced/[track]/page";
import AdvancedSessionPage from "../app/library/advanced/[track]/[session]/page";
import { advancedTracks } from "../lib/academy/advanced";

const tall = (html: string, href: RegExp) => {
  const links = html.match(new RegExp(`<a[^>]*href="${href.source}"[^>]*>`, "g")) ?? [];
  expect(links.length).toBeGreaterThan(0);
  for (const a of links) expect(a).toMatch(/min-height:44px/);
  return links.length;
};

describe("advanced library: tap targets", () => {
  beforeEach(() => { vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1"); });
  afterEach(() => vi.unstubAllEnvs());

  it("makes each track link on the home page at least 44px tall", async () => {
    const html = renderToStaticMarkup(await AdvancedLibraryPage());
    expect(tall(html, /\/library\/advanced\/[a-z-]+/)).toBe(advancedTracks().length);
  });

  it("makes each session link and the way back at least 44px tall", async () => {
    for (const track of advancedTracks()) {
      const html = renderToStaticMarkup(await AdvancedTrackPage({ params: Promise.resolve({ track: track.id }) }));
      expect(tall(html, new RegExp(`/library/advanced/${track.id}/[a-z-]+`))).toBe(track.sessions.length);
      tall(html, /\/library\/advanced/);
    }
  });
});

describe("advanced library: session page", () => {
  beforeEach(() => { vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1"); });
  afterEach(() => vi.unstubAllEnvs());

  it("shows the aim and the facilitator line before the practice, and the rule only after the first choice", async () => {
    for (const track of advancedTracks()) for (const s of track.sessions) {
      const html = renderToStaticMarkup(await AdvancedSessionPage({ params: Promise.resolve({ track: track.id, session: s.id }) }));
      const practice = html.indexOf('id="practice"');
      expect(html.indexOf(s.aim), s.id).toBeGreaterThan(-1);
      expect(html.indexOf(s.aim), s.id).toBeLessThan(practice);
      expect(html.indexOf(s.facilitator), s.id).toBeGreaterThan(-1);
      expect(html.indexOf(s.facilitator), s.id).toBeLessThan(practice);
      expect(html.slice(0, practice), s.id).not.toContain(s.summary);
      const paper = html.slice(html.indexOf('id="on-paper"'));
      expect(paper.indexOf(s.scene.lead), s.id).toBeGreaterThan(-1);
      expect(paper.indexOf(s.summary), s.id).toBeGreaterThan(paper.indexOf(s.scene.lead));
      expect(html.includes("Thank you for telling me. I’m listening. You did the right thing."), s.id).toBe(track.id !== "ai-at-work");
    }
  });
});
