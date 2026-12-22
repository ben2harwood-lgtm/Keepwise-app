import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import HowItWorksPage from "../app/how-it-works/page";
import SamplePage from "../app/sample/page";
import ChecklistPage from "../app/checklist/page";
import CodeWordPage from "../app/code-word/page";
import FirstHourPage from "../app/first-hour/page";
import { SiteHeader } from "../components/SiteHeader";
import { CodeWordBuilder } from "../components/free-tools/CodeWordBuilder";
import { brand } from "../lib/brand";
import { offer } from "../lib/offer";
import { FEATURES, MOMENTS } from "../components/marketing/product";
import { LAUNCH_PATHS, shouldServe } from "../lib/launch";
import { pricingShown } from "../lib/release";
import { isSourceNote, parentLine } from "../lib/first-phone/parent-lines";

/** Red-team review, 18 Dec 2026 (keepwise-redteam REPORT-2026-12-18: K2, F1, F3, C1, Polish). */

afterEach(() => { vi.unstubAllEnvs(); });

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");
const marketing = () => [HomePage(), WhatYouGetPage(), HowItWorksPage()].map((p) => renderToStaticMarkup(p));

describe("/sample shows steps, not research notes", () => {
  it.each(["", "1"])("drops the source-conflict notes (preview %s)", (preview) => {
    vi.stubEnv("KEEPWISE_PREVIEW", preview);
    const page = text(renderToStaticMarkup(SamplePage()));
    for (const phrase of [/pages give three different answers/i, /pages? do(?:es)? not say/i, /\bdisagree\b/i,
      /Its getting-started page/, /FAQ says nearly all/, /Google's dedicated page and its FAQ/, /pages checked give no/]) {
      expect(page).not.toMatch(phrase);
    }
    expect(page).toContain("Set up Family Link supervision");
    expect(page).toContain("Some settings can be managed in a web browser at familylink.google.com.");
    expect(page).toMatch(/check the setting on the phone itself/);
  });

  it("points to the free Android and iPhone guides", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    const html = renderToStaticMarkup(SamplePage());
    expect(html).toContain('href="/guides/first-android"');
    expect(html).toContain('href="/guides/first-iphone"');
  });

  it("keeps the actionable part of a mixed line and drops a note's follow-on sentence", () => {
    expect(parentLine("Google's pages do not say \"use the real date\" in so many words. They treat the birthday as the basis for which rules apply.")).toBeNull();
    expect(parentLine("The Google pages checked give no check for this step. To correct the date, Google gives Family Link > Birthday.")).toBe("To correct the date, Google gives Family Link > Birthday.");
    expect(isSourceNote("Google says the child is warned just before a screen-time lock.")).toBe(false);
  });
});

describe("home 'How we work'", () => {
  it("shows the whole 'What it isn't' sentence", () => {
    const page = text(renderToStaticMarkup(HomePage()));
    expect(page).toContain(`What it isn't ${offer.isnt}`);
    expect(offer.isnt).toMatch(/\.$/);
  });
});

describe("/code-word", () => {
  it("asks step 2's backup question as a whole sentence", () => {
    const html = text(renderToStaticMarkup(<CodeWordBuilder />));
    expect(html).not.toContain("we call (optional)");
    expect(html).toContain("Who do you call if you can't reach them? (optional)");
  });

  it("doesn't reuse the suggested word pair in the worked example", () => {
    const builder = text(renderToStaticMarkup(<CodeWordBuilder />));
    const example = builder.match(/like “([a-z]+ [a-z]+)”/)?.[1];
    expect(example).toBeTruthy();
    expect(builder).toContain("Don't use the examples on this page as your own word.");
    const page = text(renderToStaticMarkup(CodeWordPage()));
    const scenario = page.match(/Our word is ([a-z]+ [a-z]+)/)?.[1];
    expect(scenario).toBeTruthy();
    expect(scenario).not.toBe(example);
  });
});

describe("one header name", () => {
  it("home uses the brand descriptor like every page without its own section label", () => {
    const home = renderToStaticMarkup(HomePage());
    const standard = renderToStaticMarkup(<SiteHeader />);
    const mark = (html: string) => html.match(/<a class="brand-mark"[^]*?<\/a>/)?.[0];
    expect(mark(home)).toBe(mark(standard));
    expect(mark(home)).toContain(brand.descriptor);
    expect(text(home)).not.toMatch(/for families/i);
  });

  it("says four questions wherever the first-phone questions are counted", () => {
    const lines = [offer.whatItIs, ...offer.steps.map((s) => s.body), ...FEATURES.map((f) => f.what)];
    for (const line of lines) expect(line).not.toMatch(/a few questions/i);
    expect(offer.whatItIs).toContain("Answer four questions");
  });
});

