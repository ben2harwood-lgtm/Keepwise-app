import { helpPagesHeld } from "../lib/safety/help-pages-held";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import HowItWorksPage from "../app/how-it-works/page";
import SamplePage from "../app/sample/page";
import CodeWordPage from "../app/code-word/page";
import FirstHourPage from "../app/first-hour/page";
import { CodeWordBuilder } from "../components/free-tools/CodeWordBuilder";
import { offer } from "../lib/offer";
import { FEATURES, MOMENTS } from "../components/marketing/product";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";

/** Red-team review, 18 Dec 2026 (keepwise-redteam REPORT-2026-12-18: K2, F1, F3, C1, Polish). */

afterEach(() => { vi.unstubAllEnvs(); });

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");
const marketing = () => [HomePage(), WhatYouGetPage(), HowItWorksPage()].map((p) => renderToStaticMarkup(p));

describe("/sample", () => {
  it("points to the free Android and iPhone guides and keeps every limit in the plan", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    const html = renderToStaticMarkup(SamplePage());
    expect(html).toContain('href="/guides/first-android"');
    expect(html).toContain('href="/guides/first-iphone"');
    // Ben approved this whole sentence (CLM-413-007), so it is shown whole or not at all.
    expect(text(html).replace(/ ([.])/g, "$1")).toContain("For the full set-up, read our guide to a first Android phone or our first iPhone guide if your child has an iPhone.");
    const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] }, "2026-11-14");
    const limits = [...plan.pairing.cannot, ...plan.pairing.notSaid.map((n) => n.text), ...plan.steps.flatMap((step) => [...step.limit])];
    for (const line of limits) expect(html, line).toContain(renderToStaticMarkup(<>{line}</>));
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

it("adds no share tags to the home page, which stays as it is", async () => {
  const { metadata } = await import("../app/page");
  expect(metadata).toMatchObject({ openGraph: null, twitter: null });
});

describe("footer", () => {
  it("links to how we check our advice, except on the home page, whose wording is on hold", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(renderToStaticMarkup(HowItWorksPage())).toContain(">How we check our advice</a>");
    expect(renderToStaticMarkup(HomePage())).not.toContain("How we check our advice");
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
    if (!helpPagesHeld()) {
      // The rebuilt page: the same advice in the words that replace Ben's of 21 December (lib/safety/help-pages.ts).
      expect(page).toContain("From a trusted phone call the number on your card or statement. Ignore numbers callers give you. Or dial 159 yourself.");
      expect(page).toContain("159 never calls you.");
      return;
    }
    expect(page).toContain("Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
    expect(page).toContain("159 will never call you. Don't use a number a caller gives you.");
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

  it("keeps the skip link's target when a page's <main> arrives late, is swapped or is missing", async () => {
    const { watchMainTarget } = await import("../components/SkipLink");
    const newMain = () => {
      const attrs = new Map<string, string>();
      return { id: "", hasAttribute: (k: string) => attrs.has(k), setAttribute: (k: string, v: string) => attrs.set(k, v), attrs };
    };
    let main: ReturnType<typeof newMain> | null = null;
    let changed = () => {};
    let watching = false;
    vi.stubGlobal("document", { body: {}, getElementById: (id: string) => (main?.id === id ? main : null), querySelector: () => main });
    vi.stubGlobal("MutationObserver", class {
      constructor(callback: () => void) { changed = callback; }
      observe() { watching = true; }
      disconnect() { watching = false; }
    });
    try {
      const seen: (string | null)[] = [];
      const stop = watchMainTarget((id) => seen.push(id));
      expect(seen).toEqual([null]);
      for (let i = 0; i < 2; i++) { // The first <main> arrives, then React swaps it for a new one.
        main = newMain();
        changed();
        expect(watching).toBe(true);
        expect(main.id).toBe("main-content");
        expect(main.attrs.get("tabindex")).toBe("-1");
      }
      main = null;
      changed();
      expect(seen).toEqual([null, "main-content", "main-content", null]);
      stop();
      expect(watching).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

  it("names each of the makers' other pages in the /plan sources by what it is", async () => {
    const { FirstPhonePlanView } = await import("../components/FirstPhonePlan");
    const { assemblePlan } = await import("../lib/first-phone/assemble");
    const { publicFacts } = await import("../lib/first-phone/plan");
    const plan = assemblePlan(publicFacts, { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: ["roblox", "whatsapp"] }, "2026-12-18");
    const html = renderToStaticMarkup(<FirstPhonePlanView plan={plan} isMember={false} sales={false} />);
    const more = html.split("fp-more")[1] ?? "";
    const links = [...more.matchAll(/<a [^>]*>/g)].map((m) => m[0]);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toMatch(/aria-label="[^"]+ \(\d+\), [^"]+"/);
  });
});
