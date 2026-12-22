import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import TopicRoute from "../../app/research/topics/[topic]/page";
import { StudyCard } from "../../components/research/StudyCard";
import { getSource } from "../../lib/research/library";

// The hub shows approved studies only. Approve every library record here so these layout rules can be checked.
vi.mock("../../lib/trust/claims-slim.generated.json", async () => {
  const shelves = ["ai", "money", "parenting", "rules", "safety", "screens", "social", "wellbeing"];
  const files = await Promise.all(shelves.map((f) => import(`../../content/research/library/${f}.json`)));
  const claims = files.flatMap((m) => (m.sources ?? m.default.sources) as any[]).filter((s) => s.headline).map((s) => ({
    wording: s.headline,
    lines: [...s.claims.flatMap((c: any) => c.certaintyWhy ? [c.statement, c.certaintyWhy] : [c.statement]), ...(s.caveats ?? []),
      ...(s.keepwiseSuggestion ? [s.keepwiseSuggestion] : [])],
    sources: ["content/research/library"], surfaces: ["/research"], status: "approved",
  }));
  return { claims, default: { claims } };
});

describe("KeepWise suggestions on research pages", () => {
  it.each([
    ["ai-and-future-skills", "zhai-2024-over-reliance-ai-dialogue"],
    ["ai-chatbots", "maheux-2026-youth-chatbot-conversations"],
    ["ai-chatbots", "kurian-2025-empathy-gap"],
    ["ai-in-schoolwork", "tao-2026-genai-school-risks"],
  ])("keeps family advice out of the findings on %s for %s", async (topic, id) => {
    const source = getSource(id)!;
    expect(source.headline).not.toMatch(/Ask your child|Try asking/i);
    expect(source.keepwiseSuggestion).toBeTruthy();
    const html = renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic }) }));
    const [summaryAndChart, studies] = html.split('<section id="studies"');
    expect(summaryAndChart).not.toContain(source.keepwiseSuggestion);
    expect(studies).toContain("KeepWise suggestion");
    expect(studies).toContain(source.keepwiseSuggestion);
  });

  it("shows the Guess relative increase without a share bar", () => {
    const html = renderToStaticMarkup(<StudyCard source={getSource("guess-2020-media-literacy-tips")!} />);
    expect(html).toContain("26.5%");
    expect(html).not.toContain("of a full bar");
  });
});