describe("household features on public pages", () => {
  it.each(["r1", ""])("never link to the members-only household or programmes pages (release %s)", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    for (const html of marketing()) {
      expect(html).not.toMatch(/href="\/library\/(household|programmes)/);
    }
    if (release !== "r1") return; // household is served (and listed) only once a release is set
    const wyg = text(renderToStaticMarkup(WhatYouGetPage()));
    for (const name of ["Household map", "Next action", "Quarterly family check-in", "Who does what", "Relative view"]) {
      expect(wyg).toContain(name);
    }
  });
});

describe("Check a message is not advertised", () => {
  it.each(["", "1"])("is gone from the feature lists and pages (preview %s)", (preview) => {
    vi.stubEnv("KEEPWISE_PREVIEW", preview);
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(FEATURES.map((f) => f.name)).not.toContain("Check a message");
    expect(MOMENTS.map((m) => m.title)).not.toContain("Check a message");
    for (const html of marketing()) expect(html).not.toContain("Check a message");
  });
});

describe("/first-hour 159", () => {
  it("no longer says scammers can't fake 159, and uses the approved 21 Dec wording", () => {
    const page = text(renderToStaticMarkup(FirstHourPage()));
    expect(page).not.toMatch(/can't fake/i);
    expect(page).toContain("Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
    expect(page).toContain("159 will never call you. Don't use a number a caller gives you.");
  });
});

describe("pricing held until checkout opens", () => {
  it("keeps /pricing off the launch list", () => {
    expect(LAUNCH_PATHS as readonly string[]).not.toContain("/pricing");
    expect(shouldServe("/pricing", undefined)).toBe(false);
    expect(shouldServe("/pricing", "1")).toBe(true);
  });

  it.each(["r1", ""])("shows no price or pricing link on public pages (release %s)", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("LAUNCH_ALL", "");
    expect(pricingShown()).toBe(false);
    for (const html of [...marketing(), renderToStaticMarkup(SamplePage()), renderToStaticMarkup(ChecklistPage()),
      renderToStaticMarkup(<SiteHeader />)]) {
      expect(html).not.toContain('href="/pricing"');
      expect(html).not.toContain(offer.price);
      expect(html).not.toContain(offer.buyButton);
    }
  });

  it("comes back with /pricing on the list (LAUNCH_ALL stands in for that here)", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(pricingShown()).toBe(true);
    expect(renderToStaticMarkup(<SiteHeader />)).toContain('href="/pricing"');
  });

  it("stays off on the free-only R0 site", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(pricingShown()).toBe(false);
  });
});

describe("small accessibility fixes", () => {
  it("puts a skip link first in every page's body", async () => {
    const { default: RootLayout } = await import("../app/layout");
    const html = renderToStaticMarkup(RootLayout({ children: <main>Page</main> }));
    const body = html.split("<body>")[1] ?? "";
    expect(body.startsWith('<a class="')).toBe(true);
    expect(body).toMatch(/^<a [^>]*href="#main-content"[^>]*>Skip to main content<\/a>/);
  });

  it("gives the page's first <main> the skip link's target id, focusable, without overwriting an existing id", async () => {
    const { markMainTarget } = await import("../components/SkipLink");
    const fake = (id = "") => {
      const attrs = new Map<string, string>();
      return { id, hasAttribute: (k: string) => attrs.has(k), setAttribute: (k: string, v: string) => attrs.set(k, v), attrs };
    };
    const main = fake();
    const doc = { getElementById: () => null, querySelector: (s: string) => (s === "main" ? main : null) } as unknown as Document;
    expect(markMainTarget(doc)).toBe(main);
    expect(main.id).toBe("main-content");
    expect(main.attrs.get("tabindex")).toBe("-1");
    const none = { getElementById: () => null, querySelector: () => null } as unknown as Document;
    expect(markMainTarget(none)).toBeNull();
    const start = fake("no-plan");
    const startDoc = { getElementById: () => null, querySelector: () => start } as unknown as Document;
    expect(markMainTarget(startDoc)?.id).toBe("no-plan");
    expect(start.attrs.get("tabindex")).toBe("-1");
  });

  it("names each of the makers' other pages in the /plan sources by what it is", async () => {
    const { FirstPhonePlanView } = await import("../components/FirstPhonePlan");
    const { assemblePlan } = await import("../lib/first-phone/assemble");
    const { publicFacts } = await import("../lib/first-phone/plan");
    const plan = assemblePlan(publicFacts, { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: ["roblox", "whatsapp"] }, "2026-12-18");
    const html = renderToStaticMarkup(<FirstPhonePlanView plan={plan} isMember={false} />);
    const more = html.split("fp-more")[1] ?? "";
    const links = [...more.matchAll(/<a [^>]*>/g)].map((m) => m[0]);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toMatch(/aria-label="[^"]+, page \d+ \([^)]+\)"/);
  });
});
