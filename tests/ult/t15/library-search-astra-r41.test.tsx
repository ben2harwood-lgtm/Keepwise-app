import { describe, expect, it } from "vitest";
import { searchOutcome } from "../../../features/library-search/search";
import { forgetOnLeave, forgetWhenHidden } from "../../../features/library-search/ui/forget";
import { worryThemes } from "../../../lib/search/worry";
import { closeWhenWide } from "../../../components/member/MemberMenu";
import { FULL_INDEX } from "./library-search-fresh-120.test";

/** Astra's R41 (run 28 December): search and the member menu. */
const links = (query: string) => searchOutcome(FULL_INDEX, query).results.map(({ href }) => href);
const words = (text: string) => text.split(" ");

describe("Astra R41: search reads safety from everything typed", () => {
  it("J01-1: a scam typed after a long how-to still finds the first hour", () => {
    const howTo = "how do i set up screen time and downtime on my daughters new iphone so the apps lock at bedtime on school nights";
    expect(howTo.length).toBeGreaterThan(100);
    expect(links(`${howTo} and my mum was scammed`)).toContain("/first-hour");
  });

  it.each([["hacked", "scam"], ["scam", "hacked"]])("J01-1: %s, then %s past character 100, is two groups: help first", (first, second) => {
    const results = links(`${first}${" ".repeat(120)}${second}`);
    expect(results[0]).toBe("/emergency");
    expect(results).toContain("/first-hour");
  });

  it.each(["xbox settings 🆘", "🆘 Xbox settings", "roblox parental controls 🆘"])("J01-2: %s leads with Find official help", (query) => {
    const { results, matched } = searchOutcome(FULL_INDEX, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it("J01-2: still lists the app's own guide after help", () => {
    expect(links("xbox settings 🆘")).toContain("/library/platforms/xbox");
    expect(links("xbox settings")[0]).toBe("/library/platforms/xbox");
  });

  it("J01-3: a child who saw explicit content is a disclosure, even when a way to block it follows", () => {
    for (const query of ["she saw explicit content how do i block it", "my son saw explicit content how do i block it",
      "he watched explicit videos how do i stop it", "she has seen explicit content can i filter it"]) {
      expect(worryThemes(words(query)), query).toContain("sexual content and abuse");
      expect(links(query)[0], query).toBe("/emergency");
    }
    for (const query of ["block explicit content on youtube", "how do i stop him being shown explicit content", "filter explicit content on tiktok"]) {
      expect(worryThemes(words(query)), query).not.toContain("sexual content and abuse");
    }
  });

  it("J01-4: being watched or located shows help, the app's guide and the account guide, never unrelated tools", () => {
    for (const query of ["my partner is monitoring my location", "is someone monitoring my messages", "how to stop them monitoring my emails",
      "can he see where i am on life360", "he knows where we live and can see where i go", "can my husband see where i am on google maps"]) {
      expect(worryThemes(words(query)), query).toContain("being watched or located");
      const results = links(query);
      expect(results[0], query).toBe("/emergency");
      expect(results.filter((href) => !["/emergency", "/guides/hacked-account-or-lost-phone", "/library/platforms/google-maps-sharing"].includes(href)), query).toEqual([]);
    }
    expect(links("can my husband see where i am on google maps")).toContain("/library/platforms/google-maps-sharing");
  });
});

describe("Astra R41, J01-5: a search is forgotten when the tab is hidden", () => {
  it("forgets when the document becomes hidden, not when it shows again", () => {
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    let forgotten = 0;
    const stop = forgetWhenHidden(doc, () => { forgotten += 1; });
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(forgotten).toBe(1);
    stop();
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(forgotten).toBe(1);
    // The navigation handling stays as it was.
    const win = new EventTarget();
    forgetOnLeave(win, () => { forgotten += 1; });
    win.dispatchEvent(new Event("pagehide"));
    expect(forgotten).toBe(2);
  });
});

describe("Astra R41, J01-6: the member menu panel never stays open on a wide screen", () => {
  const query = (matches: boolean) => {
    const listeners: (() => void)[] = [];
    return { matches, listeners, addEventListener: (_: string, f: () => void) => listeners.push(f), removeEventListener: () => listeners.pop() };
  };
  it("closes an already-open panel when the screen is already wide", () => {
    let closed = 0;
    closeWhenWide(query(true) as never, () => true, () => { closed += 1; });
    expect(closed).toBe(1);
  });
  it("leaves it open on a narrow screen, and closes it when the screen widens later", () => {
    let closed = 0;
    const wide = query(false);
    const stop = closeWhenWide(wide as never, () => true, () => { closed += 1; });
    expect(closed).toBe(0);
    wide.matches = true;
    wide.listeners.forEach((f) => f());
    expect(closed).toBe(1);
    stop();
    expect(wide.listeners).toHaveLength(0);
  });
  it("does nothing when the panel is closed", () => {
    let closed = 0;
    closeWhenWide(query(true) as never, () => false, () => { closed += 1; });
    expect(closed).toBe(0);
  });
});

describe("Astra R41, J01-2: Find official help beneath ordinary results", () => {
  it.each(["xbox settings", "roblox parental controls", "how to set downtime on iphone"])("lists %s's own pages first and Find official help last", (query) => {
    const results = links(query);
    expect(results[0]).not.toBe("/emergency");
    expect(results.at(-1)).toBe("/emergency");
    expect(results.filter((href) => href === "/emergency")).toHaveLength(1);
  });
});
