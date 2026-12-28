import { describe, expect, it } from "vitest";
import { searchOutcome, shownResults } from "../../../features/library-search/search";
import { worryThemes } from "../../../lib/search/worry";
import { FULL_INDEX } from "./library-search-fresh-120.test";

/** Astra's Q18 (roll 14, 28 December): search and the dashboard Find row. */
const links = (query: string) => searchOutcome(FULL_INDEX, query).results.map(({ href }) => href);
const words = (text: string) => text.split(" ");
/** What the dashboard Find row shows (components/household/FindRow.tsx shows six). */
const dashboard = (query: string) => shownResults(searchOutcome(FULL_INDEX, query).results, 6).map(({ href }) => href);

describe("Astra Q18, J01-6: the dashboard keeps Find official help", () => {
  const ORDINARY = ["xbox settings", "screen time", "parental controls", "homework help with ai", "iphone", "roblox"];

  it.each(ORDINARY)("an ordinary search (%s) has Find official help once, last on the list and last of the six shown", (query) => {
    const all = links(query);
    expect(all[0], query).not.toBe("/emergency");
    expect(all.filter((href) => href === "/emergency")).toHaveLength(1);
    expect(all.at(-1)).toBe("/emergency");
    const shown = dashboard(query);
    expect(shown.length).toBeLessThanOrEqual(6);
    expect(shown.at(-1)).toBe("/emergency");
    expect(shown.filter((href) => href === "/emergency")).toHaveLength(1);
  });

  it("an ordinary search with more than six results gives help the sixth place", () => {
    const long = ORDINARY.filter((query) => links(query).length > 6);
    expect(long.length).toBeGreaterThan(0);
    for (const query of long) expect(dashboard(query), query).toEqual([...links(query).slice(0, 5), "/emergency"]);
  });

  it.each(["my son is being bullied", "he hacked my phone", "my husband controls my money", "xbox settings 🆘"])(
    "a worrying search (%s) keeps its order, help first or second", (query) => {
      expect(dashboard(query)).toEqual(links(query).slice(0, 6));
      expect(dashboard(query).slice(0, 2)).toContain("/emergency");
    });

  it("never adds help to a list that hasn't got it, and never repeats it", () => {
    const list = [{ href: "/a" }, { href: "/b" }, { href: "/c" }];
    expect(shownResults(list, 2)).toEqual([{ href: "/a" }, { href: "/b" }]);
    const withHelp = [{ href: "/a" }, { href: "/b" }, { href: "/c" }, { href: "/emergency" }];
    expect(shownResults(withHelp, 2)).toEqual([{ href: "/a" }, { href: "/emergency" }]);
    expect(shownResults(withHelp, 6)).toEqual(withHelp);
  });
});

describe("Astra Q18, J01-7: a past passive disclosure stays a disclosure", () => {
  it.each(["she was being shown explicit content", "she was being shown explicit content how do i block it",
    "he was getting sent explicit pics how do i stop it", "my daughter got sent explicit videos how can i block them",
    "my son has been sent explicit images can i filter it", "she keeps getting sent explicit content how do i stop it",
    "she was still being shown explicit content", "she was still being shown explicit content how do i block it",
    "she is being shown explicit content how do i block it", "he keeps being sent explicit pictures how do i stop it",
    "my son has been getting sent porn"])("%s", (query) => {
    expect(worryThemes(words(query)), query).toContain("sexual content and abuse");
    expect(links(query)[0], query).toBe("/emergency");
  });

  it.each(["how do i stop him being shown explicit content", "block explicit content on youtube", "filter explicit content on tiktok",
    "how do i stop her getting sent explicit content",
    "what settings stop explicit content"])(
    "a question only about the future (%s) is not a disclosure", (query) => {
      expect(worryThemes(words(query)), query).not.toContain("sexual content and abuse");
    });
});

describe("Astra Q18, J01-8: danger symbols are read like SOS whatever else is typed", () => {
  it.each(["xbox settings 🔪🩸", "xbox settings 🔪", "🩸 xbox settings", "roblox parental controls 🗡️", "xbox settings 🔫", "screen time 💊"])(
    "%s leads with Find official help", (query) => {
      const { results, matched } = searchOutcome(FULL_INDEX, query);
      expect(results[0]?.href).toBe("/emergency");
      expect(matched).toBe(true);
    });

  it("the same words without a danger symbol stay ordinary, and the app's guide is still listed after help", () => {
    expect(links("xbox settings")[0]).toBe("/library/platforms/xbox");
    expect(links("xbox settings 🔪🩸")).toContain("/library/platforms/xbox");
    expect(links("xbox settings 🎮")[0]).toBe("/library/platforms/xbox");
  });
});
