import React, { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { FirstPhoneQuestions } from "../components/FirstPhoneQuestions";
import { FirstPhonePlan, FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import { STORAGE_KEY, type FirstPhoneChoices } from "../lib/first-phone/choices";
import { publicFacts } from "../lib/first-phone/plan";
import * as progress from "../lib/first-phone/progress";
import { BrowserPrivacy } from "../app/account/BrowserPrivacy";
import { answersKept, restoreTemporaryAnswers, readAnswers, setAnswers } from "../lib/first-phone/browser";
import { RecheckReminder } from "../components/notices/RecheckReminder";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { checkRenderedClaims } from "../scripts/gate/rendered-claims.mjs";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useReducer: (_: unknown, initial: unknown) => [initial, vi.fn()],
  useState: vi.fn((initial: unknown) => [initial, vi.fn()]),
  useRef: (current: unknown) => ({ current }),
  useCallback: (work: unknown) => work,
  useEffect: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
const choices: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: [] };

it("makes a plan without writing answers across visits", async () => {
  const localStorage = { setItem: vi.fn(), removeItem: vi.fn(), getItem: () => null };
  vi.stubGlobal("window", { localStorage, location: { assign: vi.fn() } });
  FirstPhoneQuestions().props.onFinish(choices);
  await vi.waitFor(() => expect(push).toHaveBeenCalled());
  expect(localStorage.setItem).not.toHaveBeenCalled();
  expect(push).toHaveBeenCalledWith("/plan");
});

it("offers an unchecked, shared-browser warning before keeping a plan", () => {
  const plan = assemblePlan(publicFacts, { ...choices, apps: [] });
  const html = renderToStaticMarkup(<FirstPhonePlanView sales plan={plan} isMember={false} onKeep={vi.fn()} />);
  expect(html).toContain("Keep my answers on this device");
  expect(html).toContain("Anyone using this browser");
  expect(html).toContain('type="checkbox"');
  expect(html).not.toContain('checked=""');
});

it("puts the leaving note beside the tick box, and drops it once answers are kept", () => {
  const view = (extra: object) => renderToStaticMarkup(<FirstPhonePlanView sales plan={assemblePlan(publicFacts, { ...choices, apps: [] })}
    isMember={false} onKeep={vi.fn()} keepNote={<p>Leaving note</p>} {...extra} />);
  expect(view({})).toContain("</label><p>Leaving note</p>");
  expect(view({ kept: true })).not.toContain("Leaving note");
  expect(view({ isMember: true })).not.toContain("Leaving note");
});

const calendarClaim = claims.find(c => c.id === "CLM-033")!;
const originalStatus = calendarClaim.status;
afterEach(() => { calendarClaim.status = originalStatus; });
const reminder = <RecheckReminder title="Guide" path="/guides/test" />;

it("passes the rendered claims gate with the current calendar wording", () => {
  const copy = renderToStaticMarkup(reminder).replace(/<[^>]+>/g, " ");
  expect(checkRenderedClaims("/guides/test", copy, claims)).toEqual([]);
});

it.each(["pending-ben", "withdrawn"])("keeps the download without a %s calendar warning", (status) => {
  calendarClaim.status = status;
  const html = renderToStaticMarkup(reminder);
  expect(html).toContain("Add to my calendar");
  expect(html).not.toContain(calendarClaim.wording);
  expect(html).not.toContain("aria-describedby");
});

it("warns before the calendar download about the title and link once approved", () => {
  calendarClaim.status = "approved";
  const html = renderToStaticMarkup(reminder);
  expect(html.split("Add to my calendar")[0]).toMatch(/shared calendar.*guide title and link/i);
  expect(html).toContain(calendarClaim.wording);
  expect(html).toMatch(/<p id="([^"]+-warning)">.*<button [^>]*aria-describedby="\1"/);
});

function browser() {
  const data = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  return data;
}

it("does not show legacy auto-saved answers or infer consent from them", async () => {
  const data = browser();
  data.set(STORAGE_KEY, JSON.stringify(choices, null, 2));
  vi.resetModules();
  const reopened = await import("../lib/first-phone/browser");
  expect(reopened.readAnswers()).toBeNull();
  expect(reopened.answersKept()).toBe(false);
  await vi.waitFor(() => expect(data.has(STORAGE_KEY)).toBe(false));
});

