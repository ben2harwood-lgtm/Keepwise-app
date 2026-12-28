/**
 * Astra roll-44 Q06 (28 Dec) on the programmes: both bank-call rules use the shared landline line before calling the bank
 * back, the travel callback is limited to messages, and no landline line other than the shared one is left (J01-6).
 * Northern Ireland's exception and 101 show together, never 101 alone (J01-7).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MISSING_CHILD, NEW_NUMBER, NI_101, PROGRAMMES, PROGRAMME_IDS, PROGRAMME_LANDLINE, type ProgrammeId } from "../../lib/programmes/catalogue";
import { context } from "../../lib/programmes/state";
import { startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

const today = "2026-12-28";
const family = (): HouseholdMap => {
  let map = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, today);
  map = updatePerson(map, "p3", { devices: ["iphone"] });
  map = updatePerson(map, "p4", { devices: ["landline", "ipad"] });
  return { ...map, marks: {} };
};
const steps = (id: ProgrammeId, who: string, pick?: string, viewer: string | null = null) =>
  PROGRAMMES[id].steps(context(family(), { who: who as never, pick }, viewer as never));
const bankRules = () => [steps("relative-online", "p4"), steps("relative-online", "p4", undefined, "p4")]
  .map((all) => all.find((s) => s.id === "bank-rule")!.steps);
/** Every line of every programme, for every person and choice. */
const everyLine = () => PROGRAMME_IDS.flatMap((id) => ["home", "p1", "p2", "p3", "p4"].flatMap((who) =>
  ["iphone", undefined].flatMap((pick) => steps(id, who, pick).concat(steps(id, who, pick, who)).flatMap((s) => [s.why, ...s.steps]))));
const travelPlan = () => steps("travel", "home").find((s) => s.id === "plan")!.steps;

afterEach(() => { vi.unstubAllEnvs(); });

describe("J01-6: no callback leaves a landline risk", () => {
  it("open: both bank rules hang up, then the shared landline line, then the bank's number", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "programme-landline");
    for (const rule of bankRules()) {
      const at = rule.indexOf("If a call says it’s the bank, hang up.");
      expect(rule.slice(at + 1, at + 3)).toEqual([PROGRAMME_LANDLINE,
        "Then call the number on the back of the card, or dial 159 yourself if your bank takes part. Your provider may charge for 159."]);
    }
  });

  it("closed: the bank rules only say hang up, with no instruction to call the bank back", () => {
    for (const rule of bankRules()) {
      expect(rule).toContain("If a call says it’s the bank, hang up.");
      expect(rule.join(" ")).not.toMatch(/call the number|159|landline|different phone/);
    }
  });

  it("every landline mention, open or closed, is the shared landline line, word for word", () => {
    for (const open of [false, true]) {
      if (open) vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "programme-landline,travel-message,travel-ni");
      for (const line of everyLine()) {
        if (/landline they rang|only phone|different phone/i.test(line)) expect(line).toBe(PROGRAMME_LANDLINE);
        if (/landline/i.test(line) && line !== PROGRAMME_LANDLINE) expect(line).not.toMatch(/ring|call|wait/i);
      }
    }
    expect(PROGRAMME_LANDLINE).toContain("someone else whose voice you know");
  });

  it("open: the travel callback is only for a message, never a call", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "travel-message");
    expect(NEW_NUMBER()).toBe("A text or WhatsApp message from a “new number” asks for money? Don’t use that number to check. Call the person’s saved number or someone else you trust before sending anything.");
    expect(travelPlan()).toContain(NEW_NUMBER());
  });

  it("closed: the travel line keeps its warning and tells nobody to call", () => {
    expect(NEW_NUMBER()).toBe("A “new number” asks for money? Don’t use that number to check.");
    expect(travelPlan()).toContain(NEW_NUMBER());
    expect(travelPlan().join(" ")).not.toContain("saved number");
  });
});

describe("J01-7: 101 never shows without Northern Ireland's exception", () => {
  it("open: the 999 line first, then 101's exception straight after it", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "travel-ni");
    const plan = travelPlan();
    expect(plan.slice(0, 2)).toEqual(MISSING_CHILD());
    expect(plan[0]).toMatch(/^Child missing\? Call 999 now .* Otherwise call 101 now\./);
    expect(plan[1]).toBe(NI_101);
  });

  it("closed: the 999 line stays first, with no 101 and no exception", () => {
    const plan = travelPlan();
    expect(plan[0]).toBe("Child missing? Call 999 now if they’re a young child, may be in danger, or you’re not sure. You don’t have to wait 24 hours. Abroad, use the local emergency number.");
    expect(plan).not.toContain(NI_101);
  });

  it("anywhere in the programmes, open or closed, a 101 has 028 9065 0222 beside it", () => {
    for (const open of [false, true]) {
      if (open) vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "programme-landline,travel-message,travel-ni");
      const all = PROGRAMME_IDS.flatMap((id) => ["home", "p1", "p2", "p3", "p4"].flatMap((who) => steps(id, who, "iphone")));
      for (const step of all) {
        const at = step.steps.findIndex((line) => /\b101\b/.test(line) && line !== NI_101);
        if (at >= 0) expect(step.steps[at + 1]).toBe(NI_101);
      }
    }
  });
});
