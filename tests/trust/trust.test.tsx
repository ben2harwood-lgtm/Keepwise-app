import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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
  const pages: [string, () => React.ReactElement][] = [
    ["/trust", TrustPage], ["/trust/corrections", CorrectionsPage], ["/trust/freshness", FreshnessPage], ["/trust/people", PeoplePage], ["/trust/evidence", EvidenceLibrary], ["/trust/report", ReportPage],
  ];

  it("has a page for every sub-navigation link", () => {
    expect(TRUST_PAGES.map((p) => p.href).sort()).toEqual(pages.map(([href]) => href).sort());
  });

  it.each(pages)("%s renders one h1, marks itself current and links only to pages that exist", (href, Page) => {
    const html = renderToStaticMarkup(<Page />);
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

  it("keeps the pending check wording off /trust and /trust/freshness, and never leaves a half-empty table (Astra B61)", () => {
    const trust = renderToStaticMarkup(<TrustPage />);
    expect(trust).not.toMatch(/every changed page|Every guide shows|automatic checks that|AI model checked|We show confirmed/);
    const fresh = renderToStaticMarkup(<FreshnessPage />);
    expect(fresh).not.toMatch(/<table|<caption|confirmed source check|Review date not confirmed/);
    expect(freshnessMetadata.description).toBeUndefined();
  });

  it("never says expert reviewed", () => {
    for (const [, Page] of pages) {
      expect(renderToStaticMarkup(<Page />)).not.toMatch(/expert[\s-]+review/i);
    }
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
