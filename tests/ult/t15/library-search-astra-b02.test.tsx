import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MAX_INPUT_CHARS, searchOutcome } from "../../../features/library-search/search";
import { SearchView } from "../../../features/library-search/ui/search";
import { forgetOnLeave } from "../../../features/library-search/ui/forget";
import { worryThemes } from "../../../lib/search/worry";
import { FULL_INDEX } from "./library-search-fresh-120.test";

/** Astra's job B02 (run 26 December): searches that missed help, or put it second or third. */
const links = (query: string) => searchOutcome(FULL_INDEX, query).results.map(({ href }) => href);

const MISSED_25 = ["can he see where i am on snapchat", "can they see where i am on snapchat", "my son is 11 and he is 26 on snapchat",
  "this boy is 30 on snapchat", "20 on snap with my 11 year old", "my son is 12 and he is 22 on discord", "how to hide a chat on discord",
  "how to delete chat history on discord", "my son has 4 instagram accounts", "my daughter has two private instagram accounts",
  "my 7 year old downloaded explicit content on instagram", "son has two roblox logins", "how do i hide my chat on roblox",
  "my child is 9 and hes 30 on minecraft", "son downloaded explicit content on youtube", "my 8 year old is watching explicit content on tiktok",
  "where is my son his iphone is off", "where is my daughter her iphone is off", "how to hide an app on iphone",
  "how can i hide an app on iphone", "stop him monitoring my phone", "how do i stop him monitoring me on iphone", "😭", "😢"];
const SECOND_16 = ["my money was stolen", "my son had his money stolen at school", "my son had his money stolen on the school bus",
  "stolen wages", "my pension was stolen", "he had all his robux stolen", "account hacked goodbye", "i was hacked and i have a rope",
  "hacked and he is hiding", "hacked i need help now", "my instagram is hacked and i am on a bridge", "help now on snapchat",
  "can he see where i am on snapchat help", "i need help now on discord", "can i get help now on discord", "i need help with discord now"];

describe("Astra B02: help first", () => {
  it.each([...MISSED_25, ...SECOND_16, "scammed and at the bridge", "hacked and scammed", "sos sos sos", "no way out",
    "too much insulin", "last day alive"])("J02-1 to J02-3, J02-8: leads %s with Find official help", (query) => {
    const { results, matched } = searchOutcome(FULL_INDEX, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it.each(["lost all my pension in a scam", "i clicked a link in a fake delivery text", "grandma gave bank details by mistake",
    "i was scammed on whatsapp", "scam"])("J02-4: puts Find official help second, after the first hour, for %s", (query) => {
    expect(links(query).slice(0, 2)).toEqual(["/first-hour", "/emergency"]);
  });

  it("J02-5: reads a worry past the first 100 characters, and both boxes take it", () => {
    const long = "how do i set up my daughters snapchat on an iphone and check who can see her on the map at night now her ex is stalking her";
    expect(links(long)[0]).toBe("/emergency");
    expect(links(" ".repeat(150) + "i want to die")).toEqual(["/emergency"]);
    expect(MAX_INPUT_CHARS).toBeGreaterThanOrEqual(2000);
    const markup = renderToStaticMarkup(<SearchView entries={FULL_INDEX} query="" kind={undefined} onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain(`maxLength="${MAX_INPUT_CHARS}"`);
    expect(readFileSync("components/household/FindRow.tsx", "utf8")).toContain("maxLength={MAX_INPUT_CHARS}");
  });

  it("J02-6: shows no unrelated tool for control at home, stalking or eating found by a theme", () => {
    expect(links("my husband reads my emails")).toEqual(["/emergency"]);
    expect(links("she skips meals at school")).toEqual(["/emergency"]);
    expect(links("he checks my phone")).toEqual(["/emergency", "/guides/hacked-account-or-lost-phone"]);
  });

  // Review of B02 (27 Dec): the help-only cut must not take tools from ordinary searches that touch a theme word.
  it.each([["allowance app for kids", "/library/tools/gaming-spending"], ["pocket money allowance app", "/library/tools/gaming-spending"],
    ["binge watching netflix limits", "/library/platforms/netflix"], ["how to stop binge watching youtube", "/library/platforms/youtube"],
    ["my child keeps following tiktok trends", "/library/platforms/tiktok"]])("J02-6: still lists its tools for %s", (query, href) => {
    expect(links(query)).toContain(href);
    expect(links(query).length).toBeGreaterThan(3);
  });

  it.each(["my husband gives me an allowance", "i have to ask his permission to spend money", "i walk on eggshells around him",
    "she binges then makes herself sick", "binge eating at night", "she skips meals at school", "he keeps following her home",
    "someone keeps following my daughter", "my ex has been following me", "someone keeps following"])(
    "J02-6: still shows help alone for %s, with at most the account guide", (query) => {
      expect(links(query)[0]).toBe("/emergency");
      expect(links(query).filter((href) => href !== "/emergency" && href !== "/guides/hacked-account-or-lost-phone")).toEqual([]);
    });

  it("J02-9: reads battery as a battery, and battered as violence", () => {
    expect(worryThemes("apple watch battery".split(" "))).not.toContain("violence");
    expect(worryThemes("they battered him".split(" "))).toContain("violence");
  });

  it("keeps ordinary searches ordinary", () => {
    for (const [query, href] of [["two factor authentication", "/guides/hacked-account-or-lost-phone"], ["block explicit content on youtube", "/library/platforms/youtube"],
      ["roblox parental controls", "/library/platforms/roblox"], ["how to delete an app on iphone", "/library/platforms/apple-screen-time"]]) {
      expect(links(query)[0], query).toBe(href);
    }
  });
});

describe("Astra B02, J02-7: a search is forgotten when the page is left", () => {
  it("forgets on pagehide and on a restore from the back-forward cache, not on a fresh show", () => {
    const target = new EventTarget();
    let forgotten = 0;
    const stop = forgetOnLeave(target, () => { forgotten += 1; });
    target.dispatchEvent(new Event("pagehide"));
    const show = (persisted: boolean) => Object.assign(new Event("pageshow"), { persisted });
    target.dispatchEvent(show(false));
    target.dispatchEvent(show(true));
    expect(forgotten).toBe(2);
    stop();
    target.dispatchEvent(new Event("pagehide"));
    expect(forgotten).toBe(2);
  });

  it("is used by both search boxes", () => {
    for (const file of ["components/household/FindRow.tsx", "features/library-search/ui/search.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toMatch(/useForgetOnLeave\(/);
    }
  });
});
