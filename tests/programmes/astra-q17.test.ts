/**
 * Astra Q17 (28 Dec): programme callbacks after Ben's signed landline line (J01-8), the travel programme's Northern
 * Ireland number (J01-11), and the household plan's account and broadband lines with plan-safety closed (J01-9, J01-10).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROGRAMME_LANDLINE as LANDLINE } from "../../lib/programmes/catalogue";
import { buildPlan } from "../../lib/household/plan";
import { startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { NI_101, PROGRAMMES, type ProgrammeId } from "../../lib/programmes/catalogue";
import { context } from "../../lib/programmes/state";

const today = "2026-12-28";
const family = (): HouseholdMap => {
  let map = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, today);
  map = updatePerson(map, "p3", { devices: ["iphone"] });
  map = updatePerson(map, "p4", { devices: ["landline", "ipad"] });
  return { ...map, marks: {} };
};
const steps = (id: ProgrammeId, who: string, pick?: string, viewer: string | null = null) =>
  PROGRAMMES[id].steps(context(family(), { who: who as never, pick }, viewer as never));
/** Every programme step a callback can appear in: new device for each person, and both relative versions. */
const callbackSteps = () => [
  ...["p1", "p2", "p3", "p4"].flatMap((who) => steps("new-device", who, "iphone")),
  ...steps("relative-online", "p4"),
  ...steps("relative-online", "p4", undefined, "p4"),
];
const CALLBACK = /call(ing)? back|calling a number you already trust/i;

afterEach(() => { vi.unstubAllEnvs(); });

describe("J01-8: every programme callback comes after Ben's signed landline line", () => {
  it("open: the landline line, word for word from its shared source, comes straight before each callback", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "programme-landline");
    let seen = 0;
    for (const step of callbackSteps()) {
      expect(step.why).not.toMatch(CALLBACK);
      step.steps.forEach((line, i) => {
        if (!CALLBACK.test(line) || line.startsWith("Ask")) return;
        seen += 1;
        expect(step.steps[i - 1]).toBe(LANDLINE);
      });
    }
    expect(seen).toBeGreaterThanOrEqual(6);
    expect(steps("relative-online", "p4").find((s) => s.id === "numbers")!.steps.filter((l) => l.includes("landline"))).toEqual([LANDLINE]);
  });

  it("closed: no callback instruction shows, and the reasons don't tell anyone to call back", () => {
    for (const step of callbackSteps()) {
      expect(step.why).not.toMatch(CALLBACK);
      expect(step.why).not.toContain("check on a number you already have");
      for (const line of step.steps) if (!line.startsWith("Ask")) expect(line).not.toMatch(CALLBACK);
    }
    // Roll-44 Q06 J01-6: with no callback shown, the old "only phone" precaution is gone too (no landline line at all).
    expect(steps("relative-online", "p4").flatMap((s) => s.steps).join(" ")).not.toMatch(/landline/i);
    expect(steps("relative-online", "p4", undefined, "p4").flatMap((s) => s.steps).join(" ")).not.toMatch(/landline/i);
  });

  it("never puts the wait before a 999 line", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "programme-landline");
    for (const step of callbackSteps()) {
      const at = step.steps.indexOf(LANDLINE);
      if (at >= 0) expect(step.steps.slice(at).join(" ")).not.toContain("999");
    }
  });
});

describe("J01-11: the travel programme gives Northern Ireland's alternative number", () => {
  const plan = () => steps("travel", "home").find((s) => s.id === "plan")!.steps;
  it("open: shared words item 4 word for word, straight after the 999 line", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "travel-ni");
    expect(NI_101).toBe("In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.");
    expect(plan()[0]).toMatch(/^Child missing\? Call 999 now/);
    expect(plan()[1]).toBe(NI_101);
  });
  it("closed: no 101 without the exception (roll-44 Q06 J01-7)", () => {
    expect(plan()).not.toContain(NI_101);
    expect(plan()[0]).toMatch(/^Child missing\? Call 999 now/);
    expect(plan().join(" ")).not.toContain("101");
  });
});

describe("J01-9, J01-10: the household plan assumes no account and promises no coverage, open or closed", () => {
  const map = (): HouseholdMap => {
    const base = updatePerson(family(), "p1", { account: "unsure", devices: ["windows", "iphone"] });
    return { ...base, shared: ["router"] };
  };
  const action = (key: string) => buildPlan(map(), today).actions.find((a) => a.key === key)!;
  for (const open of [false, true]) it(open ? "open" : "closed", () => {
    if (open) vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "plan-safety");
    const account = action("account:p1").steps.join(" ");
    expect(account).not.toMatch(/Microsoft account|Apple Account|Google Account/);
    if (open) expect(account).toBe("Check which account and controls this device actually uses.");
    else expect(account).toBe("");
    expect(action("router").why).not.toMatch(/every device/);
  });
});
