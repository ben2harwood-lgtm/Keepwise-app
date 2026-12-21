import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FIGURES, NEVER } from "../../scripts/gate/claims-lint.mjs";
import {
  G2_CLEARANCE_LIMITS, G2_CLEARED, G2_HELD_TERMS, SHELVES, benCheckedAll, checkLibrary, checkedLine, CHECKED_LINES, digestClaimIds, getClaim, getDigests, getSourcesForChecks, reviewFor, windowFor,
  type Digest,
} from "../../lib/research/library";
import { getGuides } from "../../lib/guides";
import { getEvidenceCards } from "../../lib/trust/evidence";
import ResearchLibrary from "../../app/research/page";
import { isOverdue } from "../../components/research/OverdueNotice";
import { DigestView } from "../../components/research/DigestView";
import DigestRoute from "../../app/research/[slug]/page";
import TopicRoute, { generateStaticParams as topicParams } from "../../app/research/topics/[topic]/page";
import { HELD_TOPICS } from "../../lib/research/topics";
import config from "../../scripts/gate/config.json";
import { topicHasPage } from "../../lib/research/hub";

/** Research library (docs/research/DESIGN.md): data rules, one-claim checking, review dates, G2 hold, live links. */

const base = getDigests()[0];
const digest = (over: Partial<Digest>): Digest => ({ ...base, ...over });

describe("library data", () => {
  it("has no problems", () => {
    expect(checkLibrary()).toEqual([]);
  });

  it("has at least one digest on every open shelf it lists and none on the held one", () => {
    const held = SHELVES.filter((s) => "held" in s && s.held).map((s) => s.id);
    expect(held).toEqual(["serious-harms"]);
    expect(getDigests().filter((d) => held.includes(d.shelf as never))).toEqual([]);
  });

  it("refuses a digest on the held shelf or one that names a held topic", () => {
    const problems = checkLibrary([digest({ slug: "x", shelf: "serious-harms" as never, implication: "Talk about sextortion." })]).join("\n");
    expect(problems).toContain("held for the safeguarding review");
    expect(problems).toContain("uses a topic held");
  });

  it("refuses an answer with both or neither of certainty and kind", () => {
    const a = { heading: "h", why: "because of reasons", text: "t", claims: [] };
    expect(checkLibrary([digest({ slug: "y", answers: [a] })]).join("\n")).toContain("exactly one of certainty or kind");
    expect(checkLibrary([digest({ slug: "z", answers: [{ ...a, certainty: "mixed", kind: "survey" }] })]).join("\n")).toContain("exactly one");
  });

  it("refuses a percentage without its denominator, and a claim nobody opened", () => {
    const s = getSourcesForChecks()[0];
    const claim = { ...s.claims[0], id: "bad", statement: "It rose by 12%.", denominator: undefined, checks: [{ by: "claude" as const, on: "2026-12-11", result: "not-opened" as const }] };
    const problems = checkLibrary([], [{ ...s, id: "src-bad", claims: [claim] }]).join("\n");
    expect(problems).toContain("needs its denominator");
    expect(problems).toContain("nobody has opened the original");
  });

  it("refuses a law digest without statuses", () => {
    const law = getDigests().find((d) => d.shelf === "rules-and-law")!;
    expect(checkLibrary([{ ...law, legal: [] }]).join("\n")).toContain("must list each measure's status");
  });

  it("keeps figures out of free text: every number a reader sees is a checked claim", () => {
    for (const d of getDigests()) {
      const free = [d.question, d.appliesTo, d.uncertainty, d.implication, d.wedDo.text, d.wedDo.why, d.changeMind ?? "",
        ...d.answers.flatMap((a) => [a.heading, a.text, a.why]), d.differ?.text ?? "", d.official?.text ?? ""].join(" \n ");
      for (const f of FIGURES) {
        f.re.lastIndex = 0;
        expect(free.match(f.re), `${d.slug}: ${f.label}`).toBeNull();
      }
    }
  });

  it("makes none of the claims KeepWise never makes", () => {
    const text = [
      ...getDigests().map((d) => JSON.stringify({ ...d, links: [] })),
      ...getSourcesForChecks().flatMap((s) => s.claims.map((c) => c.statement)),
    ].join("\n");
    for (const n of NEVER) {
      n.re.lastIndex = 0;
      expect(text.match(n.re), n.label).toBeNull();
    }
    expect(text).not.toMatch(/expert[\s-]reviewed/i);
    for (const re of G2_HELD_TERMS) expect(getSourcesForChecks().flatMap((s) => s.claims).filter((c) => digestClaimIds as never && re.test(c.statement)).map((c) => c.id), String(re)).toEqual([]);
  });

  it("says plainly how each claim was checked, and never that a person checked it until one has", () => {
    const { claim } = getClaim("ons-fraud-total")!;
    const base = { ...claim, ben: null };
    const k = (by: "claude" | "astra", result: "matches" | "corrected" | "not-opened") => ({ by, on: "2026-12-20", result });
    expect(checkedLine({ ...base, checks: [k("claude", "matches"), k("claude", "matches")] })).toBe("Two checks by the same AI reviewer. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [k("claude", "matches"), k("claude", "matches"), k("claude", "matches")] })).toBe("Three checks by the same AI reviewer. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [k("claude", "matches"), k("astra", "corrected")] })).toBe("Two source checks by two different AI models. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [k("claude", "matches"), k("claude", "matches"), k("astra", "corrected")] })).toBe("Three source checks by two different AI models. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [k("claude", "matches")] })).toBe("One check by an AI reviewer. No human source check is recorded.");
    expect(checkedLine({ ...base, ben: { on: "2026-12-21" }, checks: [k("claude", "matches")] } as never)).toBe("Ben checked this against the source on 2026-12-21.");
    expect(checkedLine({ ...base, checks: [k("claude", "matches"), k("astra", "not-opened")] })).toBe("One check by an AI reviewer. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [k("claude", "not-opened")] })).toBe("No successful source check is recorded. No human source check is recorded.");
    expect(checkedLine({ ...base, checks: [] })).toBe("No successful source check is recorded. No human source check is recorded.");
    // Every line it can print for up to five checks is written out, so each can be registered (Astra round 6, B5).
    for (let n = 0; n <= 5; n++) for (const second of [false, true]) {
      const checks = Array.from({ length: n }, (_, i) => k(second && i === 0 ? "astra" : "claude", "matches"));
      expect(CHECKED_LINES as readonly string[]).toContain(checkedLine({ ...base, checks }));
    }
    expect(checkedLine({ ...claim, ben: { on: "2026-12-12", passage: "about 4.5 million fraud incidents" } })).toBe("Ben checked this against the source on 2026-12-12.");
  });
});

