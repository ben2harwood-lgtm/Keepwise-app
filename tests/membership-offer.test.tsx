import { helpPagesHeld } from "../lib/safety/help-pages-held";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubSender } from "./helpers/sender-env";
import { familyNote } from "../lib/billing/checkout-copy";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import TermsPage from "../app/terms/page";
import PrivacyPage from "../app/privacy/page";
import PricingPage, { generateMetadata as pricingMetadata } from "../app/pricing/page";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import EmergencyPage from "../app/emergency/page";
import CheckoutPage, { generateMetadata as checkoutMetadata } from "../app/checkout/[tier]/page";
import { offer } from "../lib/offer";
import { priceLine, REMINDER_WORDS } from "../lib/notices/schedule";
import { claimSignedOff } from "../lib/trust/claims";
import { SUBSCRIPTION_BILLING_READY } from "../lib/account-release.mjs";
// The monthly reminder promise as approved: CLM-400-215 and 216 together change it (lib/notices/schedule.ts).
const MONTHLY_REMINDER = REMINDER_WORDS.every(claimSignedOff)
  ? "We email you a reminder before the last renewal in each six months of your membership" : "at least once every six months";
import { claims } from "../content/claims/register.json";
import { brand } from "../lib/brand";
import { gbp, pricing } from "../lib/pricing";
import { checkoutConfig, startNowWording } from "../lib/checkout";
import { LAUNCH_PATHS, isLaunchPath, shouldServe } from "../lib/launch";

// Seller details (KW-D2P canSell) are a separate gate, covered in tests/launch-legal.test.tsx; these checkout tests
// exercise the payment configuration with seller details present.
// Pages read an empty database here: no earlier checkout is open.
vi.mock("../lib/db", async () => { const { emptyDb } = await import("./helpers/empty-db"); return { getDb: () => emptyDb() }; });
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/legal", async importOriginal => ({ ...(await importOriginal<typeof import("../lib/legal")>()), canSell: () => true }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult" } })) }));
import { getAdultSession } from "../lib/auth/session";
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
const ROOT = join(__dirname, "..");
const pricingHtml = renderToStaticMarkup(await PricingPage());
const homeHtml = renderToStaticMarkup(HomePage());
const checkoutHtml = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
const emergencyHtml = renderToStaticMarkup(EmergencyPage());
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

