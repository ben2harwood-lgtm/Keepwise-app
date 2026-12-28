import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// The freshness page asks for a request (connection) once it renders; outside Next there is none.
vi.mock("next/server", async (load) => ({ ...(await load<typeof import("next/server")>()), connection: vi.fn(async () => undefined) }));
import { addPendingClaims } from "../setup/pending-claims";
import { claims as slimClaims } from "../../lib/trust/claims-slim.generated.json";
import { FRESHNESS_PAGE_CLAIMS, freshnessListAvailable, freshnessPageReady } from "../../lib/trust/freshness-page";
import { FRESHNESS_OPEN, GUIDE_CHECK_DATES_OPEN, isLaunchPath } from "../../lib/launch";
import { isSearchPage } from "../../lib/search";
import log from "../../content/corrections/log.json";
import { checkCorrections, getCorrections } from "../../lib/trust/corrections";
import { DEFAULT_FRESHNESS_DAYS, freshnessSummary, guideFreshness, windowFor } from "../../lib/trust/freshness";
import { getGuides } from "../../lib/guides";
import { TRUST_PAGES } from "../../components/trust/TrustShell";
import TrustPage from "../../app/trust/page";
import CorrectionsPage from "../../app/trust/corrections/page";
import FreshnessPage, { metadata as freshnessMetadata } from "../../app/trust/freshness/page";
import PeoplePage from "../../app/trust/people/page";
import ReportPage from "../../app/trust/report/page";
import EvidenceLibrary from "../../app/trust/evidence/page";
import EvidenceCardRoute from "../../app/trust/evidence/[slug]/page";
import { checkCard, getEvidenceCards, cardsForPage } from "../../lib/trust/evidence";
import config from "../../scripts/gate/config.json";
import { claimSignedOff } from "../../lib/trust/claims";

// What the build really holds, read before any test signs or withholds a line.
const REAL_READY = freshnessPageReady();
const LIST_PROMISE_SIGNED = claimSignedOff("CLM-7492");
const LEDE_SIGNED = claimSignedOff("CLM-8176");
/** Every line the /trust pages wait on (app/trust/page.tsx, components/trust/TrustFooter.tsx, lib/trust/freshness-page.ts). */
const TRUST_LINES = ["CLM-009", "CLM-011", "CLM-1043", "CLM-366-821", "CLM-433-002", "CLM-433-003", "CLM-433-012", "CLM-433-013",
  "CLM-7486", "CLM-7488", "CLM-7489", "CLM-7490", "CLM-7491", "CLM-7492", "CLM-7493", "CLM-7494", "CLM-7495", "CLM-860",
  "CLM-857", "CLM-858", ...FRESHNESS_PAGE_CLAIMS];

/** Trust centre (Team 10): freshness maths, the correction log's shape, and that every page renders with live links. */

// Freshness runs from a confirmed full source check only, never the edit date (Astra B61, J01-2, J01-14).
const guide = { slug: "x", title: "X", kind: "Setup guide", sourcesCheckedOn: "2026-12-07" };

describe("freshness", () => {
  it("uses each kind's window, with a default", () => {
    expect(windowFor("Setup guide")).toBe(90);
    expect(windowFor("AI guide")).toBe(60);
    expect(windowFor("Family guide")).toBe(90);
    expect(windowFor("Something new")).toBe(DEFAULT_FRESHNESS_DAYS);
  });

  it("is in window up to and including the due day, then due", () => {
    expect(guideFreshness(guide, "2026-12-07")).toMatchObject({ state: "in-window", dueOn: "2027-03-07" });
    expect(guideFreshness(guide, "2027-03-07").state).toBe("in-window");
    expect(guideFreshness(guide, "2027-03-08").state).toBe("due");
  });

  it("marks a guide with no real check date as unknown, never in window", () => {
    for (const sourcesCheckedOn of [undefined, "", "7 Dec", "2026-02-30", "2026-12-08"]) {
      expect(guideFreshness({ ...guide, sourcesCheckedOn }, "2026-12-07").state, String(sourcesCheckedOn)).toBe("unknown");
    }
    // An edit date alone never earns a check.
    expect(guideFreshness({ ...guide, sourcesCheckedOn: undefined, updatedAt: "2026-12-07" } as never, "2026-12-07").state).toBe("unknown");
  });

  it("lists overdue guides first and counts only in-window ones", () => {
    const s = freshnessSummary("2027-02-10", [
      { ...guide, slug: "a", title: "A" },
      { ...guide, slug: "b", title: "B", kind: "AI guide" },
    ] as never);
    expect(s.total).toBe(2);
    expect(s.inWindow).toBe(1);
    expect(s.guides[0].slug).toBe("b");
  });

  it("covers every real guide", () => {
    expect(freshnessSummary("2026-12-07").total).toBe(getGuides().length);
  });
});