describe("safeguarding and checking promises", () => {
  it("records the limits of each cleared topic", () => {
    for (const t of G2_CLEARED) expect(G2_CLEARANCE_LIMITS[t].length).toBeGreaterThan(20);
  });

  it("links only to pages that stay inside the safeguarding hold", () => {
    for (const d of getDigests()) {
      const hrefs = [...d.links.map((l) => l.href), ...(d.official?.links ?? []).map((l) => l.href)];
      for (const href of hrefs) {
        let file = "";
        if (href.startsWith("http")) continue;
        if (href.startsWith("/trust/evidence/")) file = `content/evidence/${href.slice(16)}.json`;
        else if (href.startsWith("/guides/")) file = `content/guides/${href.slice(8)}.mdx`;
        else if (href.startsWith("/research/")) file = `content/research/digests/${href.slice(10)}.json`;
        else file = `app${href}/page.tsx`;
        const text = fs.readFileSync(path.join(process.cwd(), file), "utf8");
        for (const re of G2_HELD_TERMS) expect(re.test(text), `${d.slug} links to ${href}, which mentions ${re}`).toBe(false);
      }
    }
  });

  it("never claims Ben checked the sources unless he checked every claim", () => {
    const d = { ...getDigests()[0], approval: { status: "approved" as const, on: "2026-12-20" } };
    expect(benCheckedAll(d)).toBe(false);
    const html = renderToStaticMarkup(<ResearchLibrary />);
    expect(html).not.toMatch(/every source|each week|weekly|each figure/i);
    expect(benCheckedAll({ ...d, answers: [{ ...d.answers[0], claims: [] }] })).toBe(false);
  });

  it("requires every research review to say when its search ended", () => {
    for (const s of getSourcesForChecks().filter((x) => x.kind === "research-review")) expect(s.lastSearch, s.id).toBeTruthy();
  });
});

