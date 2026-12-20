import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ResearchLibrary from "../../app/research/page";
import TopicRoute from "../../app/research/topics/[topic]/page";
import { HubSearch } from "../../components/research/HubSearch";
import { StudyCard } from "../../components/research/StudyCard";
import { EvidenceChart } from "../../components/research/EvidenceChart";
import { sources } from "../../content/research/library/ai.json";
import { sources as digestSources } from "../../content/research/sources.json";
import { getLibrarySources, getSources, type Source } from "../../lib/research/library";
import { certaintyMix, evidenceMap, topicStudies } from "../../lib/research/hub";

// Capture the actual client props. Empty search markup alone cannot show what was sent.
vi.mock("../../components/research/HubSearch", () => ({ HubSearch: vi.fn(() => null) }));

type Fig = { value: number; unit: string; of?: string; caption?: string };
function caption(f: Fig) {
  const v = f.value.toLocaleString("en-GB");
  const n = f.unit === "%" ? `${v}%` : f.unit === "x" ? `${v}x` : f.unit === "per-cent-points" ? `${v} points` : `${v} ${f.unit}`;
  return f.caption ?? `${n} ${f.of ?? ""}`.trim();
}

vi.mock("../../content/claims/register.json", async () => {
  const { sources } = await import("../../content/research/library/ai.json");
  const claims = sources.slice(0, 3).map((s, i) => ({
    wording: s.headline,
    lines: [...s.claims.flatMap((c) => "certaintyWhy" in c ? [c.statement, c.certaintyWhy] : [c.statement]), ...s.caveats,
      // The sentence printed beside each big number is approved like any other line (Astra round 5, R1).
      ...s.claims.flatMap((c) => "figure" in c && c.figure ? [caption(c.figure as Fig)] : []),
      // So are the check line and what the reviewer read (Astra round 6, B5).
      "One check by an AI reviewer. No human source check is recorded.", "The AI reviewer read the abstract only.",
      "The AI reviewer read the summary page only.", "The AI reviewer checked the figures in the full report."],
    sources: ["content/research/library/ai.json"],
    // An approval covers the hub and each topic page the study shows on, never "/research" alone.
    surfaces: ["/research", ...(s.topics ?? []).map((t) => `/research/topics/${t}`)],
    status: i === 2 ? "pending-ben" : "approved",
    // Only Ben's dated decision counts at display time (Astra round 6, B5).
    approvedBy: "Ben", approvedOn: "2026-12-01",
  }));
  return { claims, default: { claims } };
});

const [first, second, pending] = sources as unknown as Source[];
const topic = pending.topics![0];

it("sends only approved studies to search and counts them alongside the older sources", () => {
  const html = renderToStaticMarkup(<ResearchLibrary />);
  const { items } = vi.mocked(HubSearch).mock.calls[0][0];
  expect(items.some((i) => i.href === "/research/topics/gaming")).toBe(false);
  expect(items.filter((i) => i.href.includes("#study-")).map((i) => i.title).sort())
    .toEqual([first.headline, second.headline].sort());
  expect(getLibrarySources().map((s) => s.id)).toEqual([first.id, second.id]);
  expect(getSources()).toHaveLength(digestSources.length + 2);
  expect(html).toContain(`Studies and sources</dt><dd>${digestSources.length + 2}</dd>`);
  expect(evidenceMap()).toEqual(evidenceMap([first, second]));
});

it("excludes pending findings from the topic brief, study count and chart", async () => {
  const html = renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic }) }));
  expect(html).toContain("2 studies in the library");
  expect(html).toContain(`id="study-${first.id}"`);
  expect(html).toContain("Studies on this topic by year");
  expect(html).not.toContain(pending.headline);
  expect(html).not.toContain(pending.id);
});

it("keeps empty topic URLs usable without listing them as available research", async () => {
  const home = renderToStaticMarkup(<ResearchLibrary />);
  expect(home).not.toContain('href="/research/topics/gaming"');
  const html = renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic: "gaming" }) }));
  expect(html).toContain("No approved studies to show yet.");
  expect(html).not.toContain('id="study-');
  expect(html).not.toContain("studies in the library");
});

it("rejects a pending source even when passed directly to cards, charts or counts", () => {
  expect(renderToStaticMarkup(<StudyCard source={pending} />)).toBe("");
  expect(renderToStaticMarkup(<EvidenceChart studies={[first, pending]} />)).toBe("");
  expect(topicStudies(topic, [pending])).toEqual([]);
  expect(certaintyMix([pending])).toEqual({ strong: 0, mixed: 0, limited: 0 });
  expect(evidenceMap([pending])).toEqual(evidenceMap([]));
});

it("requires exact approval for each line, including the reason for certainty", () => {
  const claim = first.claims[0];
  for (const source of [
    { ...first, headline: first.headline + "!" },
    { ...first, caveats: [...first.caveats!, "Unregistered limit"] },
    { ...first, claims: [claim, pending.claims[0]] },
    { ...first, claims: [{ ...claim, certaintyWhy: "Unregistered reason" }] },
    { ...first, claims: [] },
  ]) expect(renderToStaticMarkup(<StudyCard source={source} />)).toBe("");
});