describe("B8 free and paid first-phone comparison", () => {
  const freePlan = "Answer four questions without signing in to build your first-phone plan on this device.";
  const steps = "See the steps in order and what each one is for.";
  const guided = "Follow the guided 72-hour set-up and use the 3-day check-in to agree what to adjust.";
  const rights = "Our refund promise is in addition to your statutory rights.";
  const access = "The library opens when we record delivery of your confirmation email, or when you confirm that you have saved your copy.";
  const yearly = "Yearly total due today";
  const monthly = "Monthly total due today";
  const yearLength = "The first year lasts 365 days.";
  const monthLength = "The first month lasts one calendar month.";
  const drafts = [freePlan, steps, guided, rights, access, yearly, monthly, yearLength, monthLength];

  it("keeps the draft out of the default release and requires an explicit switch", async () => {
    for (const flag of [undefined, "0", "true"]) {
      vi.stubEnv("PRICING_COMPARISON", flag);
      const copy = text(renderToStaticMarkup(await PricingPage()));
      expect(copy).toContain("A first-phone plan made from your answers, on screen at once.");
      for (const line of drafts) expect(copy).not.toContain(line);
    }
  });

  it("separates the free plan from the guided set-up and registers every draft line", async () => {
    vi.stubEnv("PRICING_COMPARISON", "1");
    const html = renderToStaticMarkup(await PricingPage());
    const [free, family] = html.split("<article").slice(1).map(card => text(card.split("</article>")[0]));
    expect(free).toContain(freePlan);
    expect(free).toContain(steps);
    expect(free).not.toMatch(/72-hour|3-day check-in|printable pack|£/);
    expect(family).toContain(guided);
    expect(family).toContain("A printable pack: your dated checklist, a family agreement");
    expect(family).not.toContain("on screen at once");
    expect(offer.youGet).toContain(guided);
    expect(html).not.toMatch(/Family Plus|plus-year/);
    for (const wording of drafts) {
      expect(claims).toContainEqual(expect.objectContaining({
        wording, status: expect.stringMatching(/^(pending-ben|approved)$/), surfaces: expect.arrayContaining(["/pricing"]),
      }));
    }
  });

  it("keeps the shared member benefit off the free-only site", () => {
    vi.stubEnv("PRICING_COMPARISON", "1");
    for (const page of [HomePage, WhatYouGetPage]) {
      vi.stubEnv("KEEPWISE_RELEASE", "r1");
      expect(text(renderToStaticMarkup(page()))).toContain(guided);
      vi.stubEnv("KEEPWISE_RELEASE", "r0");
      expect(text(renderToStaticMarkup(page()))).not.toContain(guided);
    }
  });

  it.each([["2026-12-29T15:00:00Z", false], ["2027-03-15T12:00:00Z", true], ["2027-10-14T23:10:00Z", true], ["2027-10-15T12:00:00Z", false],
    // 00:30 on 31 May in the UK is still 30 May for Stripe, so it renews on 1 July, and later that day on 30 June.
    ["2027-05-30T23:30:00Z", true], ["2027-05-31T11:00:00Z", false],
    // 30 October or 1 November (roll-122 J01-5).
    ["2028-09-30T23:30:00Z", true]])(
    "says that paying at another time today can move the renewal only when it can (%s)", async (now, moves) => {
      const signedOff = vi.spyOn(await import("../lib/trust/claims"), "claimSignedOff").mockReturnValue(true);
      vi.useFakeTimers({ now: new Date(now), toFake: ["Date"] });
      try { expect(renderToStaticMarkup(await PricingPage()).includes("If you pay at another time today, this date can be different.")).toBe(moves); }
      finally { vi.useRealTimers(); signedOff.mockRestore(); }
    });

  it("shows totals and UK renewals with the household terms before choosing either interval", async () => {
    vi.stubEnv("PRICING_COMPARISON", "1");
    vi.stubEnv("PLUS_ON_SALE", "1");
    vi.useFakeTimers({ now: new Date("2027-01-31T15:00:00Z"), toFake: ["Date"] });
    try {
      const html = renderToStaticMarkup(await PricingPage());
      const [family, plus] = html.split("<article").slice(2).map(card => text(card.split("data-buy-box")[0]));
      expect(family).toContain("Monthly total due today £11");
      expect(family).toContain(monthLength);
      expect(family).toContain("renews automatically on 28 February 2027 at £11 a month unless you cancel");
      expect(plus).not.toMatch(/Monthly total|£11|a month/);
      for (const [card, price] of [[family, "£99"], [plus, "£199"]]) {
        expect(card).toContain("Online only, for one household. The buyer must be a parent or carer aged 18 or over.");
        expect(card).toContain(access);
        expect(card).toContain(`Yearly total due today ${price}`);
        expect(card).toContain(yearLength);
        expect(card).toContain(`renews automatically on 31 January 2028 at ${price} a year unless you cancel`);
        expect(card).toContain("Cancel any time in one step from your account.");
        expect(card).toContain("Get a full refund within 14 days of every payment, including renewals.");
        expect(card).toContain(rights);
      }
    } finally { vi.useRealTimers(); }
  });
});