describe("review dates", () => {
  it("uses the shelf window, capped at 90 days for digests behind published advice", () => {
    expect(windowFor({ shelf: "children-and-screens", underpinsGuides: false }, "2026-12-11")).toBe(180);
    expect(windowFor({ shelf: "children-and-screens", underpinsGuides: true }, "2026-12-11")).toBe(90);
    expect(windowFor({ shelf: "ai-in-family-life", underpinsGuides: true }, "2026-12-11")).toBe(60);
  });

  it("uses 30 days for the law shelf until 26 May 2027, then 90", () => {
    expect(windowFor({ shelf: "rules-and-law", underpinsGuides: false }, "2026-12-11")).toBe(30);
    expect(windowFor({ shelf: "rules-and-law", underpinsGuides: false }, "2027-05-26")).toBe(90);
  });

  it("brings the review forward to the day after a known event", () => {
    const d = digest({ checkedOn: "2026-12-11", shelf: "children-and-screens", underpinsGuides: false, events: [{ date: "2027-01-27", what: "x" }], recheckStarted: null });
    expect(reviewFor(d, "2027-01-28", []).reviewBy).toBe("2027-01-28");
    expect(reviewFor(d, "2027-01-29", []).state).toBe("review-overdue");
  });

  it("puts the law digest's next review before Ofcom's consultation closes", () => {
    const law = getDigests().find((d) => d.slug === "children-and-the-law-online")!;
    expect(reviewFor(law, "2026-12-20", []).reviewBy).toBe("2027-01-19");
  });

  it("tells a changed source apart from a recheck a person has started", () => {
    const d = digest({ recheckStarted: null });
    expect(reviewFor(d, d.checkedOn, []).state).toBe("checked");
    const url = getClaim(digestClaimIds(d)[0])!.source.url;
    const flag = [{ url, raisedOn: "2026-12-12", bits: 12, pages: [], reason: "changed" }];
    expect(reviewFor(d, d.checkedOn, flag).state).toBe("source-changed");
    expect(reviewFor({ ...d, recheckStarted: "2026-12-13" }, d.checkedOn, flag).state).toBe("being-rechecked");
  });

  it("shows the changed-source and overdue states on the served page", async () => {
    const { StatusLine } = await import("../../components/research/DigestView");
    const d = digest({ recheckStarted: null, events: [] });
    expect(renderToStaticMarkup(<StatusLine digest={d} today="2099-01-01" />)).toContain("Review overdue");
    // A page built before its review date still tells the reader what to do once the date passes.
    expect(renderToStaticMarkup(<StatusLine digest={d} today={d.checkedOn} />)).toContain("If that date has passed, read the sources");
    expect(renderToStaticMarkup(<StatusLine digest={{ ...d, recheckStarted: "2026-12-13" }} today={d.checkedOn} />)).toContain("Being rechecked since");
  });
});

/** Internal links in rendered markup that don't resolve to a page in this app. */
function deadLinks(html: string): string[] {
  const guides = new Set(getGuides().map((g) => g.slug));
  const cards = new Set(getEvidenceCards().map((c) => c.slug));
  const digests = new Set(getDigests().map((d) => d.slug));
  return [...html.matchAll(/href="(\/[^"#]*)/g)].map((m) => m[1]).filter((href) => {
    if (href.startsWith("/guides/")) return !guides.has(href.slice(8));
    if (href.startsWith("/trust/evidence/")) return !cards.has(href.slice(16));
    if (href.startsWith("/research/topics/")) return !topicHasPage(href.slice(17));
    if (href.startsWith("/research/")) return !digests.has(href.slice(10));
    return !fs.existsSync(path.join(process.cwd(), "app", href, "page.tsx"));
  });
}