describe("correction log", () => {
  it("is well formed", () => {
    expect(checkCorrections(log.entries)).toEqual([]);
  });

  it("refuses bad entries", () => {
    const bad = { id: "COR-1", page: "guides/x", title: "", action: "edited", what: "w", why: "", reportedOn: "2026-12-09", confirmedOn: "2026-12-08", fixedOn: "2026-12-07" };
    const problems = checkCorrections([bad]).join("\n");
    for (const p of ["id must", "page must", "title is required", "why is required", "action must", "confirmed before", "fixed before"]) {
      expect(problems).toContain(p);
    }
  });

  it("names a real page for every entry", () => {
    for (const c of getCorrections()) {
      const clean = c.page.replace(/^\//, "");
      const exists = clean.startsWith("guides/")
        ? getGuides().some((g) => `guides/${g.slug}` === clean)
        : fs.existsSync(path.join(process.cwd(), "app", clean, "page.tsx"));
      expect(exists, c.page).toBe(true);
    }
  });
});

describe("trust centre pages", () => {
  const pages: [string, () => React.ReactElement | Promise<React.ReactElement>][] = [
    ["/trust", TrustPage], ["/trust/corrections", CorrectionsPage], ["/trust/freshness", FreshnessPage], ["/trust/people", PeoplePage], ["/trust/evidence", EvidenceLibrary], ["/trust/report", ReportPage],
  ];

  it("has a page for every sub-navigation link", () => {
    expect(TRUST_PAGES.map((p) => p.href).sort()).toEqual(pages.map(([href]) => href).sort());
  });

  it.each(pages)("%s renders one h1, marks itself current and links only to pages that exist", async (href, Page) => {
    // Not served until shown whole (see below); once every line is signed it gets the same checks as the others.
    if (href === "/trust/freshness" && !REAL_READY) return expect(Promise.resolve().then(Page)).rejects.toThrow(/404/);
    const html = renderToStaticMarkup(await Page());
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toContain(`aria-current="page" href="${href}"`);
    for (const [, link] of html.matchAll(/href="(\/[^"#?]*)/g)) {
      const clean = link.replace(/\/$/, "").replace(/^\//, "");
      if (clean === "") continue;
      const ok = clean.startsWith("guides/")
        ? getGuides().some((g) => `guides/${g.slug}` === clean)
        : clean.startsWith("trust/evidence/")
          ? getEvidenceCards().some((c) => `trust/evidence/${c.slug}` === clean)
          : fs.existsSync(path.join(process.cwd(), "app", clean, "page.tsx")) || fs.existsSync(path.join(process.cwd(), "app", clean, "route.ts"));
      expect(ok, `${href} links to ${link}`).toBe(true);
    }
  });

  it("keeps the pending check wording off /trust (Astra B61)", () => {
    const trust = renderToStaticMarkup(<TrustPage />);
    expect(trust).not.toMatch(/every changed page|Every guide shows|automatic checks that/);
    // What a check date means (CLM-433-016, lib/trust/check-rule.ts) shows only once signed and the dates are open, and then word for word.
    const rule = "A check date means an AI model checked every part of that version of the guide against the sources it lists, on that day.";
    if (claimSignedOff("CLM-433-016") && GUIDE_CHECK_DATES_OPEN) {
      expect(trust.replace(/<[^>]+>/g, "")).toContain(rule);
      expect(trust.match(/AI model checked/g)).toHaveLength(1);
    } else expect(trust).not.toMatch(/AI model checked/);
    // CLM-7492's promise of the list shows only once signed and the list is really there.
    if (!LIST_PROMISE_SIGNED || !freshnessListAvailable()) expect(trust).not.toMatch(/We show confirmed/);
    else expect(trust).toContain('href="/trust/freshness"');
    // The search description follows the intro's approval (CLM-8176).
    expect(freshnessMetadata.description).toBe(LEDE_SIGNED ? "See which free guides have a confirmed source check and when those checks are due again." : undefined);
  });
  it("never says expert reviewed", () => {
    for (const [href, Page] of pages) {
      if (href === "/trust/freshness") continue; // Not served while pending; its signed render is checked below.
      expect(renderToStaticMarkup(<Page />)).not.toMatch(/expert[\s-]+review/i);
    }
  });
});

describe("pages shown whole while wording waits for Ben", () => {
  const original = slimClaims.slice();
  // Wait for Ben on every /trust line, whatever the build holds, so this is checked the same way before and after approval.
  beforeEach(() => {
    addPendingClaims(slimClaims);
    slimClaims.forEach((c, i) => {
      if (TRUST_LINES.includes(c.id)) slimClaims[i] = Object.assign({}, c, { status: "pending-ben", approvedBy: undefined, approvedOn: undefined, complete: false });
    });
  });
  afterEach(() => { slimClaims.splice(0, slimClaims.length, ...original); });
  /** As if Ben had signed these claims. */
  const sign = (ids: readonly string[]) => slimClaims.forEach((c, i) => {
    if (ids.includes(c.id)) slimClaims[i] = Object.assign({}, c, { status: "approved", approvedBy: "Ben", approvedOn: "2026-12-01", complete: true });
  });
  const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

  function questions(html: string) {
    const found = [...html.matchAll(/<h2 id="q-[a-z]+"[^>]*>(\d+)\. [^<]+<\/h2><div[^>]*>([\s\S]*?)<\/div><\/section>/g)];
    expect(found.length).toBe((html.match(/<h2 id="q-/g) ?? []).length);
    return found.map((m) => ({ n: Number(m[1]), answer: m[2].replace(/<[^>]+>/g, "").trim() }));
  }

  // While the guide check list isn't served, nothing on /trust promises it (Astra R21, J01-4).
  it.each([
    ["pending", [], 6, []],
    ["the list promise signed, list closed", ["CLM-7492", "CLM-7488", "CLM-433-004"], 6, []],
    ["the not-available line signed", ["CLM-433-013"], 7, ["The guide check list is not available yet."]],
    ["the review windows signed", ["CLM-7493", "CLM-7495", "CLM-433-004"], 7, ["Editing a guide doesn&#x27;t renew its source check."]],
  ] as const)("/trust never shows a question without an answer, and the intro's count matches (%s)", (_, ids, count, contains) => {
    sign(ids);
    const html = renderToStaticMarkup(<TrustPage />);
    const shown = questions(html);
    expect(shown.map((q) => q.n)).toEqual(shown.map((_, i) => i + 1));
    for (const q of shown) expect(q.answer, `question ${q.n}`).not.toBe("");
    const lede = html.match(/<p class="[^"]*lede[^"]*">([^<]*)<\/p>/)?.[1] ?? "";
    const said = NUMBERS.findIndex((word) => new RegExp(`^${word}\\b`, "i").test(lede));
    if (said >= 0) expect(said).toBe(shown.length);
    expect(shown.length).toBe(count);
    for (const words of contains) expect(html).toContain(words);
    expect(html).not.toMatch(/We show confirmed check dates|We show when a review is overdue|href="\/trust\/freshness"/);
  });

  it("/trust/freshness is either shown whole or not served, and nothing links to it until then", async () => {
    await expect(FreshnessPage()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    for (const html of [renderToStaticMarkup(<TrustPage />), renderToStaticMarkup(<ReportPage />)]) {
      expect(html).not.toContain('href="/trust/freshness"');
    }
    expect(isSearchPage("/trust/freshness")).toBe(false);
    // Middleware serves it only when every line is signed: the switch and the register (as the build holds it) must agree.
    expect(freshnessPageReady()).toBe(false);
    expect(FRESHNESS_OPEN).toBe(REAL_READY);
    expect(isLaunchPath("/trust/freshness")).toBe(FRESHNESS_OPEN);
    // Signing all but one line still keeps it closed.
    sign(FRESHNESS_PAGE_CLAIMS.slice(1));
    await expect(FreshnessPage()).rejects.toThrow();

    sign(FRESHNESS_PAGE_CLAIMS);
    const html = renderToStaticMarkup(await FreshnessPage());
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(`aria-current="page" href="/trust/freshness"`);
    expect(html).toContain("See which free guides have a confirmed source check and when those checks are due again.");
    expect(html).toContain("As at <time");
    expect(html).toContain("We haven&#x27;t confirmed full source checks for these versions of the guides. Use the official links to check the steps.");
    expect(html).toContain("<caption");
    expect(html).toContain("Free guides, confirmed source checks and next review dates.");
    expect(html.match(/No full source check confirmed for this version\./g)).toHaveLength(getGuides().length);
    expect(html.match(/Review date not confirmed\./g)).toHaveLength(getGuides().length);
    // Signed: linked only once middleware serves it and the guide check dates are open too; until then it renders for previews only.
    expect(renderToStaticMarkup(<ReportPage />).includes('href="/trust/freshness"')).toBe(FRESHNESS_OPEN && GUIDE_CHECK_DATES_OPEN);
  });
});

describe("evidence cards", () => {
  const dir = path.join(process.cwd(), "content", "evidence");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));

  it("are all well formed", () => {
    expect(files.length).toBeGreaterThanOrEqual(7);
    for (const f of files) {
      expect(checkCard(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), f)).toEqual([]);
    }
  });

  it("refuse neuroscience claims and claims about KeepWise", () => {
    const card = { ...getEvidenceCards()[0] };
    expect(checkCard({ ...card, answer: "It rewires the teenage brain quickly." }, `${card.slug}.json`).join()).toContain("neuroscience");
    expect(checkCard({ ...card, answer: "KeepWise reduces scams for every family." }, `${card.slug}.json`).join()).toContain("never KeepWise");
  });

  it("point only at pages that exist", () => {
    for (const c of getEvidenceCards()) {
      for (const href of c.usedIn) {
        const clean = href.replace(/^\//, "");
        const ok = clean.startsWith("guides/")
          ? getGuides().some((g) => `guides/${g.slug}` === clean)
          : fs.existsSync(path.join(process.cwd(), "app", clean, "page.tsx"));
        expect(ok, `${c.slug} -> ${href}`).toBe(true);
      }
    }
    expect(cardsForPage("/code-word").length).toBeGreaterThan(0);
  });

  it("have gate samples that are real cards", () => {
    const samples = (config.dynamicSamples as Record<string, string[]>)["/trust/evidence/[slug]"];
    const slugs = getEvidenceCards().map((c) => `/trust/evidence/${c.slug}`);
    for (const s of samples) expect(slugs).toContain(s);
  });

  it.each(getEvidenceCards().map((c) => c.slug))("%s renders with one h1 and its sources", async (slug) => {
    const html = renderToStaticMarkup(await EvidenceCardRoute({ params: Promise.resolve({ slug }) }));
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toContain("What we still don");
    expect(html).not.toMatch(/expert[\s-]+review/i);
  });
});