describe("KW-A1 membership offer", () => {
  it("the price is one setting: 9900 pence, the same on renewal, shown as the setting says", () => {
    expect(pricing.system).toBe(99);
    expect(pricing.stayCurrentYear).toBe(99);
    expect(checkoutConfig("system").amountPence).toBe(9900);
    expect(checkoutConfig("stay-current").amountPence).toBe(9900);
    expect(offer.price).toBe(gbp(pricing.system));
  });

  it("offers Free and both Family payment intervals by default, without a Plus teaser", async () => {
    expect(pricingHtml.match(/data-offer/g)).toHaveLength(1);
    expect(pricingHtml.match(/data-buy(?![-\w])/g)).toHaveLength(2);
    expect(pricingHtml.match(/href="\/checkout\//g)).toHaveLength(2);
    expect(pricingHtml).toContain('href="/checkout/system"');
    expect(pricingHtml).toContain('href="/checkout/system?plan=family-month"');
    expect(pricingHtml).toContain('href="/start"');
    expect(pricingHtml).toContain("<h2>Free</h2>");
    expect(pricingHtml).not.toMatch(/stay-current|coming soon/i);
    const t = text(pricingHtml);
    expect(t).toContain(`Choose Family at ${gbp(pricing.system)} a year`);
    expect(t).toContain("Choose Family at £11 a month");
    expect(pricingHtml).toContain("<strong>£99 a year, equivalent to £8.25 a month</strong>");
    expect(t).toContain("Save £33 a year when you pay annually, equivalent to three months free.");
    expect(t).toContain(offer.startLine);
    expect(t).toContain("Get a full refund within 14 days of every payment, including renewals.");
    expect(pricingMetadata().description).toBe(priceLine());
    for (const line of offer.youGet) expect(t).toContain(line);
    for (const html of [pricingHtml, pricingMetadata().description, homeHtml, checkoutHtml, renderToStaticMarkup(await TermsPage())]) {
      expect(html).not.toMatch(/Family Plus|£199|plus-year/);
    }
  });

  it("shows dates, automatic charges, reminders, cancellation and refunds before the first decision", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-31T15:00:00Z"), toFake: ["Date"] });
    try {
      vi.stubEnv("PLUS_ON_SALE", "1");
      const html = renderToStaticMarkup(await PricingPage());
      expect(html).toContain("card-grid");
      expect(html.match(/data-offer/g)).toHaveLength(2);
      expect(html.match(/data-buy(?![-\w])/g)).toHaveLength(3);
      expect(html.match(/data-boundary/g)).toHaveLength(2);
      expect(html).toContain('href="/checkout/system?plan=plus-year"');
      expect(html).not.toContain("plus-month");
      const cards = html.split("<article").slice(1).map(card => text(card.split("data-buy-box")[0]));
      expect(cards).toHaveLength(3);
      expect(cards[0]).toContain("Free");
      expect(cards[1]).toContain("renews automatically on 28 February 2027 at £11 a month");
      expect(cards[1]).toContain(MONTHLY_REMINDER);
      expect(cards[2]).toContain("KeepWise Family Plus");
      expect(cards[2]).not.toContain("£11");
      for (const [card, price] of [[cards[1], "£99"], [cards[2], "£199"]]) {
        expect(card).toContain(`renews automatically on 31 January 2028 at ${price} a year unless you cancel`);
        expect(card).toContain(REMINDER_WORDS.every(claimSignedOff)
          ? "between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it"
          : "between 30 and 8 days before each yearly renewal, and again in the 7 days before it");
        expect(card).toContain("Cancel any time in one step from your account.");
        expect(card).toContain("full refund within 14 days of every payment, including renewals.");
      }
      expect(pricingMetadata().description).toContain("KeepWise Family Plus costs £199 a year.");
    } finally { vi.useRealTimers(); }
  });

  it.each([["0", "two-tier"], ["1", "family-only"], ["1", "unknown"]])("keeps hidden plans out of direct links and metadata (%s, %s)", async (flag, variant) => {
    vi.stubEnv("PLUS_ON_SALE", flag);
    vi.stubEnv("PRICING_VARIANT", variant);
    const props = { params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ plan: "plus-year" }) };
    expect(renderToStaticMarkup(await PricingPage())).not.toMatch(/Family Plus|£199|plus-year/);
    expect(renderToStaticMarkup(await CheckoutPage({ params: props.params }))).not.toMatch(/Family Plus|£199|plus-year/);
    expect(pricingMetadata().description).not.toMatch(/Family Plus|£199/);
    expect(await checkoutMetadata(props)).toEqual({ title: "Checkout" });
    await expect(CheckoutPage(props)).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("home and pricing carry the offer, the boundary line and both links", () => {
    expect(text(homeHtml)).toContain(offer.headline);
    expect(text(homeHtml)).toContain(priceLine());
    expect(text(homeHtml)).toContain(offer.refund);
    expect(text(homeHtml)).toContain(`KeepWise Family costs ${gbp(pricing.system)} a year or £11 a month.`);
    expect(text(homeHtml)).toContain("renews automatically at the same price unless you cancel");
    vi.stubEnv("PLUS_ON_SALE", "1");
    expect(text(renderToStaticMarkup(HomePage()))).toContain("KeepWise Family Plus costs £199 a year.");
    for (const html of [homeHtml, pricingHtml]) {
      const t = text(html);
      expect(t).toContain("KeepWise is for prevention planning, not emergency help.");
      expect(t).toContain("call 999 now");
      expect(html).toContain("https://www.nspcc.org.uk/");
      expect(html).toContain("https://www.ceop.police.uk/ceop-reporting/");
      expect(html).toContain('href="/emergency"');
      expect(html).toContain('href="/checkout/system"');
    }
    expect(homeHtml).toContain('href="/start"');
    expect(text(homeHtml)).toContain("Answer the questions first, free");
    // the boundary sits in the same box as every buy button
    expect(homeHtml.match(/data-buy-box/g)).toHaveLength(2);
    expect(homeHtml.match(/data-boundary/g)).toHaveLength(2);
    for (const line of [...offer.youGet, offer.data, offer.isnt, offer.alsoIncluded]) {
      expect(text(homeHtml)).toContain(line);
    }
  });

  it("none of the dead July / founding wording or banned words appears", async () => {
    const dead = [
      /£49/, /£29/, /founder/i, /ben harwood/i, /working days/i, /first 30 families/i,
      /30 november/i, /concierge/i, /stay current/i, /in minutes/i, /\bsnapchat\b/i, /\binstagram\b/i,
      /blackmail/i, /sextortion/i, /under-?16/i, /\bban\b/i,
    ];
    const banned = [
      /\bsafe\b/i, /\bprotected?\b/i, /\bverified\b/i, /\bcertified\b/i, /reviewed for you/i,
      /checked by a person/i, /editor-?reviewed/i, /\bscore\b/i, /\bstreak\b/i, /\bbadge\b/i, /testimonial/i,
      /countdown/i, /\bdiscount\b/i,
    ];
    for (const html of [homeHtml, pricingHtml, checkoutHtml, emergencyHtml, renderToStaticMarkup(await TermsPage()), renderToStaticMarkup(await PrivacyPage())]) {
      // These lines from the outside check say "safe" about a reader's own safety or a promise not made, never about KeepWise.
      const t = ["Where it is safe to do so, we will explain why we closed the account", "We may change these terms to keep the service accurate, safe or lawful.",
        "tell the other person where it is safe and appropriate to do so.", "On a shared device, a download may not be safe either.", "from an address that is safe for you",
        "or guarantee anyone’s safety",
        // Shown on /privacy once Something's happened is open.
        "Avoid saving a record on a device that isn’t safe, and check that deleting it worked."].reduce((t, line) => t.split(line).join(""), text(html));
      // The emergency signpost legitimately names blackmail, sextortion and so on, so it gets the banned-word list only.
      const res = html === emergencyHtml ? banned : [...dead, ...banned];
      for (const re of res) {
        if (html !== emergencyHtml || helpPagesHeld() || re.source !== String.raw`\bsafe\b`) expect(t, String(re)).not.toMatch(re);
        // The rebuilt emergency page asks whether the reader is safe, or has someone safe to go to. It never says KeepWise makes anyone safe.
        else for (const sentence of t.split(/(?<=[.?!]) /).filter((s) => re.test(s))) {
          expect(sentence).not.toMatch(/keepwise|\b(?:we|our|us|this (?:site|page|app))\b|\b(?:keeps?|makes?|made) (?:you|them|your (?:child|family)|children|families) safe\b/i);
        }
      }
      expect(t).not.toMatch(/£79|£9\.99|founding|most popular|worth £|KeepWise Pro\b|was £|instead of £/i);
      // "guarantee" may only appear in the "isn't ... a guarantee" line
      const stripped = t.split(offer.isnt).join("")
        .replace(`${brand.name} is planning help for parents. It is not monitoring software, emergency help or a guarantee, and it is not a substitute for the police, social services, a school's safeguarding lead, or legal or medical advice.`, "")
        .replace("and not a guarantee about any child, phone or app.", "");
      expect(stripped).not.toMatch(/guarantee/i);
    }
  });

  it("checkout hand-off is the Household membership, with the price from the setting and an honest unavailable state", () => {
    const t = text(checkoutHtml);
    expect(t).toContain("KeepWise Family");
    expect(t).toContain(`${gbp(pricing.system)} for a year`);
    expect(t).toContain("Checkout is closed. We plan to offer membership, but you cannot buy it here yet.");
    expect(checkoutConfig("system").available).toBe(false);
    // A guest on the closed page never reads our own notes or a blank company detail.
    expect(t).not.toMatch(/to be confirmed|goes live|payment link|live fulfilment|If you pay today/i);
    for (const html of [homeHtml, pricingHtml, checkoutHtml]) expect(html).not.toContain("/checkout/stay-current");
  });

  it("header and footer link only to pages on the launch list", () => {
    for (const file of ["components/SiteHeader.tsx", "components/SiteFooter.tsx"]) {
      const hrefs = [...readFileSync(join(ROOT, file), "utf8").matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const h of hrefs) expect(isLaunchPath(h), `${file} -> ${h}`).toBe(true);
    }
    expect(homeHtml).toContain(">First-phone plan</a>");
  });
});

describe("KW-A1 launch list", () => {
  it("serves listed paths and what sits under prefixes", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const p of ["/", "/pricing", "/start", "/checkout/system", "/sign-in", "/auth/callback",
      "/api/billing/checkout", "/emergency", "/terms", "/privacy", "/library", "/library/first-phone",
      "/library/first-phone/pack", "/checklist", "/sample", "/account", "/account/receipt", "/api/account/refund",
      "/library/courses", "/library/tools", "/library/practice", "/library/platforms/tiktok", "/library/household", "/library/whats-changing", "/how-it-works", "/what-you-get"]) {
      expect(isLaunchPath(p), p).toBe(true);
      expect(shouldServe(p, undefined), p).toBe(true);
    }
    expect(LAUNCH_PATHS).toContain("/pricing");
  });

  it("refuses switched-off pages, and LAUNCH_ALL=1 turns them back on", () => {
    for (const p of ["/for-schools", "/concierge", "/quiz", "/skins",
      "/checkout/stay-current", "/library/conversations", "/library/family-agreement", "/admin/blocks", "/pricing-old"]) {
      expect(isLaunchPath(p), p).toBe(false);
      expect(shouldServe(p, undefined), p).toBe(false);
      expect(shouldServe(p, "0"), p).toBe(false);
      expect(shouldServe(p, "1"), p).toBe(true);
    }
  });

  it("lets root static files through, and nothing that merely ends in an extension", () => {
    for (const p of ["/favicon.ico", "/robots.txt", "/logo.svg"]) expect(shouldServe(p, undefined), p).toBe(true);
    for (const p of ["/skins/assets/apple-system-hero.png", "/skins/apple.png", "/library/platforms/tiktok.json",
      "/library/age/11-13.x"]) {
      expect(isLaunchPath(p), p).toBe(false);
      expect(shouldServe(p, undefined), p).toBe(false);
    }
  });
});