describe("pages", () => {
  it("renders the library home with every digest and the held shelf note", () => {
    const html = renderToStaticMarkup(<ResearchLibrary />);
    for (const d of getDigests()) expect(html).toContain(`/research/${d.slug}`);
    expect(html).toContain("Coming after our safeguarding review");
    expect(html).toContain("Draft library");
    expect(deadLinks(html)).toEqual([]);
  });

  it("renders every digest with its sources, status and no dead links", async () => {
    for (const d of getDigests()) {
      const html = renderToStaticMarkup(await DigestRoute({ params: Promise.resolve({ slug: d.slug }) }));
      expect(html, d.slug).toContain("Not yet approved by a person");
      expect(html).toContain("Where in the source:");
      expect(html).toContain("s view, not a finding from the sources");
      for (const id of digestClaimIds(d)) expect(html).toContain(`#src-${getClaim(id)!.source.id}`);
      expect(deadLinks(html), d.slug).toEqual([]);
    }
  });

  it("is sampled by the gate", () => {
    const samples = (config.dynamicSamples as Record<string, string[]>)["/research/[slug]"];
    expect(samples?.length).toBeGreaterThan(0);
    for (const s of samples) expect(getDigests().some((d) => `/research/${d.slug}` === s)).toBe(true);
  });

  it("the served page flags the Q8 deadline on the reader's clock, with no rebuild", () => {
    const q8 = getDigests().find((d) => d.slug === "children-and-the-law-online")!;
    const review = reviewFor(q8, "2026-12-20");
    expect(review.reviewBy).toBe("2027-01-19");
    expect(isOverdue(review.reviewBy, new Date("2027-01-19T12:00:00"))).toBe(false);
    expect(isOverdue(review.reviewBy, new Date("2027-01-20T09:00:00"))).toBe(true);
    // The static build (rendered "today") carries the client check beside every checked status.
    const html = renderToStaticMarkup(<DigestView digest={q8} today="2026-12-20" />);
    expect(html).toContain("Review due by");
    expect(html).not.toContain("data-overdue");
  });

  it("renders every hub topic brief in the fixed format, with no dead links and no held topic", async () => {
    const params = topicParams();
    expect(params.length).toBeGreaterThan(0);
    for (const { topic } of params) {
      expect(HELD_TOPICS.has(topic), topic).toBe(false);
      const html = renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic }) }));
      // A topic without an approved brief shows its main findings, never a placeholder summary (Astra round 6, S7).
      expect(html, topic).toMatch(/The short answer|Main findings/);
      for (const re of G2_HELD_TERMS) expect(re.test(html.replace(/<[^>]+>/g, " ")), `${topic}: ${re}`).toBe(false);
      expect(deadLinks(html), topic).toEqual([]);
    }
  });

  it("keeps held topics off the hub home and samples topic briefs in the gate", () => {
    const text = renderToStaticMarkup(<ResearchLibrary />).replace(/<[^>]+>/g, " ");
    for (const re of G2_HELD_TERMS) expect(re.test(text), String(re)).toBe(false);
    const samples = (config.dynamicSamples as Record<string, string[]>)["/research/topics/[topic]"];
    for (const s of samples) expect(topicParams().some((p) => `/research/topics/${p.topic}` === s), s).toBe(true);
  });
});

describe("hub figures", () => {
  it("draws a share of a group to scale, but never a change or a ratio", async () => {
    const { figureScale } = await import("../../lib/research/hub");
    expect(figureScale({ value: 42, unit: "%", of: "use chatbots for schoolwork" })).toBe(42);
    expect(figureScale({ value: 40, unit: "%", of: "less time taken" })).toBeNull();
    expect(figureScale({ value: 10, unit: "%", of: "higher odds per extra high-frequency activity" })).toBeNull();
    expect(figureScale({ value: 50, unit: "%", of: "higher depressive symptom scores" })).toBeNull();
    expect(figureScale({ value: 3, unit: "hours" })).toBeNull();
  });
});