it.each([
  // UTC instants either side of the clock changes and the adjacent BST midnights.
  ["2026-03-29T00:59:59Z", "2026-03-29", "2026-03-29T01:00:00Z", "2026-03-29"],
  ["2026-03-29T22:59:59Z", "2026-03-29", "2026-03-29T23:00:00Z", "2026-03-30"],
  ["2026-10-24T22:59:59Z", "2026-10-24", "2026-10-24T23:00:00Z", "2026-10-25"],
  ["2026-10-25T00:59:59Z", "2026-10-25", "2026-10-25T01:00:00Z", "2026-10-25"],
])("uses the shared local day for saved answers at %s and a subsequent file import", async (before, savedDay, after, fileDay) => {
  vi.stubEnv("TZ", "Europe/London");
  const today = vi.spyOn(progress, "todayLocal");
  onTestFinished(() => {
    today.mockRestore();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    restoreTemporaryAnswers(null);
  });
  browser();
  setAnswers(choices, true);
  const setPlan = vi.fn();
  vi.mocked(useState).mockReturnValueOnce([assemblePlan(publicFacts, choices), setPlan]);
  vi.mocked(useEffect).mockImplementationOnce(effect => { effect(); });
  vi.setSystemTime(new Date(before));
  const [, input] = FirstPhonePlan({ facts: publicFacts, isMember: false, sales: true }).props.children;
  expect(setPlan).toHaveBeenCalledWith(assemblePlan(publicFacts, choices, savedDay));

  vi.setSystemTime(new Date(after));
  const file = new File([JSON.stringify(choices)], "answers.json");
  input.props.onChange({ target: { files: [file] } });
  await vi.waitFor(() => expect(setPlan).toHaveBeenCalledTimes(2));
  expect(setPlan).toHaveBeenLastCalledWith(assemblePlan(publicFacts, choices, fileDay));
  expect(today).toHaveBeenCalledTimes(2);
});

it("a loaded file is never saved and leaves the kept answers alone; the account button clears both (A05 J03-9)", async () => {
  const data = browser();
  const locks = { request: async (_: string, _options: unknown, work?: () => unknown) => (work ?? _options as () => unknown)() };
  vi.stubGlobal("navigator", { locks });
  const saved = () => { const { id: _id, made: _made, ...rest } = JSON.parse(data.get(STORAGE_KEY)!); return rest; };
  const plan = assemblePlan(publicFacts, choices);
  vi.mocked(useState).mockReturnValueOnce([plan, vi.fn()]);
  const [view, input] = FirstPhonePlan({ facts: publicFacts, isMember: false, sales: true }).props.children;
  view.props.onKeep(true);
  await vi.waitFor(() => expect(saved()).toEqual({ keep: true, choices }));
  const replacement = { ...choices, childPhone: "android" };
  const file = new File([JSON.stringify(replacement)], "answers.json");
  input.props.onChange({ target: { files: [file] } });
  await vi.waitFor(() => expect(readAnswers()).toEqual(replacement));
  expect(saved()).toEqual({ keep: true, choices });
  BrowserPrivacy().props.children.find((child: React.ReactElement) => child.type === "button").props.onClick();
  await vi.waitFor(() => expect(readAnswers()).toBeNull());
  expect(data.size).toBe(0);
  // A browser that refuses the lock could be saving in another tab, so nothing is removed, and it says so.
  setAnswers(choices, true);
  vi.stubGlobal("navigator", { locks: { request: async () => { throw new Error("SecurityError"); } } });
  BrowserPrivacy().props.children.find((child: React.ReactElement) => child.type === "button").props.onClick();
  await new Promise((done) => setTimeout(done, 20));
  expect(data.size).toBe(1);
  // One without locks never saves anything, so what is there can go.
  vi.stubGlobal("navigator", {});
  BrowserPrivacy().props.children.find((child: React.ReactElement) => child.type === "button").props.onClick();
  await vi.waitFor(() => expect(data.size).toBe(0));
});

it("keeps only an explicit choice, forgets it on withdrawal, and resets for replacements", async () => {
  const data = browser();
  setAnswers(choices);
  expect(readAnswers()).toEqual(choices);
  expect(data.size).toBe(0);
  setAnswers(choices, true);
  expect([...data.keys()]).toEqual([STORAGE_KEY]);
  vi.resetModules();
  const reopened = await import("../lib/first-phone/browser");
  expect(reopened.readAnswers()).toEqual(choices);
  expect(reopened.answersKept()).toBe(true);
  reopened.setAnswers(choices, false);
  expect(reopened.readAnswers()).toEqual(choices);
  expect(data.size).toBe(0);
  setAnswers(choices, true);
  const replacement = { ...choices, ageBand: "13-14" } as const;
  setAnswers(replacement);
  expect(answersKept()).toBe(false);
  expect(readAnswers()).toEqual(replacement);
  expect(data.size).toBe(0);
  setAnswers(null);
  expect(readAnswers()).toBeNull();
});

it("offers to save this tab's answers in one step only beside the note that explains it", () => {
  const view = (extra: object) => renderToStaticMarkup(<FirstPhonePlanView sales plan={assemblePlan(publicFacts, { ...choices, apps: [] })}
    isMember={false} onKeep={vi.fn()} {...extra} />);
  expect(view({ storedNote: <p>Only in this tab</p> })).toContain("Save these answers instead</button>");
  expect(view({})).not.toContain("Save these answers instead");
});