describe("KW-A1 the name is one setting", () => {
  /** Files on the launch list, plus every component they import (followed through "@/", "../" and "./"). */
  function launchFiles(): string[] {
    const out = new Set<string>();
    const addDir = (rel: string) => {
      const abs = join(ROOT, rel);
      if (!existsSync(abs)) return;
      for (const e of readdirSync(abs)) {
        const r = join(rel, e);
        if (statSync(join(ROOT, r)).isDirectory()) addDir(r);
        else if (/\.(ts|tsx)$/.test(e)) out.add(r);
      }
    };
    out.add("app/layout.tsx");
    out.add("app/page.tsx");
    out.add("app/library/page.tsx");
    out.add("app/library/layout.tsx");
    for (const p of LAUNCH_PATHS) {
      if (p === "/" || p === "/library") continue;
      addDir(join("app", p));
    }
    const queue = [...out];
    while (queue.length) {
      const f = queue.pop()!;
      const src = readFileSync(join(ROOT, f), "utf8");
      for (const m of src.matchAll(/from\s+["']([^"']+)["']/g)) {
        const spec = m[1];
        let base: string | null = null;
        if (spec.startsWith("@/")) base = join(ROOT, spec.slice(2));
        else if (spec.startsWith(".")) base = resolve(dirname(join(ROOT, f)), spec);
        if (!base) continue;
        for (const ext of [".tsx", ".ts"]) {
          const full = base + ext;
          if (existsSync(full)) {
            const rel = full.slice(ROOT.length + 1);
            if ((rel.startsWith("app/") || rel.startsWith("components/")) && !out.has(rel)) {
              out.add(rel);
              queue.push(rel);
            }
          }
        }
      }
    }
    return [...out].filter((f) => f.startsWith("app/") || f.startsWith("components/"));
  }

  it("no launch-list file under app/ or components/ contains the literal word Keepwise", () => {
    const files = launchFiles();
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((f) => /Keepwise/.test(readFileSync(join(ROOT, f), "utf8")));
    expect(offenders).toEqual([]);
    expect(brand.name.length).toBeGreaterThan(0);
  });
});

