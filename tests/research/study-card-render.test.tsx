import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const STUDY = "vanluydt-2026-full-vs-partial-phone-bans";
const approval = { on: true };

// Public pages show approved records only, and they read the slim register (lib/trust/claims-slim.generated.json, PR 383).
// Approve this one study there, so the card's layout can be checked. With approval off, the real (pending) register shape is kept.
const slimMock = async (importOriginal: () => Promise<unknown>) => {
  const real: any = await importOriginal();
  // Off: this study's lines wait for Ben, whatever the register says now.
  if (!approval.on) {
    const { sources } = await import("../../content/research/library/wellbeing.json");
    const headline = (sources as any[]).find((s) => s.id === STUDY).headline;
    const claims = (real.claims ?? real.default?.claims ?? []).map((c: any) => c.wording === headline ? { ...c, status: "pending-ben" } : c);
    return { ...real, claims, default: { ...(real.default ?? real), claims } };
  }
  const { sources } = await import("../../content/research/library/wellbeing.json");
  const approved = (sources as any[])
    .filter((s) => s.id === STUDY)
    .map((s) => ({
      wording: s.headline,
      lines: [...s.claims.flatMap((c: any) => ("certaintyWhy" in c ? [c.statement, c.certaintyWhy] : [c.statement])), ...s.caveats],
      sources: ["content/research/library/wellbeing.json"],
      surfaces: ["/research"],
      status: "approved",
    }));
  const claims = [...(real.claims ?? real.default?.claims ?? []), ...approved];
  return { ...real, claims, default: { ...(real.default ?? real), claims } };
};

async function topicHtml() {
  const { default: TopicRoute } = await import("../../app/research/topics/[topic]/page");
  return renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic: "phones-in-schools" }) }));
}

// vi.doMock after resetModules, so each test reads the register fresh (a vi.mock factory result is cached for the file).
beforeEach(() => {
  vi.resetModules();
  vi.doMock("../../lib/trust/claims-slim.generated.json", slimMock);
});

it("shows all three Dutch phone-ban findings on the study card before the expandable limits", async () => {
  approval.on = true;
  const html = await topicHtml();
  const card = html.split(`<article id="study-${STUDY}"`)[1]?.split(/<details|<\/article>/)[0];
  expect(card).toContain("similar wellbeing and bullying");
  expect(card).toContain("felt less connected to teachers");
  expect(card).toContain("Girls at schools with full bans reported a weaker sense of belonging at school.");
});

it("keeps the same study off the page while its wording is unapproved", async () => {
  approval.on = false;
  const html = await topicHtml();
  expect(html).not.toContain(`id="study-${STUDY}"`);
  expect(html).not.toContain("felt less connected to teachers");
});
