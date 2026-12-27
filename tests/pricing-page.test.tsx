import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PricingPage from "../app/pricing/page";
import register from "../content/claims/register.json";
import { availability } from "../components/marketing/product";
import { getConversations, getCourses } from "../lib/member/content";
import { offer, wholeOffer } from "../lib/offer";
import { buyerNeeds, wholeOfferToday } from "../lib/pricing-page";
import { fitsPerson, PROGRAMME_IDS, PROGRAMMES } from "../lib/programmes/catalogue";
import { CHECK_IN_DAYS } from "../lib/household/plan";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { slimClaim } from "../scripts/generate-claims-slim.mjs";

const { SELLER, state } = vi.hoisted(() => ({
  SELLER: "Fixture Seller Ltd, registered in Scotland under company number TEST0001. Registered office: 2 Example Lane.",
  state: { canSell: true, shared: false },
}));
vi.mock("../lib/access", () => ({ getCurrentUser: async () => null }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => state.canSell, sellerDisclosure: SELLER }));
vi.mock("../lib/sync/switch", async original => ({ ...await original<typeof import("../lib/sync/switch")>(), syncDisclosed: () => state.shared }));

const OWNER = "Pricing page: the whole membership";
// These are signed off for other pages already, and need sign-off for /pricing too.
const elsewhere = [offer.isnt, ...buyerNeeds];
const rows = register.claims.filter(c => c.owner === OWNER || elsewhere.includes(c.wording))
  .map(c => c.owner === OWNER ? c : { ...c, surfaces: [...c.surfaces, "/pricing"] });
const ids = new Set(rows.map(c => c.id));
const original = claims.slice();
const nodes = (html: string) => html.split(/<[^>]+>/).map(t => t.replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()).filter(Boolean);
const text = (html: string) => nodes(html).join(" ");
const page = async () => renderToStaticMarkup(await PricingPage());

