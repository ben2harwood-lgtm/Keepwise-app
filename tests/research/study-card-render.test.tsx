import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import TopicRoute from "../../app/research/topics/[topic]/page";

// Public pages show approved records only. Approve this one study here so the card's layout can be checked.
vi.mock("../../content/claims/register.json", async () => {
  const { sources } = await import("../../content/research/library/wellbeing.json");
  const claims = (sources as any[])
    .filter((s) => s.id === "vanluydt-2026-full-vs-partial-phone-bans")
    .map((s) => ({
      wording: s.headline,
      lines: [...s.claims.flatMap((c: any) => ("certaintyWhy" in c ? [c.statement, c.certaintyWhy] : [c.statement])), ...s.caveats],
      sources: ["content/research/library/wellbeing.json"],
      surfaces: ["/research"],
      status: "approved",
    }));
  return { claims, default: { claims } };
});

it("shows all three Dutch phone-ban findings on the study card before the expandable limits", async () => {
  const html = renderToStaticMarkup(await TopicRoute({ params: Promise.resolve({ topic: "phones-in-schools" }) }));
  const card = html.split('<article id="study-vanluydt-2026-full-vs-partial-phone-bans"')[1]?.split(/<details|<\/article>/)[0];
  expect(card).toContain("similar wellbeing and bullying");
  expect(card).toContain("felt less connected to teachers");
  expect(card).toContain("Girls at schools with full bans reported a weaker sense of belonging at school.");
});
