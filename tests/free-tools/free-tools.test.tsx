import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { serve as middleware } from "../../middleware";
import { isFreeSitePath } from "../../lib/release";
import CodeWordPage from "../../app/code-word/page";
import FamilyPactPage from "../../app/family-pact/page";
import FirstHourPage, { metadata } from "../../app/first-hour/page";
import { suggestWord, CALLBACK_RULE } from "../../components/free-tools/CodeWordBuilder";
import { CODE_WORD_FIXES as FIX, codeWordFixesHeld } from "../../lib/free-tools/code-word-fixes";
import { PACT_SECTIONS, defaultsFor } from "../../components/free-tools/pact-content";

/** These read the older pages, word for word. The rebuilt ones have the same rules in tests/safety/help-pages.test.tsx. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
vi.mock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => true }));

const ROOT = join(__dirname, "../..");
const ROUTES = ["/code-word", "/first-hour"];
const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.invalid"))).status;
const internalLinks = (html: string) => [...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);
const render = () => ({
  codeWord: renderToStaticMarkup(<CodeWordPage />),
  pact: renderToStaticMarkup(<FamilyPactPage />),
  firstHour: renderToStaticMarkup(<FirstHourPage />),
});

afterEach(() => vi.unstubAllEnvs());

describe("free signature tools are reachable without an account", () => {
  it("are served on the R0 free site and the ordinary launch list", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const path of ROUTES) expect(status(path), `r0 ${path}`).toBe(200);
    expect(status("/family-pact")).toBe(404);
    vi.stubEnv("KEEPWISE_RELEASE", "");
    for (const path of ROUTES) expect(status(path), path).toBe(200);
    expect(status("/family-pact")).toBe(404);
  });

  it("link only to free pages and carry no price, buy link or quiz", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const [name, html] of Object.entries(render())) {
      for (const href of internalLinks(html)) expect(isFreeSitePath(href), `${name} -> ${href}`).toBe(true);
      expect(html, name).not.toContain("data-buy");
      expect(html, name).not.toMatch(/href="\/(pricing|checkout|quiz)/);
    }
  });
});

describe("nothing typed into the tools is stored or sent", () => {
  const files = [
    "components/free-tools/CodeWordBuilder.tsx",
    "components/free-tools/FamilyPact.tsx",
    "components/free-tools/TryIt.tsx",
    "app/code-word/page.tsx",
    "app/family-pact/page.tsx",
    "app/first-hour/page.tsx",
    "app/first-hour/FirstHourHelp.tsx",
    "app/emergency/EmergencyHelp.tsx",
    "components/safety/HelpText.tsx",
    "components/safety/Dial.tsx",
  ];
  it.each(files)("%s has no storage, network or analytics calls", (file) => {
    const src = readFileSync(join(ROOT, file), "utf8");
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest|track\(|Analytics/);
  });
});

describe("family code word and callback card", () => {
  it("never asks for the code word and never prints it", () => {
    const html = render().codeWord;
    expect(html).not.toMatch(/(name|aria-label|placeholder)="[^"]*code word/i);
    expect(html).toMatch(/code word is not on either card/i);
  });
  it("teaches that the word never replaces the callback", () => {
    expect(CALLBACK_RULE).toMatch(/call back on a number we already have/i);
    expect(CALLBACK_RULE).toMatch(/even if they know our code word/i);
    const html = render().codeWord;
    if (codeWordFixesHeld()) expect(html).toMatch(/Hang up,<\/strong> even if they know our word/);
    else {
      // The corrected cards (lib/free-tools/code-word-fixes.ts): on the wallet card and the fridge card alike, "Hang up."
      // comes first and the callback, "even if they know our word", follows it.
      const cards = ["Wallet card preview", "Fridge card preview"].map(label => html.split(`aria-label="${label}"`)[1]);
      for (const card of cards) {
        expect(card).toContain(FIX.WALLET_ASKED);
        expect(FIX.WALLET_ASKED).toMatch(/Hang up\.$/);
        expect(FIX.ORIGINAL).toMatch(/^Call their original number, even if they know our word\./);
        expect(card.indexOf(FIX.WALLET_ASKED)).toBeLessThan(card.indexOf(FIX.ORIGINAL.replace("'", "&#x27;")));
        expect(card.indexOf(FIX.ORIGINAL.replace("'", "&#x27;"))).toBeGreaterThan(-1);
      }
    }
  });
  it("suggests two everyday words, picked on the device", () => {
    for (let i = 0; i < 20; i++) expect(suggestWord()).toMatch(/^[a-z]+ [a-z]+$/);
  });
});

describe("Family AI & Trust Pact", () => {
  it("covers homework, chatbots, photos, fakes and who to ask, and opens with no blame", () => {
    expect(PACT_SECTIONS.map((s) => s.id)).toEqual(["homework", "chatbots", "photos", "fakes", "who"]);
    expect(render().pact).toContain("We help first. No blame.");
  });
  it("gives every age band at least one line in every section", () => {
    for (const band of ["8-12", "13-15", "16-18"] as const) {
      const chosen = defaultsFor(band);
      for (const s of PACT_SECTIONS) expect(s.lines.some((l) => chosen.has(l.id)), `${band} ${s.id}`).toBe(true);
    }
  });
});

describe("the first hour after a scam", () => {
  const html = render().firstHour;
  const text = html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

  it("offers lost phone help before the scam instructions", () => {
    const intro = html.split('aria-label="Steps on this page"')[0];
    expect(intro).toMatch(/href="\/guides\/hacked-account-or-lost-phone"[^>]*>Lost phone/i);
  });

  it("starts the lost phone panel with locking the device, without suggesting an immediate erase", () => {
    const help = text.split("A phone is lost or stolen")[1].split("A private or intimate image or video")[0];
    expect(help).toMatch(/lock.*Find My.*iPhone.*Find Hub.*Android.*block the SIM/);
    expect(help).not.toMatch(/erase/i);
  });

  it("is ungated and non-monetised, like the emergency signpost", () => {
    const src = ["page.tsx", "FirstHourHelp.tsx"].map((file) => readFileSync(join(ROOT, "app/first-hour", file), "utf8")).join("\n");
    expect(src).not.toMatch(/<SiteHeader\b/);
    expect(src).not.toMatch(/salesShown|BuyBox|button-primary/);
  });
  it("gives the official routes for every UK nation", () => {
    expect(text).toMatch(/\b159\b/);
    expect(text).toMatch(/Report Fraud/);
    expect(text).toMatch(/0300 123 2040/);
    expect(text).toMatch(/Police Scotland on 101/);
    expect(text).toMatch(/England, Wales and Northern Ireland/);
    expect(text).toMatch(/\b7726\b/);
    expect(text).toMatch(/\b999\b/);
    expect(text).toMatch(/116 123/);
  });
  it("disconnects a watched device first, then the bank, and never relies on a used code", () => {
    const at = (s: string) => { const i = text.indexOf(s); expect(i, s).toBeGreaterThan(-1); return i; };
    expect(at("Disconnect that device")).toBeLessThan(at("Hang up, stop replying"));
    expect(at("If the landline they rang")).toBeLessThan(at("159 connects you"));
    expect(at("Call even if nothing has left your account")).toBeLessThan(at("Gave away a sign-in code"));
    expect(text).toMatch(/159 will never call you/);
    expect(text).not.toMatch(/can't fake|freeze the card in your banking app/);
  });
  it("uses only the sourced APP figure", () => {
    expect(text).toMatch(/£576\.4 million/);
    expect(text).toMatch(/UK Finance Annual Fraud Report 2026/);
    expect(text).not.toMatch(/£1\.28 ?bn|£1\.28 billion/);
  });
  it("never promises a refund, an outcome or a deadline", () => {
    expect(text).toMatch(/can't tell you whether you'll get money back/);
    expect(text).not.toMatch(/you will (?:get|be) (?:refunded|reimbursed|paid back)|guarantee|within \d+ (?:hours|days|months)/i);
  });
  it("states the reimbursement safeguards and Section 75 limits precisely", () => {
    expect(text).toMatch(/gross negligence, which is a high bar/);
    expect(text).toMatch(/Neither applies if something about your circumstances made it harder/);
    expect(text).toMatch(/cash price was more than £100 and no more than £30,000/);
  });
  it("keeps the under-18 image exception next to the evidence advice", () => {
    expect(text).toMatch(/Never screenshot, save or forward a nude or sexual image or video of anyone under 18/);
    expect(text.indexOf("Never screenshot")).toBeLessThan(text.indexOf("screenshot the messages, the profile"));
  });
  it("doesn't prompt copying in the preview, step list or heading before the warning", () => {
    const before = text.split("Never screenshot")[0];
    expect(`${metadata.description} ${before}`).not.toMatch(/keep (the )?evidence|screenshot|save (the )?messages/i);
    expect(text).toMatch(/Only if no image or video is visible, and never an image or video of anyone under 18: screenshot the messages/);
  });
  it("also warns people who jump straight to reporting", () => {
    const report = html.split('id="report"')[1].split("</section>")[0];
    expect(report).toMatch(/Never screenshot, save or forward a nude or sexual image or video of anyone under 18.*Forward a scam text.*Forward a scam email/s);
  });
});
