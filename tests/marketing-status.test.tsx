import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import HowItWorksPage from "../app/how-it-works/page";
import * as product from "../components/marketing/product";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const detailPages = () => [WhatYouGetPage(), HowItWorksPage()].map((p) => renderToStaticMarkup(p));

describe("feature status labels", () => {
  it.each(["", "1"])("omits future features from home even without labels (preview %s)", (preview) => {
    vi.stubEnv("KEEPWISE_PREVIEW", preview);
    const html = renderToStaticMarkup(HomePage());
    expect(html).not.toMatch(/planned|February/i);
    expect(html).not.toContain("Check a message");
    expect(html).not.toContain("AI, Fakes and What to Trust");
    expect(html).not.toContain("kw-home-pillars");
    expect(html).not.toContain("kw-mk-moments");
  });

  it("never fills spare places in the home offer with future features", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    vi.spyOn(product, "FEATURES", "get").mockReturnValue([
      { name: "Current tool", what: "Current", pillar: "spot", access: "free", status: "now" },
      { name: "Future tool", what: "Later", pillar: "spot", access: "free", status: "planned" },
      { name: "Future course", what: "Later", pillar: "grow", access: "member", status: "planned" },
    ]);
    const html = renderToStaticMarkup(HomePage());
    expect(html).toContain("Current tool");
    expect(html).not.toContain("Future tool");
    expect(html).not.toContain("Future course");
  });

  it("omits unbuilt features on R0 while keeping the free tools and their links", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    for (const html of detailPages()) {
      expect(html).not.toMatch(/Scam radar|Check a message|Family AI and Trust Pact|AI, Fakes and What to Trust|(Six|Seven) moments/);
      expect(html).toContain('href="/first-hour"');
      expect(html).toContain('href="/code-word"');
      expect(html).toContain("Available now");
    }
  });

  it("labels unbuilt features on both public detail pages", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    for (const html of detailPages()) {
      expect(html).toContain(">Planned<");
      // The launch plan puts the course in spring at the earliest, so its label names no month.
      expect(html).toMatch(/AI, Fakes and What to Trust[\s\S]*?>Planned</);
      expect(html).not.toMatch(/planned for (January|February|March)/i);
    }
  });

  it("shows no status labels on the preview build", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    for (const html of [renderToStaticMarkup(HomePage()), ...detailPages()]) {
      expect(html).not.toContain(">Planned<");
      expect(html).not.toContain("Course planned for February");
      expect(html).not.toContain("Available now");
      expect(html).not.toContain("Items marked Planned");
    }
  });
});