describe("KW-A8B checkout page", () => {
  function configure(mode: "test" | "live") {
    vi.stubEnv("BILLING_MODE", mode); vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_SECRET_KEY", `sk_${mode}_fixture`);
    stubSender(); vi.stubEnv("APP_URL", "https://keepwise.test");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
    vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
  }
  it.each([
    ["family-year", "KeepWise Family", "£99", "year", " (about £8.25 a month)"],
    ["family-month", "KeepWise Family", "£11", "month", ""],
    ["plus-year", "KeepWise Family Plus", "£199", "year", " (about £16.58 a month)"],
  ] as const)("shows the %s terms and refuses live payment", async (plan, name, amount, interval, equivalent) => {
    vi.stubEnv("PLUS_ON_SALE", "1");
    const props = { params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ plan }) };
    for (const mode of ["test", "live"] as const) {
      configure(mode);
      vi.stubEnv("STRIPE_PRICE_MONTH", "price_month"); vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
      const html = renderToStaticMarkup(await CheckoutPage(props));
      expect(text(html)).toContain(`${name} checkout`);
      expect(text(html)).toContain(familyNote(plan)); expect(text(html)).toContain(`${amount} for a ${interval}`);
      if (mode === "live" && !SUBSCRIPTION_BILLING_READY) {
        expect(html).not.toContain("<form");
        expect(html).toContain("Checkout is closed. We plan to offer membership, but you cannot buy it here yet.");
      } else {
        // Live, once subscription billing is ready: the same form, terms and tick as test mode, with no test note.
        if (mode === "live") {
          expect(html).not.toContain("Checkout is closed.");
          expect(text(html)).not.toMatch(/Test mode\.|Test checkout\./);
          expect(text(html)).toContain("Continue to payment for your household membership.");
        }
        expect(html).toContain(`name="plan" value="${plan}"`);
        expect(html).toContain(`name="interval" value="${interval}"`);
        expect(text(html)).toContain(mode === "test" ? `Continue to test checkout · ${amount} a ${interval}` : `${amount} a ${interval}`);
        const tick = startNowWording(new Date(), plan);
        const form = html.split('action="/api/billing/checkout"')[1].split("</form>")[0];
        expect(form).toContain(`value="${tick.version}"`);
        expect(form).not.toContain("checked");
        expect(text(form)).toContain(tick.label);
        expect(text(html)).toContain(`Today: you pay ${amount} for your first ${interval}`);
        const key = text(html.match(/<section[^>]*data-key-info[^>]*>.*?<\/section>/s)?.[0] ?? "");
        expect(key).toContain(`Today: you pay ${amount} for your first ${interval}${equivalent}.`);
        expect(key).toContain("Minimum commitment is the first paid period, subject to your cancellation and refund rights.");
        // Not on the law's list of key information, so it is said beside it instead (Schedule 23).
        expect(key).not.toContain("Household:");
        expect(text(html)).toContain("Household: one membership covers your household. Each adult keeps their own sign-in private");
        if (interval === "month") {
          expect(text(html)).toContain(MONTHLY_REMINDER);
          expect(text(html)).not.toContain("after each yearly renewal");
        }
      }
    }
  });

  it("live checkout stays closed until subscription billing lands, because the offer promises renewal and cancel", async () => {
    configure("live");
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
    const { SUBSCRIPTION_BILLING_READY, liveCheckoutAllowed } = await import("../lib/checkout");
    if (SUBSCRIPTION_BILLING_READY) {
      // Open: the live form posts to the real checkout, with the required, unticked start-now box.
      const form = html.split('action="/api/billing/checkout"')[1].split("</form>")[0];
      expect(form).toMatch(/<input type="checkbox" name="start_now" required=""/);
      expect(form).not.toContain("checked");
      expect(text(html)).not.toContain("Checkout is closed.");
    } else {
      expect(html).not.toContain("<form");
      expect(text(html)).toContain("Checkout is closed. We plan to offer membership, but you cannot buy it here yet.");
    }
    expect(liveCheckoutAllowed("live")).toBe(SUBSCRIPTION_BILLING_READY); expect(liveCheckoutAllowed("test")).toBe(true);
    expect(liveCheckoutAllowed(undefined)).toBe(false);
    // Test keys left on the real site would open a real membership to anyone with Stripe's public test card.
    vi.stubEnv("APP_URL", "https://keepwise.uk");
    expect(liveCheckoutAllowed("test")).toBe(false);
  });
  it.each(["test"] as const)("%s shows the offer, the key information, terms and continue button", async mode => {
    configure(mode);
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
    const t = text(html);
    expect(t).toContain(offer.refund); expect(t).toContain(familyNote("family-year")); expect(t).toContain(`at ${gbp(pricing.system)} (about £8.25 a month). It then renews automatically every year unless you cancel`);
    expect(t).toContain("Cancel: any time, in one step, from your account page."); expect(t).not.toMatch(/does not renew/i);
    expect(t).toContain(checkoutConfig("system").price);
    expect(t).toContain("By continuing you agree to the terms");
    for (const href of ["/terms", "/privacy", ...["https://www.nspcc.org.uk/", "https://www.ceop.police.uk/ceop-reporting/"]]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain('action="/api/billing/checkout"');
    // CLM-400-082 approved: "Test checkout. No real money has been taken."; until then the older note.
    expect(t).toContain(claimSignedOff("CLM-400-082") ? "Test checkout. No real money has been taken." : "Test mode. No real money is taken.");
    // DMCC key information, together and before payment (s256, Sch 23).
    expect(html).toContain("data-key-info");
    for (const line of (await import("../lib/checkout")).keyInfo()) expect(t).toContain(line);
    // The express request to start straight away (CCR 2013 reg 36): a required, unticked box inside the form.
    const { startNowWording, START_NOW_DECEMBER, START_NOW_JANUARY } = await import("../lib/checkout");
    const shown = startNowWording();
    const form = html.split('action="/api/billing/checkout"')[1].split("</form>")[0];
    // The box posts the version of the words it shows, so the server records what the buyer actually read.
    expect(form).toMatch(new RegExp(`<input type="checkbox" name="start_now" required=""[^>]* value="${shown.version.replace(".", "\\.")}"/>`));
    expect(form).not.toContain("checked");
    expect(text(form)).toContain(shown.label);
    // December: the request to start (CCR reg 36) and the digital-content acknowledgement (reg 37), with our promise.
    expect(START_NOW_DECEMBER.label).toMatch(/start my membership straight away/);
    expect(START_NOW_DECEMBER.label).toMatch(/right to cancel does not apply to that digital content/);
    expect(START_NOW_DECEMBER.label).toMatch(/I get the whole payment back/);
    // January (SI 2026/1275 reg 7): a mixed service-and-content membership keeps the right, so nothing is waived.
    expect(START_NOW_JANUARY.label).toMatch(/start my membership straight away/);
    expect(START_NOW_JANUARY.label).not.toMatch(/does not apply/);
    expect(START_NOW_JANUARY.label).toMatch(/I keep my legal right to cancel within those 14 days/);
    expect(START_NOW_JANUARY.label).toMatch(/I get the whole payment back/);
  });
  it("signed-out adult goes through sign-in with the checkout return path", async () => {
    configure("test"); vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    await expect(CheckoutPage({ params: Promise.resolve({ tier: "system" }) })).rejects.toMatchObject({
      digest: expect.stringContaining("/sign-in?next=%2Fcheckout%2Fsystem"),
    });
  });
});