/** The generated file holds approved claims only. Start from none of ours, then sign off all but one. */
function signOff(except?: string) {
  claims.splice(0, claims.length, ...original.filter(c => !ids.has(c.id)), ...rows.filter(c => c.id !== except)
    .map(c => slimClaim({ ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-26" }) as typeof claims[number]));
}
beforeEach(() => {
  Object.assign(state, { canSell: true, shared: false });
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
});
afterEach(() => { claims.splice(0, claims.length, ...original); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const hidden = wholeOffer.member.filter(line => availability[line.needs].status !== "now");
const setUp = wholeOffer.member.find(line => line.needs === "pack")!;

describe("the whole membership on /pricing", () => {
  it("keeps today's page until every line it would show is signed off", async () => {
    const shown = rows.filter(c => !hidden.some(line => line.what === c.wording));
    expect(shown.length).toBe(25);
    for (const { id } of shown) {
      signOff(id);
      expect(wholeOfferToday(), id).toBeNull();
    }
    const t = text(await page());
    expect(t).toContain("Choose a plan for your household");
    for (const line of offer.youGet) expect(t).toContain(line);
    expect(t).not.toContain(wholeOffer.member[0].what);
    for (const line of elsewhere) {
      const { id } = rows.find(c => c.wording === line)!;
      signOff(id);
      claims.push(...original.filter(c => c.id === id));
      expect(wholeOfferToday(), `${id} signed off for other pages only`).toBeNull();
    }
    signOff();
    expect(wholeOfferToday()).not.toBeNull();
  });

  it.each(["", "1"])("adds no sentence that skipped the check (PRICING_COMPARISON=%s)", async (compare) => {
    vi.stubEnv("PRICING_COMPARISON", compare);
    claims.splice(0, claims.length, ...original.filter(c => !ids.has(c.id)));
    const before = text(await page());
    signOff();
    const checked = rows.flatMap(c => [c.wording, ...("lines" in c ? c.lines as string[] : [])]);
    const added = nodes(await page()).filter(node => !before.includes(node) && node !== "·");
    expect(added.length).toBeGreaterThan(25);
    expect(added.filter(node => !checked.includes(node))).toEqual([]);
  });

  it("puts what is free beside what membership adds, with the money terms unchanged", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-31T15:00:00Z"), toFake: ["Date"] });
    try {
      const terms = (html: string) => {
        const card = html.split("data-offer")[1];
        return card.slice(card.indexOf("Yearly plan."), card.indexOf("data-buy-box"));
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
      expect(html.match(/<h1/g)).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("puts the limits right under the price, and the seller above the buy buttons", async () => {
    for (const compare of ["", "1"]) for (const signed of [true, false]) {
      vi.stubEnv("PRICING_COMPARISON", compare);
      signOff(signed ? undefined : "CLM-435-001");
      const member = text((await page()).split("<article")[2]);
      const beforeBenefits = member.split(signed ? wholeOffer.memberIntro : offer.youGet[1])[0];
      if (signed) expect(beforeBenefits).toContain(wholeOffer.oneAdult);
      for (const line of buyerNeeds) {
        expect(beforeBenefits).toContain(line);
        expect(member.split(line)).toHaveLength(2);
      }
      const beforeBuying = member.split("Choose Family at")[0];
      expect(beforeBuying).toContain(`Seller: ${SELLER}`);
      if (signed) expect(beforeBuying).toContain(offer.isnt);
    }
    state.canSell = false;
    signOff();
    expect(wholeOfferToday()).toBeNull();
    expect(text(await page())).not.toContain("Seller:");
  });

  it("offers nothing whose page or approval is closed", async () => {
    signOff();
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    expect(wholeOfferToday()!.member.map(line => line.name)).not.toContain("Your family dashboard");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
    expect(wholeOfferToday()!.member.map(line => line.name)).toContain("Your family dashboard");
    const pack = availability.pack as { status: string };
    pack.status = "planned";
    try {
      expect(text(await page())).toContain(wholeOffer.title);
      expect(text(await page())).not.toMatch(/a printable pack|print a pack/i);
      signOff("CLM-435-001");
      expect(text(await page())).toContain("Choose a plan for your household");
      expect(text(await page())).not.toMatch(/a printable pack|print a pack/i);
    } finally { pack.status = "now"; }
    signOff("CLM-435-001");
    expect(text(await page())).toMatch(/a printable pack/i);
  });

  it("shows the way to help near the top and under the buy buttons", async () => {
    signOff();
    const html = await page();
    const top = html.slice(html.indexOf("<main"), html.indexOf("<article"));
    const box = html.split("data-buy-box")[1].split("</article>")[0];
    for (const part of [top, box]) {
      expect(text(part)).toContain(wholeOffer.helpLead);
      expect(part).toContain('href="/emergency"');
      expect(part).toContain('href="/first-hour"');
    }
    expect(box).not.toContain("ceop.police.uk");
    signOff("CLM-435-001");
    expect((await page()).split("data-buy-box")[1]).toContain("ceop.police.uk");
  });

  it("keeps the older words while Family Plus is on sale, and once adults can share a plan", async () => {
    signOff();
    expect(text(await page())).toContain(wholeOffer.title);
    vi.stubEnv("PLUS_ON_SALE", "1");
    expect(text(await page())).not.toContain(wholeOffer.title);
    vi.stubEnv("PLUS_ON_SALE", "");
    state.shared = true;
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
    const fits = (id: typeof PROGRAMME_IDS[number], person: object) => fitsPerson(PROGRAMMES[id], person as Parameters<typeof fitsPerson>[1]);
    const bands = ["5-10", "11-12", "13-15", "16-18"] as const;
    expect(bands.filter(ageBand => fits("secondary-school", { role: "child", ageBand }))).toEqual(["5-10", "11-12"]);
    expect([fits("new-console", { role: "child" }), fits("new-console", { role: "adult" })]).toEqual([true, false]);
    expect([fits("relative-online", { role: "older" }), fits("relative-online", { role: "adult" }), fits("relative-online", { role: "child" })]).toEqual([true, true, false]);
    expect(setUp.name).toBe("First-phone set-up and pack");
    expect(CHECK_IN_DAYS).toBe(91);
  });
});
