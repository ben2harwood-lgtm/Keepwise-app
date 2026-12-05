import React, { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPlatformCatalogue } from "../../../lib/catalogue";
import { apps, pairings } from "../../../lib/first-phone/facts";
import { parseAnswersFile, serialiseChoices } from "../../../lib/first-phone/choices";
import { expectedRoutes } from "./expected-routes.mjs";
import { DeviceHelp, GuideComparison } from "../../../features/platform-guides/ui/choices";
import { guideProfile, mismatchRoutes } from "../../../features/platform-guides/guidance";

// Use the existing native-control event inspection pattern (guidance-audio).
// Real browser navigation, hydration, keyboard and geometry remain host checks.
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useState: vi.fn(actual.useState) };
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap(child => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

function device() {
  let phone = "";
  let mismatch = "";
  const tree = () => {
    vi.mocked(useState).mockReturnValueOnce([phone, value => { phone = value as string; }]);
    vi.mocked(useState).mockReturnValueOnce([mismatch, value => { mismatch = value as string; }]);
    return DeviceHelp({ pairings });
  };
  return {
    tree,
    choose(value: string, field = 0) {
      elements(tree()).filter(e => e.type === "select")[field].props.onChange({ target: { value } });
    },
  };
}

describe("FIN-H6 selected device routes", () => {
  it.each(expectedRoutes)("routes $id to its exact named setup without using saved household answers", expected => {
    const pairing = pairings.find(p => p.id === expected.id)!;
    const saved = serialiseChoices({ ageBand: "11-12", parentPhone: "iphone", childPhone: "iphone", apps: ["whatsapp"] });
    const storage = { getItem: vi.fn(() => saved), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal("window", { localStorage: storage });
    const view = device();
    view.choose(pairing.id);
    const tree = view.tree();
    const links = elements(tree).filter(e => e.type === "a");
    const setupActions = links.filter(e => Children.toArray(e.props.children).join("") === expected.name);
    expect(setupActions).toHaveLength(1);
    const selected = setupActions[0];
    expect(selected.props.href).toBe(expected.href);
    expect(Children.toArray(selected.props.children).join("")).toBe(expected.name);
    const html = renderToStaticMarkup(tree);
    expect(html).toContain("without loading or changing your saved household answers");
    expect(html).toContain("Separate saved household plan");
    expect(html).toContain("which may describe a different phone");
    expect(html).toContain('href="/library/first-phone"');
    expect(html).not.toContain("pairing-aware first phone walkthrough");
    for (const { text } of pairing.notSaid) expect(html).toContain(renderToStaticMarkup(<>{text}</>));
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(parseAnswersFile(saved)?.childPhone).toBe("iphone");
  });

  it("replaces the selected route when changing phones, with no route for missing/unsupported selections", () => {
    const view = device();
    for (const id of ["iphone-iphone", "android-android", "none-iphone", "other", "", "unknown-id"]) {
      view.choose(id);
      const links = elements(view.tree()).filter(e => e.type === "a" && Children.toArray(e.props.children).join("").includes("provider setup instructions"));
      const pairing = pairings.find(p => p.id === id);
      expect(links.map(e => e.props.href)).toEqual(pairing ? [pairing.source] : []);
    }
    view.choose("other");
    expect(renderToStaticMarkup(view.tree())).toContain("Pairing coverage is unknown");
    view.choose("");
    expect(renderToStaticMarkup(view.tree())).toContain("Choose a pairing to see its route and limits");
  });

  it("shows every mismatch alternative and keeps version, device and offline limits visible", () => {
    const view = device();
    view.choose("iphone-android");
    for (const [key, text] of Object.entries(mismatchRoutes)) {
      view.choose(key, 1);
      const html = renderToStaticMarkup(view.tree());
      expect(html).toContain(text);
      expect(html).toContain("not a real-device test");
      expect(html).toContain("leave the setting unconfirmed and return when connected");
    }
  });

  it("has usable no-answers guidance even when browser storage is denied", () => {
    vi.stubGlobal("window", { get localStorage() { throw new Error("denied"); } });
    const view = device();
    view.choose("android-android");
    expect(renderToStaticMarkup(view.tree())).toContain("If no answers are saved");
  });
});

describe("FIN-H6 catalogue evidence scope", () => {
  it("maps the actual Copilot catalogue slug to the dated personal UK evidence only", () => {
    const guide = getPlatformCatalogue().find(g => g.slug === "microsoft-copilot")!;
    expect(guide.guideHref).toBe("/library/platforms/microsoft-copilot");
    const app = apps.find(a => a.id === "copilot")!;
    const profile = guideProfile(guide.slug);
    expect(profile.eligibility?.text).toContain(app.ageLine);
    expect(profile.eligibility?.text).toContain("18 August 2026");
    for (const fact of [profile.eligibility!, profile.controls!]) {
      expect(fact.text).toContain("Personal Copilot app, UK only");
      expect(fact.text).toContain("School/work accounts, other territories and an unknown app version are not established");
      expect(fact.date).toBe("2026-11-11");
      expect(fact.url).toBe(app.source);
    }
    expect(profile.controls?.text).toContain(app.parentNote);
    expect(profile.contact).toBeUndefined();
    expect(profile.rating).toBeUndefined();
    expect(profile.spending).toBeUndefined();
    for (const slug of ["google-classroom", "copilot-school", "constructor", "__proto__", "missing"]) expect(guideProfile(slug)).toEqual({});
    expect(getPlatformCatalogue().filter(g => Object.keys(guideProfile(g.slug)).length)).toHaveLength(13);
  });

  it("renders scoped evidence and unknown fields through the actual comparison controls", () => {
    const guides = getPlatformCatalogue();
    let left = "";
    let right = "";
    let rule = "";
    const tree = () => {
      vi.mocked(useState).mockReturnValueOnce([left, value => { left = value as string; }]);
      vi.mocked(useState).mockReturnValueOnce([right, value => { right = value as string; }]);
      vi.mocked(useState).mockReturnValueOnce([rule, value => { rule = value as string; }]);
      return GuideComparison({ guides });
    };
    for (const [field, value] of [[0, "microsoft-copilot"], [1, "google-classroom"], [2, "contact"]] as const) {
      elements(tree()).filter(e => e.type === "select")[field].props.onChange({ target: { value } });
    }
    const html = renderToStaticMarkup(tree());
    expect(html).toContain("Personal Copilot app, UK only");
    expect(html).toContain("Unknown in this comparison");
    expect(html).toContain("Start with people we know");
  });
});
