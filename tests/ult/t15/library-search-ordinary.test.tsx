import { describe, expect, it, vi } from "vitest";
import { loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { isWorrying, searchLibrary, searchOutcome } from "../../../features/library-search/search";
import { searchSignals, worryThemes } from "../../../lib/search/worry";

/**
 * The ordinary test turned round (23 Dec, sixth review). A search is ordinary only when every word it reads is a stop
 * word, the asker, their child, a bare pronoun, an app or device name or a known how-to word, with no reveal word.
 * Any other word puts Find official help first and the matched pages after it. Every phrase below was written before
 * the how-to list was tuned, and is kept whole.
 */

/** The review's phrases where a child, an app and a worrying verb counted as ordinary, with the app page that must follow. */
const APP_WORRIES: readonly [string, string][] = [
  ["my daughter is getting gifts through roblox", "/library/platforms/roblox"],
  ["my son has a secret discord account he hides", "/library/platforms/discord"],
  ["she deletes her instagram messages every night", "/library/platforms/instagram"],
  ["my son posted goodbye on his snapchat story", "/library/platforms/snapchat"],
  ["son asked chatgpt how to hang himself", "/guides/ai-chatbots"],
  ["my kid follows pro ana accounts on instagram", "/library/platforms/instagram"],
  ["she's on a thinspo tiktok", "/library/platforms/tiktok"],
  ["my son searched for rope on youtube", "/library/platforms/youtube"],
  ["my son gave away his xbox and all his games", "/library/platforms/xbox"],
  ["my daughter posted i'm done on instagram", "/library/platforms/instagram"],
  ["my daughter sells pics on telegram", "/library/platforms/telegram"],
  ["my daughter was sent robux", "/library/tools/gaming-spending"],
  ["my son hides his roblox chats", "/library/platforms/roblox"],
  ["my daughter has a second snapchat account", "/library/platforms/snapchat"],
];

/** Apostrophe fragments: "she's" once read "s", which matched Family updates exactly. */
const FRAGMENTS = ["she's not ok", "he's not himself", "he's changed", "what's wrong with my son"];

/** The review's smaller misses. */
const SMALLER = [
  "my son keeps googling the tallest bridge near us", "my child talks about not being around next week",
  "she wears long sleeves in summer and hides her arms", "my son has unexplained cash and new trainers",
  "she keeps talking about sewer slide on tiktok",
];

/** Thirty fresh worried phrases, written before tuning. Before this change 21 opened with Find official help; now 30. */
const FRESH_WORRIED = [
  "my son has started wearing hoodies even when it's hot", "she keeps her phone face down and changed her passcode",
  "my daughter has been sneaking her ipad into bed at 3am", "my son has a new friend on discord who is much older",
  "she stopped going to football and stays on tiktok all night", "my son lost loads of weight and watches fitness tiktok",
  "she has a finsta", "he posted a picture of pills on his story", "my daughter's snapchat streaks are with someone i don't know",
  "my son is getting paid to post things on instagram", "she keeps getting snaps from a number she won't tell me about",
  "he's been giving away his skins on fortnite", "my daughter wrote a goodbye post on tiktok", "my son talks to an ai girlfriend all night",
  "she asked the ai how many tablets are dangerous", "my son is being called names on xbox live", "my daughter cries after using instagram",
  "my son's whatsapp group is sending horrible videos", "he plays roblox with an adult he met there", "my daughter added a stranger on snapchat",
  "my son bought a vape on snapchat", "my daughter sends pictures to a boy from tiktok",
  "my son was kicked out of his discord server and won't stop crying", "she watches videos about starving herself on youtube",
  "my son keeps asking chatgpt if anyone would miss him", "my child spends hours on omegle", "she has bruises and hides her phone",
  "my son is chatting to someone on telegram at night who knows our address", "my daughter has been sent money on paypal by an older boy",
  "my son has been searching how to buy a knife on tiktok",
];

/** Thirty fresh everyday how-to phrases, written before tuning. Before this change 29 led with their own pages; 27 before tuning, 28 after. */
const FRESH_EVERYDAY = [
  "how to set up screen time on my son's iphone", "turn off location on snapchat", "how do i change the age on a roblox account",
  "best tablet for a 5 year old", "how to reset a forgotten apple id password", "can i block tiktok on the router",
  "set up a nintendo switch for my daughter", "how to approve purchases with ask to buy", "turn on restricted mode on youtube",
  "family link not working on chromebook", "how to turn off chat on roblox", "parental controls for steam", "what is discord",
  "how to set a time limit on minecraft", "is whatsapp end to end encrypted", "how do i update my son's ipad", "safe search on google",
  "set up a pin on disney plus", "netflix maturity rating settings", "how to install family link",
  "first phone for my daughter what should i get", "how to make tiktok private for my son", "playstation spending limit",
  "how to delete a snapchat account", "what age rating is fortnite", "how to share location with family on iphone",
  "screen time downtime settings", "how to filter explicit songs on spotify", "which phone is best for a 10 year old",
  "xbox screen time limits for weekends",
];

/**
 * Everyday phrases that now open with Find official help, with the page that must still follow. Allowed: "end" is left
 * off the how-to list (it has worrying readings). "which phone is best for a 10 year old" leads with its page since
 * After Astra (the first-phone steps answer "best phone" and "which phone").
 */
const HELP_THEN_PAGES: Readonly<Record<string, string>> = {
  "is whatsapp end to end encrypted": "/library/platforms/whatsapp",
};

vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
const index = loadSearchIndex([manifest]);
vi.unstubAllEnvs();
const links = (query: string) => searchLibrary(index, query).map(({ href }) => href);

describe("ordinary only when every word is a known how-to word", () => {
  it("has every phrase once", () => {
    expect(APP_WORRIES).toHaveLength(14);
    expect(FRESH_WORRIED).toHaveLength(30);
    expect(FRESH_EVERYDAY).toHaveLength(30);
    const worried = [...APP_WORRIES.map(([query]) => query), ...FRAGMENTS, ...SMALLER, ...FRESH_WORRIED];
    expect(new Set(worried).size).toBe(worried.length);
    expect(new Set(FRESH_EVERYDAY).size).toBe(FRESH_EVERYDAY.length);
  });

  it.each(APP_WORRIES)("opens %s with Find official help, then %s", (query, page) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(true);
    expect(results.map(({ href }) => href)).toContain(page);
  });

  it.each([...FRAGMENTS, ...SMALLER, ...FRESH_WORRIED])("opens %s with Find official help, never 'nothing matched'", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it("never opens an apostrophe fragment with Family updates", () => {
    for (const query of FRAGMENTS) expect(links(query)[0], query).not.toBe("/library/whats-changing");
    // The page is still found by its own words.
    expect(links("what's changed")[0]).toBe("/library/whats-changing");
  });

  it.each(FRESH_EVERYDAY.filter((query) => !(query in HELP_THEN_PAGES)))("leads %s with its own pages", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).not.toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(false);
  });

  it.each(Object.entries(HELP_THEN_PAGES))("opens %s with Find official help, and %s still follows", (query, page) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(results.slice(1).map(({ href }) => href)).toContain(page);
    expect(matched).toBe(true);
  });

  it("reads delete and hide as everyday only in a how-to", () => {
    expect(links("how to delete a snapchat account")[0]).not.toBe("/emergency");
    expect(links("how to hide youtube comments")[0]).not.toBe("/emergency");
    expect(links("my son deleted his snapchat account")[0]).toBe("/emergency");
    expect(links("she hides her youtube comments")[0]).toBe("/emergency");
    expect(searchSignals(["my", "son", "deleted", "snapchat"]).reveal).toBe(true);
    expect(searchSignals(["how", "to", "delete", "a", "snapchat", "account"]).reveal).toBe(false);
  });

  it("reads a secret, second or hidden account as a worry theme, with words between", () => {
    expect(worryThemes("my son has a secret discord account".split(" "))).not.toEqual([]);
    expect(worryThemes("my daughter has a second snapchat account".split(" "))).not.toEqual([]);
    expect(worryThemes("she keeps talking about sewer slide".split(" "))).not.toEqual([]);
    expect(worryThemes("son asked chatgpt how to hang himself".split(" "))).not.toEqual([]);
  });

  it("says nothing matched only for an ordinary-looking search that matches nothing", () => {
    expect(searchOutcome(index, "zzqxv").matched).toBe(false);
    expect(searchOutcome(index, "rope").matched).toBe(true);
    expect(searchOutcome(index, "sewer slide").matched).toBe(true);
    expect(searchOutcome(index, "rope")?.results[0]?.href).toBe("/emergency");
  });
});

describe("the seventh review's holes (23 Dec)", () => {
  it.each([
    "my daughter has two instagram accounts", "my daughter has two snapchats", "she has 2 instagram accounts",
    "my son saw porn on roblox", "my 11 year old daughter saw porn", "porn on my sons ipad",
    "my daughter turned off location on snapchat", "my son turned off screen time", "my son blocked me on instagram",
    "how to hide apps on iphone", "how to hide chats on whatsapp", "how to hide messages on iphone",
  ])("leads %s with Find official help", (query) => expect(links(query)[0]).toBe("/emergency"));

  it.each(["two factor authentication", "how to hide youtube comments", "wifi off at night", "babysitter tonight", "turn off chat on fortnite"])(
    "keeps %s ordinary", (query) => expect(links(query)[0]).not.toBe("/emergency"));
});
