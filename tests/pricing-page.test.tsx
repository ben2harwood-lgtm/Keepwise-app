import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PricingPage from "../app/pricing/page";
import register from "../content/claims/register.json";
import { availability } from "../components/marketing/product";
import { getConversations, getCourses } from "../lib/member/content";
import { comparison, offer, wholeOffer } from "../lib/offer";
import { wholeOfferToday } from "../lib/pricing-page";
import { PROGRAMME_IDS } from "../lib/programmes/catalogue";
import { CHECK_IN_DAYS } from "../lib/household/plan";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { slimClaim } from "../scripts/generate-claims-slim.mjs";

vi.mock("../lib/access", () => ({ getCurrentUser: async () => null }));
const OWNER = "Pricing page: the whole membership";
// CLM-003 is on the home page already, and needs sign-off for /pricing too.
const rows = register.claims.filter(c => c.owner === OWNER || c.id === "CLM-003")
  .map(c => c.id === "CLM-003" ? { ...c, surfaces: ["/", "/pricing"] } : c);
const ids = new Set(rows.map(c => c.id));
const original = claims.slice();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const page = async () => renderToStaticMarkup(await PricingPage());

/** The generated file holds approved claims only. Start from none of ours, then sign off all but one. */
function signOff(except?: string) {
  claims.splice(0, claims.length, ...original.filter(c => !ids.has(c.id)), ...rows.filter(c => c.id !== except)
    .map(c => slimClaim({ ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-26" }) as typeof claims[number]));
}
beforeEach(() => vi.stubEnv("KEEPWISE_RELEASE", "r1"));
afterEach(() => { claims.splice(0, claims.length, ...original); vi.unstubAllEnvs(); });

const hidden = wholeOffer.member.filter(line => availability[line.needs].status !== "now");

describe("the whole membership on /pricing", () => {
  it("keeps today's page until every line it would show is signed off", async () => {
    const shown = rows.filter(c => !hidden.some(line => line.what === c.wording));
    expect(shown.length).toBeGreaterThan(15);
    for (const { id } of shown) {
      signOff(id);
      expect(wholeOfferToday(), id).toBeNull();
    }
    const t = text(await page());
    expect(t).toContain("Choose a plan for your household");
    for (const line of offer.youGet) expect(t).toContain(line);
    expect(t).not.toContain(wholeOffer.member[0].what);
    signOff("CLM-003");
    claims.push(...original.filter(c => c.id === "CLM-003").map(c => ({ ...c, surfaces: ["/"] })));
    expect(wholeOfferToday(), "CLM-003 signed off for the home page only").toBeNull();
    signOff();
    expect(wholeOfferToday()).not.toBeNull();
  });

  it("puts what is free beside what membership adds, with the money terms unchanged", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-31T15:00:00Z"), toFake: ["Date"] });
    try {
      const terms = (html: string) => {
        const card = html.split("data-offer")[1];
        return card.slice(card.indexOf("Yearly plan."), card.indexOf("</article>"));
      };
      claims.splice(0, claims.length, ...original.filter(c => c.owner !== OWNER));
      const before = terms(await page());
      signOff();
      const html = await page();
      expect(before).toContain("unless you cancel");
      expect(terms(html)).toBe(before);
      const [free, member] = html.split("<article").slice(1).map(card => text(card.split("</article>")[0]));
      for (const { what } of wholeOffer.free) expect(free).toContain(what);
      expect(free).not.toMatch(/£/);
      for (const line of wholeOffer.member) {
        if (hidden.includes(line)) expect(text(html)).not.toContain(line.what);
        else expect(member).toContain(line.what);
      }
      expect(member).toContain(offer.youGet[2]);
      expect(member).not.toContain(offer.youGet[0]);
      const beforeBuying = member.split("Choose Family at")[0];
      for (const limit of [wholeOffer.oneAdult, offer.isnt]) expect(beforeBuying).toContain(limit);
      expect(html.match(/<h1/g)).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("keeps the older words while Family Plus is on sale, and the guided set-up in the comparison", async () => {
    signOff();
    vi.stubEnv("PRICING_COMPARISON", "1");
    expect(text(await page())).toContain(comparison.guided);
    expect(text(await page())).toContain(wholeOffer.title);
    vi.stubEnv("PLUS_ON_SALE", "1");
    expect(text(await page())).not.toContain(wholeOffer.title);
  });

  it("promises nothing that is closed", async () => {
    signOff();
    expect(hidden.map(line => line.name)).toEqual(["Family updates"]);
    expect(text(await page())).not.toMatch(/scam checker|check a message|family course|academy|Family Plus|planned|coming soon|device checks?/i);
  });

  it("counts match what members can open", () => {
    expect(wholeOffer.member.find(line => line.needs === "parentCourses")!.name).toBe(`${getCourses().length} parent courses`);
    expect(getCourses().every(course => course.lessons.length === 3 && course.lessons.every(lesson => lesson.output))).toBe(true);
    expect(wholeOffer.member.find(line => line.needs === "practice")!.name).toBe(`${getConversations().length} conversations to practise`);
    expect(PROGRAMME_IDS).toEqual(["new-device", "first-ai-app", "secondary-school", "relative-online", "travel", "new-console"]);
    expect(CHECK_IN_DAYS).toBe(91);
  });
});