describe("membership key information (Ben, 11 Dec: charge on the day access starts)", () => {
  it("shows the whole bargain: today's total, start today, first renewal date and price, reminders, cancel, refunds", async () => {
    const { keyInfo, renewalReminderLine } = await import("../lib/checkout");
    const december = keyInfo(new Date("2026-12-18T10:00:00Z")).join(" ");
    expect(december).toContain("you pay £99 for your first year (about £8.25 a month)");
    expect(december).toContain("Starts: today.");
    expect(december).toContain("First renewal: 18 December 2027 if you pay before midnight tonight (UK time), and a day later if you pay after it: always 365 days after the day you pay, at £99 (about £8.25 a month)");
    expect(december).toContain("renews automatically every year");
    expect(december).toContain(renewalReminderLine());
    expect(renewalReminderLine()).toContain(REMINDER_WORDS.every(claimSignedOff)
      ? "between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it"
      : "between 30 and 8 days before each yearly renewal, and again in the 7 days before it");
    expect(december).toContain("in one step, from your account page");
    expect(december).toContain("by the end of the 14th day after the day you pay (or of the next working day, if that day is a weekend or a bank holiday anywhere in the UK)");
    // Stopping renewal is not asking for the money back (Astra roll-96 Q15 J01-2).
    expect(december).toContain("choose “Refund this payment” on your account page or email us");
    expect(december).toContain("“Cancel renewal” on its own does not refund you.");
    expect(december).toContain("We promise the same after every yearly renewal.");
    // Astra, PR 78: a December contract has no statutory renewal right (DMCC rules start 1 Jan 2027), so none is claimed.
    expect(december).not.toMatch(/legal right to cancel/);
    expect(december).toContain("If we ever change the renewal price, we tell you before your next renewal");
    expect(december).not.toContain("at that price");
    expect(december).toContain("on top of your rights under UK consumer law");
    expect(december).not.toContain("Household:"); // beside the key information, never in it
    const { INITIAL_CANCELLATION_LINE } = await import("../lib/checkout");
    expect(december).not.toContain(INITIAL_CANCELLATION_LINE);
    expect(december).not.toMatch(/January 2027|opens on|refund window starts today/);
    // After the DMCC subscription rules start (1 Jan 2027): the same bargain, dated from that day.
    const february = keyInfo(new Date("2027-02-01T10:00:00Z")).join(" ");
    expect(february).toContain("First renewal: 1 February 2028 if you pay before midnight tonight");
    expect(february).toContain("Starts: today.");
    // The first cancellation right is every plan's, once its line is approved.
    const signedOff = vi.spyOn(await import("../lib/trust/claims"), "claimSignedOff");
    for (const [approved, plan] of [[false, "family-month"], [true, "family-year"], [true, "family-month"], [true, "plus-year"]] as const) {
      signedOff.mockReturnValue(approved);
      expect(keyInfo(new Date("2027-01-01T00:30:00Z"), plan).includes(INITIAL_CANCELLATION_LINE), plan).toBe(approved);
    }
    signedOff.mockRestore();
    // A contract from 1 January 2027 has the statutory renewal right: stated (DMCC Sch 23), with our promise kept.
    const { RENEWAL_COOLING_OFF_LINE } = await import("../lib/checkout");
    expect(february).toContain(RENEWAL_COOLING_OFF_LINE);
    expect(keyInfo(new Date("2027-01-01T00:30:00Z")).join(" ")).toContain(RENEWAL_COOLING_OFF_LINE);
    expect(keyInfo(new Date("2026-12-31T23:30:00Z")).join(" ")).not.toContain(RENEWAL_COOLING_OFF_LINE);
    expect(RENEWAL_COOLING_OFF_LINE).toContain("our promise above means you get the whole renewal payment back");
  });
  it("no page or term promises a later start than the payment day", async () => {
    const { readFileSync } = await import("node:fs");
    for (const file of ["lib/checkout.ts", "lib/offer.ts", "lib/pricing.ts", "app/terms/page.tsx", "docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/18 January 2027|4 January 2027|FOUNDING_ACCESS_START|if that is later/);
    }
  });
});
