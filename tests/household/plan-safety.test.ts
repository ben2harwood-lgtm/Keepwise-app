/**
 * Astra B37 and B38 (26 Dec) on the household plan's own words: codes never wait for a check (J04-B3), Ben's landline
 * line comes before the bank's number and 159 (J04-B4), no one fixed order for every emergency (J04-B5), recovery steps
 * that never remove a method first (J04-B6), Windows local accounts (J04-B15) and no "easy to check" claims (J04-I7).
 * All behind the closed plan-safety group: closed, the plan reads exactly as before.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CALLBACK_RULE } from "../../components/free-tools/CallbackCard";
import { BANK, LANDLINE, SIGNED_999 } from "../../lib/free-tools/code-word-fixes";
import { PLAN_SAFETY as P } from "../../lib/household/plan-safety-copy";
import { buildPlan, type PlannedAction } from "../../lib/household/plan";
import { startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

const day = "2027-01-04";
function household(account: "microsoft" | "google" | "apple" = "microsoft"): HouseholdMap {
  const map = startMap({ adults: [], children: [], older: ["grandparent"] }, day);
  return updatePerson(map, "p2", { devices: ["landline", "iphone"], apps: ["banking"], account, recovery: "unsure", checksWith: "unsure" });
}
const actions = (map: HouseholdMap) => buildPlan(map, day).actions;
const find = (map: HouseholdMap, key: string) => actions(map).find(a => a.key === key) as PlannedAction;
const all = (map: HouseholdMap) => actions(map).flatMap(a => [a.why, ...a.steps]).join("\n");

beforeEach(() => { vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times"); });
afterEach(() => { vi.unstubAllEnvs(); });

describe("closed", () => {
  it("reads exactly as before", () => {
    const text = all(household());
    expect(text).toContain("an urgent request for money, codes or passwords waits until you have spoken to them");
    expect(text).toContain("hang up and call the number on the back of your card, or 159.");
    expect(text).toContain("Remove any that are out of date.");
    expect(text).not.toContain(P.pause);
    expect(text).not.toContain(LANDLINE);
  });
});

describe("open", () => {
  beforeEach(() => { vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,plan-safety"); });

  it("never lets a password or code wait for a check (J04-B3)", () => {
    const checks = find(household(), "checks:p2");
    expect(checks.steps).toContain(P.checksRule);
    expect(checks.steps).toContain(P.neverCodes);
    expect(all(household())).not.toMatch(/codes or passwords waits|money or codes, hang up/);
    expect(find(household(), "codeword").steps).toContain(CALLBACK_RULE);
  });

  it("puts Ben's landline line before the bank's number and 159, as plain text (J04-B4)", () => {
    const bank = find(household(), "bank:p2").steps;
    expect(bank.indexOf(P.bankHangUp)).toBeLessThan(bank.indexOf(LANDLINE));
    expect(bank.indexOf(LANDLINE)).toBeLessThan(bank.indexOf(BANK));
    expect(LANDLINE).toContain("at least 10 to 15 minutes");
    expect(bank.join(" ")).not.toMatch(/back of your card, or 159|tel:|<a /);
    expect(find(household(), "calls:p2").steps).toContain(LANDLINE);
    expect(find(household(), "practised:p2").steps).toContain(LANDLINE);
  });

  it("gives no single order for every emergency and doesn't ask for evidence first (J04-B5)", () => {
    const text = all(household());
    expect(text).not.toMatch(/first hour matters most|bank, accounts, evidence, report/);
    expect(find(household(), "firsthour").why).toBe(`${SIGNED_999} ${P.firstHour}`);
  });

  it("never removes a recovery method before a new one works (J04-B6)", () => {
    for (const account of ["microsoft", "google", "apple"] as const) {
      const steps = find(household(account), "recovery:p2").steps;
      expect(steps[0]).toBe(P.privately);
      expect(steps).toContain(P.replaceFirst);
      expect(steps.join(" ")).not.toMatch(/Remove any (that are out of date|you no longer recognise)/);
    }
    expect(find(household("google"), "recovery:p2").steps).toContain(P.notAdded);
  });

  it("doesn't say Windows always uses a Microsoft account, or that a code word makes a fake easy to check (J04-B15, J04-I7)", () => {
    const map = updatePerson(household(), "p2", { account: "unsure" });
    expect(find(map, "account:p2").steps[0]).toContain(P.whichAccount);
    const text = all(household());
    expect(text).not.toMatch(/Windows uses a Microsoft account|easy to check|Most scams push for speed/);
    expect(find(household(), "calls:p2").why).toContain(P.pause);
  });
});
