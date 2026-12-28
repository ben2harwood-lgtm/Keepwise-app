import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import * as browser from "../lib/first-phone/browser";
import { serialiseChoices, serialiseKeptChoices, STORAGE_KEY, type FirstPhoneChoices } from "../lib/first-phone/choices";
import { KEEP_ANSWERS } from "../lib/first-phone/keep-switch";
import { publicFacts } from "../lib/first-phone/plan";

// The opening version (lib/first-phone/keep-switch.ts, off): answers last only as long as the tab. What a real browser
// does with it is in first-phone-tab-only.browser.test.ts.
const A: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] };
const B: FirstPhoneChoices = { ageBand: "15-16", childPhone: "android", parentPhone: "android", apps: [] };
const earlier = serialiseKeptChoices(B, [2]);
const held = new Map<string, string>();
const localStorage = {
  getItem: vi.fn((key: string) => held.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { held.set(key, value); }),
  removeItem: vi.fn((key: string) => { held.delete(key); }),
};
beforeEach(() => { vi.stubGlobal("window", { localStorage }); browser.setAnswers(null); held.clear(); vi.clearAllMocks(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("answers that last only for the tab", () => {
  it("is the version that opens", () => { expect(KEEP_ANSWERS).toBe(false); });

  it.each([["kept", earlier], ["old auto-saved", serialiseChoices(B)], ["damaged", "{"]])(
    "never writes, reads or removes a %s record on its own", (_kind, raw) => {
      held.set(STORAGE_KEY, raw);
      expect(browser.answersNow()).toEqual({ choices: null, started: null, problem: null });
      browser.changeAnswers(A, null);
      browser.setAnswers(A, true);
      expect(browser.keepAnswersFrom(A, true, null)).toBe("done");
      expect(browser.keepAnswersFrom(A, false, null)).toBe("done");
      expect(browser.answersAreFor(1, A)).toBe(true);
      browser.setTabAnswers(A);
      expect(browser.readAnswers()).toEqual(A);
      expect([browser.answersKept(), browser.keptOnDevice(), browser.keptRecord(), browser.besideKept(), browser.keptChoices(), browser.savedUnreadable()])
        .toEqual([false, false, null, null, null, false]);
      for (const touch of Object.values(localStorage)) expect(touch).not.toHaveBeenCalled();
      expect(held.get(STORAGE_KEY)).toBe(raw);
    });

  it("clears only this tab, and never a record the adult can't see (Astra roll-24 Q04 J01-11)", () => {
    held.set(STORAGE_KEY, earlier);
    browser.setTabAnswers(A);
    expect(browser.clearAnswersFrom(null)).toBe("done");
    expect(browser.readAnswers()).toBeNull();
    for (const touch of Object.values(localStorage)) expect(touch).not.toHaveBeenCalled();
    expect(held.get(STORAGE_KEY)).toBe(earlier);
  });

  it("shows no Keep box, says what leaving does and opens makers' pages beside the plan", () => {
    for (const isMember of [false, true]) {
      const html = renderToStaticMarkup(<FirstPhonePlanView sales={false} plan={assemblePlan(publicFacts, A)} isMember={isMember} keepNote={<p>Leaving note</p>} />);
      expect(html).not.toMatch(/Keep my answers|Save these answers instead|type="checkbox"/);
      expect(html).toContain("Leaving note");
      // The buy box links to the NSPCC and CEOP, which rightly take over the tab.
      const out = html.match(/<a [^>]*href="https:[^>]*>/g)!.filter((link) => !/nspcc\.org|ceop\.police/.test(link));
      expect(out.length).toBeGreaterThan(3);
      for (const link of out) { expect(link).toContain('target="_blank"'); expect(link).toContain('rel="noopener noreferrer"'); }
    }
  });
});
