/**
 * Astra B37 and B38 (26 Dec) on the household plan's own words: codes never wait for a check (J04-B3), Ben's landline
 * line comes before the bank's number and 159 (J04-B4), no one fixed order for every emergency (J04-B5), recovery steps
 * that never remove a method first (J04-B6), Windows local accounts (J04-B15) and no "easy to check" claims (J04-I7).
 * All behind the closed plan-safety group: closed, the plan reads exactly as before.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CALLBACK_RULE } from "../../components/free-tools/CallbackCard";
import { BANK, LANDLINE, PLAN_LANDLINE, SIGNED_999 } from "../../lib/free-tools/code-word-fixes";
import { PLAN_SAFETY as P } from "../../lib/household/plan-safety-copy";
import { allActions, buildPlan, type PlannedAction } from "../../lib/household/plan";
import { markDone, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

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
  it("shows no pending words, and none of the unsafe old steps (Astra R40 J01-11)", () => {
    for (const account of ["microsoft", "google", "apple"] as const) {
      const text = all(household(account));
      // Codes or passwords never wait for a check; no immediate callback on a line that may still be connected; nothing
      // removed before a replacement works.
      expect(text).not.toMatch(/codes or passwords waits|back of your card, or 159|money or codes, hang up|Remove any/);
      expect(text).not.toMatch(/hang up and call (them )?back|Call back on a number/);
      for (const line of Object.values(P)) expect(text).not.toContain(line);
      expect(text).not.toContain(LANDLINE);
      expect(text).not.toContain(PLAN_LANDLINE);
      expect(text).not.toContain(CALLBACK_RULE);
    }
    // What stays: the parts that were never unsafe, as before.
    expect(find(household(), "bank:p2").steps).toEqual(["Your bank or the police will never ask you to move money to a “safe account”.", "Keep the first-hour steps somewhere you’ll find them."]);
    // Google's out-of-date "choose Security" path is left out too (R40 J01-12).
    expect(find(household("google"), "recovery:p2").steps).toEqual(["Check the recovery phone and recovery email. Each should still be in use."]);
    expect(find(household(), "checks:p2").steps).toHaveLength(2);
  });

  it("keeps every action's version, so nothing comes back until the corrections open (Astra R40 J01-13)", () => {
    for (const key of ["bank:p2", "practised:p2", "calls:p2", "firsthour:p2", "codeword", "firsthour"]) expect(find(household(), key).v).toBe(1);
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
    expect(bank.indexOf(P.bankHangUp)).toBeLessThan(bank.indexOf(PLAN_LANDLINE));
    expect(bank.indexOf(PLAN_LANDLINE)).toBeLessThan(bank.indexOf(BANK));
    // Shared words block A, SETTLED round 2: the short line only, never the full one on the plan.
    expect(PLAN_LANDLINE).toBe("If they rang your landline, use a different phone line. If you can't, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999.");
    expect(all(household())).not.toContain(LANDLINE);
    expect(bank.join(" ")).not.toMatch(/back of your card, or 159|tel:|<a /);
    expect(find(household(), "calls:p2").steps).toContain(PLAN_LANDLINE);
    expect(find(household(), "practised:p2").steps).toContain(PLAN_LANDLINE);
  });

  it("gives no single order for every emergency and doesn't ask for evidence first (J04-B5)", () => {
    const text = all(household());
    expect(text).not.toMatch(/first hour matters most|bank, accounts, evidence, report/);
    // Astra R39 J01-1 (W2.11): the 999 line, then the shared abuse question, then the bank line's continuation.
    expect(find(household(), "firsthour").why).toBe(`${SIGNED_999} ${P.watched} ${P.firstHour}`);
    expect(P.firstHour).toBe("Otherwise, if money or bank details may be at risk, act now. If they rang your landline, use a different phone line. If you can't, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then call your bank on the number on your card or statement. Secure affected accounts. Report what happened. You don’t need to collect evidence first.");
  });

  it("never removes a recovery method before a new one works (J04-B6)", () => {
    for (const account of ["microsoft", "google", "apple"] as const) {
      const steps = find(household(account), "recovery:p2").steps;
      // Astra R39 J01-1 (W2.7): the shared abuse question first, then the owner checks privately.
      expect(steps[0]).toBe(P.watched);
      expect(steps[1]).toBe(P.privately);
      // Astra R40 J01-12: before any menu path or check.
      expect(steps[2]).toBe(P.replaceFirst);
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

describe("open: Astra R39 J01-1 and R40 J01-11 to J01-14 (28 Dec)", () => {
  beforeEach(() => { vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,plan-safety"); });

  it("uses the shared abuse question word for word, and Astra's own words for the rest", () => {
    expect(P.watched).toBe("Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.");
    expect(P.replaceFirst).toBe("Check which account this device uses. Make sure you have a way to get back in without this phone. Add and verify a replacement before removing an old recovery method.");
    expect(P.router).toMatch(/^Many providers offer filters for devices using your home broadband\. Check mobile data separately\. /);
  });

  it("puts Ben's landline line before every instruction to call back (J01-11)", () => {
    const map = household();
    for (const key of ["practised:p2", "calls:p2", "codeword"]) {
      const steps = find(map, key).steps;
      const back = steps.findIndex((step) => /call (them )?back|Call back|We call back/i.test(step));
      expect(back).toBeGreaterThan(0);
      expect(steps[back - 1]).toBe(PLAN_LANDLINE);
    }
    // The same when the older relative reads their own steps.
    const own = allActions(map, "p2").find((a) => a.key === "calls:p2")!;
    expect(own.title).toBe("Get ready for calls that claim to be family");
    expect(own.steps.indexOf(PLAN_LANDLINE)).toBe(own.steps.findIndex((step) => /call them back/.test(step)) - 1);
  });

  it("names where Apple and Google keep the recovery details, and never says a phone and email recover every account (J01-12)", () => {
    expect(find(household("apple"), "recovery:p2").steps).toContain("On the iPhone or iPad, open Settings, tap the name at the top, then Sign-In & Security, then Two-Factor Authentication.");
    expect(find(household("google"), "recovery:p2").steps).toContain("Sign in at myaccount.google.com and choose Security & sign-in.");
    expect(find(household("google"), "recovery:p2").steps).not.toContain("Sign in at myaccount.google.com and choose Security.");
    expect(find(household(), "recovery:p2").why).toBe(P.recoveryWhy);
    expect(all(household())).not.toContain("the recovery phone and email are how you get it back");
  });

  it("raises the corrected actions' versions, so done marks on the old guidance come back as updated (J01-13)", () => {
    for (const key of ["bank:p2", "practised:p2", "calls:p2", "firsthour:p2", "codeword", "firsthour"]) {
      const before = find(household(), key);
      expect(before.v).toBe(2);
      const marked = buildPlan(markDone(household(), key, 1, day), day).actions.find((a) => a.key === key)!;
      expect(marked.status).toBe("updated");
    }
  });

  it("says home broadband filters don't cover mobile data (J01-14)", () => {
    const map: HouseholdMap = { ...household(), shared: ["router"] };
    expect(find(map, "router").why).toBe(P.router);
    expect(all(map)).not.toContain("cover every device at home");
  });
});

describe("the bedtime action never asks where the phone charges (Astra R39 J01-3, R40 J01-10)", () => {
  const child = () => updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
  it("closed: the record's existing name, nothing about the place; open: where it stays, version raised", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const closed = find(child(), "bedtime:p2");
    expect(closed.title).toBe("Check the bedtime schedule on your child’s phone");
    expect(closed.v).toBe(1);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,overnight-place");
    const open = find(child(), "bedtime:p2");
    expect(open.title).toMatch(/· Where will the phone stay overnight\?$/);
    expect(open.v).toBe(2);
    expect(readFileSync("lib/household/plan.ts", "utf8")).not.toMatch(/charge overnight/);
  });
});
