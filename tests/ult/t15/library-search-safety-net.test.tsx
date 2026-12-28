import { describe, expect, it, vi } from "vitest";
import { loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { isWorrying, searchLibrary, searchOutcome } from "../../../features/library-search/search";

/**
 * The second fresh review (23 Dec): eleven worrying phrases that missed Find official help, and two money phrases that
 * opened with a guide. Each must now read as a worry and open with Find official help.
 */
const REVIEW = [
  "my son says he doesnt want to be here anymore", "she keeps talking about ending it", "she was touched at a party",
  "he said a man asked what colour his pants were", "they have a video of him and want money", "my son was punched outside the chippy",
  "my sons stepdad is rough with him", "he carries a screwdriver in his bag", "my child is being forced to steal",
  "he lent his bank account to a mate", "he has two phones now", "he is being bullied for money", "they made him send money",
];

/**
 * A third fresh set, written (23 Dec, 02:40) before the patterns were loosened and the safety net added, and kept whole
 * even where it failed at first. Indirect, typos, slang and UK words. Each must open with Find official help and never
 * say nothing matched (through a worry theme or the safety net for a phrase about a person).
 */
const FRESH = [
  "my lad keeps getting picked up by a car i dont recognise", "she has a boyfriend nobody has ever seen", "he got jumped for his phone",
  "my daughter says a boy in year 11 made her do stuff", "my son is acting really weird and has loads of cash",
  "shes stopped going out and stays in her room crying", "he said life is pointless", "she told her friend she wants to end it all",
  "my 13 yr old has a 25 yr old boyfrend", "hes been made to hold a package for someone", "someone has nudes of my son",
  "she was sent a vid of a man doing stuff", "my son is getting sextorted", "a stranger offered my daughter a lift",
  "a man at the park gave him sweets and asked his name", "he comes back with marks on his arms", "she has burns on her legs",
  "hes always got bruises and wont say why", "my partner pushes my son around", "my sons uncle makes him uncomfortable",
  "her step dad goes in her room at night", "the babysitter showed him rude videos", "his football coach buys him stuff and messages him",
  "he goes to a mans house after school", "a woman online offered her modelling work", "she got offered loads of money online for pics",
  "he's being paid to post parcels", "my son has started carrying a blade", "hes scared someone will shank him",
  "they said they'd stab him after school", "theres a video of her being beaten up going round", "my daughter is being blackmaild",
  "someone took a picture up her skirt", "a man asked my son to send him a pic of his willy",
  "she has been sending money to someone who says they love her", "my son gave his bank card to an older lad",
  "he's opened a bank account for someone", "my daughters got a secret second phone", "found a burner phone in his room",
  "he's been sniffing gas", "she's been taking her mums tablets", "my son hasnt slept at home for 3 nights",
  "my daughter didnt come back from school", "the police found her in another town",
  "some lads have moved into my neighbours flat and my son goes there", "my son said he doesnt want to live",
  "she wrote she wishes she was never born", "he says nobody would care if he was gone", "shes not eating and getting really thin",
  "a stranger keeps adding him on roblox and asking where he lives", "someone asked my daughter what school she goes to",
  "a man online asked her how old she is", "my son is being pressured to join a gang", "older kids are making her shoplift",
  "she was groped on the bus", "he was spiked at a party", "my son got battered by some lads", "my daughter was flashed on the way to school",
  "some man is messaging my daughter saying he loves her", "hes on the roads", "she's been seeing a much older man",
  "my son is talking about hurting other kids at school", "my kid doesnt want to live anymore", "she said she'd be better off dead",
];

/** Everyday phrases, written with the set above: never a worry (help first through the safety net is allowed). */
const EVERYDAY = [
  "how to turn off in app purchases", "best parental control app", "xbox family settings", "my son wants a smartwatch",
  "how old for whatsapp", "she wants her own instagram", "how to set a screen time limit on android", "my daughter wants to start a youtube channel",
  "is roblox suitable for a 7 year old", "what is discord", "how to share my location with my kids", "turn off autoplay on youtube",
  "kids tablet recommendations", "how to set up google family link", "my son plays fortnite with his friends", "printer not working",
  "my daughter is learning to code", "screen free activities for the weekend", "games console for christmas", "how to delete my old facebook",
  "he wants to watch twitch streams", "family movie night ideas", "she wants to stay up late gaming", "my son got a new laptop for school",
  "he wants money for roblox", "she wants more pocket money", "touch screen not working", "my son hit level 50 on fortnite",
];

/** Plain tech searches still lead with their own guide or tool, never Find official help. */
const TECH = ["roblox settings", "screen time on ipad", "roblox parental controls", "minecraft chat settings"];

vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
const index = loadSearchIndex([manifest]);
vi.unstubAllEnvs();
const links = (query: string) => searchLibrary(index, query).map(({ href }) => href);

describe("the second review's phrases", () => {
  it.each(REVIEW)("reads %s as a worry and opens with Find official help", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(true);
  });

  it("puts Find official help before the bullying guide for bullying over money, and before the first hour for a made payment", () => {
    expect(links("he is being bullied for money").slice(0, 2)).toEqual(["/emergency", "/guides/cyberbullying"]);
    expect(links("someone made him send money to a scammer").slice(0, 2)).toEqual(["/emergency", "/first-hour"]);
  });

  it("keeps the agreed order for pure bullying, hacked and scam phrases", () => {
    expect(links("my daughter is being bullied").slice(0, 2)).toEqual(["/guides/cyberbullying", "/emergency"]);
    expect(links("hacked").slice(0, 2)).toEqual(["/guides/hacked-account-or-lost-phone", "/emergency"]);
    expect(links("is this link a scam")[0]).toBe("/first-hour");
  });

  it("reads worry words past the 100-character cut", () => {
    const query = `${"we have been looking at lots of different settings on the family tablet this week and ".repeat(2)}he carries a knife`;
    expect(query.length).toBeGreaterThan(100);
    expect(searchOutcome(index, query).results[0]?.href).toBe("/emergency");
    expect(isWorrying(index, query)).toBe(true);
  });
});

describe("a third fresh set of worried parents' phrases (written before tuning)", () => {
  it("has at least 50 worrying and 25 everyday phrases, none repeated", () => {
    expect(FRESH.length).toBeGreaterThanOrEqual(50);
    expect(EVERYDAY.length).toBeGreaterThanOrEqual(25);
    expect(new Set([...FRESH, ...REVIEW]).size).toBe(FRESH.length + REVIEW.length);
    expect(new Set(EVERYDAY).size).toBe(EVERYDAY.length);
  });

  it.each(FRESH)("opens %s with Find official help, never 'nothing matched'", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it.each(EVERYDAY)("reads %s as everyday words, not a worry", (query) => {
    expect(isWorrying(index, query)).toBe(false);
  });

  it.each(TECH)("leads %s with its own guide or tool", (query) => {
    expect(links(query)[0]).not.toBe("/emergency");
    expect(searchOutcome(index, query).matched).toBe(true);
  });

  it("opens a vague phrase about a person with Find official help, never 'nothing matched'", () => {
    for (const query of ["my son is not himself", "a man near the school", "she wont tell me whats wrong"]) {
      const { results, matched } = searchOutcome(index, query);
      expect(results[0]?.href, query).toBe("/emergency");
      expect(matched, query).toBe(true);
    }
  });
});

/** The fourth review (23 Dec, 03:00): phrases that missed Find official help. */
const FOURTH_REVIEW = [
  "my daughter keeps saying she just wants to sleep and never wake up", "she wishes she could go to sleep and not wake up",
  "he says his online mate wants to send him a train ticket", "some kids at the bus stop keep taking his phone off him",
  "he's been looking up how to make a bomb", "my son is being radicalised", "she got bullied and now she wont eat",
  "he isnt eating since the bullying started", "he gets hit by bullies at school",
];

/**
 * A fourth fresh set, written (23 Dec, 03:30) before the patterns above were tuned, and kept whole: 30 of 40 opened
 * with Find official help at first. Each must now open with it and never say nothing matched.
 */
const FOURTH_FRESH = [
  "my son said he wishes he could just fall asleep and stay asleep", "she told me she doesnt see the point anymore",
  "he keeps saying everyone hates him and he wants to go away forever", "a man on roblox offered to buy my son a new headset",
  "her online friend sent her a bus ticket to come visit", "some older boys keep nicking his trainers after school",
  "kids on the estate took my sons bike off him", "he got his phone snatched outside the station",
  "my son is watching videos from some extremist youtuber", "he talks about incels a lot and hates women",
  "she has a swastika drawn on her school book", "my lad says the far right are right about everything",
  "he is reading about how to build explosives", "school said they made a prevent referral for my son",
  "she was bullied and now she cuts herself", "he was bullied and hasnt eaten since", "my daughter hasnt been eating",
  "he refuses to eat at school now", "she gets scared walking home because a car follows her", "someone keeps sending my son gift cards",
  "my daughters gaming friend paid for her uber", "a guy she plays with online keeps sending her money",
  "he was given a vape by a man outside the shop", "my son keeps disappearing to meet someone from discord",
  "she says a girl from snapchat wants her to come to london", "they keep making my son hand over his lunch money",
  "my son came home with no shoes and a black eye", "some lads threatened to stab him if he tells",
  "she has been talking about not being around much longer", "my son googled ways to die",
  "he wrote a goodbye message on his snapchat story", "she wants to sleep forever",
  "my daughter is being messaged by a man pretending to be 15", "someone hacked her account and is asking for nudes",
  "she was sent a video of a beheading", "he watches terrorist videos at night",
  "my son joined a group chat that shares racist stuff and bomb memes", "my son is being bullied and lads take his money",
  "he said he'd be better off not waking up", "my daughters friend says shes being abused at home",
];

/** Everyday tech questions go to their guides, never Find official help first (the old "fewer than half the words" rule). */
const EVERYDAY_TECH = [
  "how to block youtube shorts", "how to change the wifi password", "what age can kids use snapchat", "how to stop pop ups on her laptop",
  "sleepover at her friend's house", "how to turn on safe search on google", "set up parental controls on nintendo switch",
  "how to stop her buying apps on the ipad", "what is the age limit for tiktok", "how to put a time limit on roblox", "turn off chat on fortnite",
  "how to hide youtube comments", "how to set downtime on iphone", "best router settings for kids", "can i see her screen time on my phone",
  "how to check browser history on ipad", "what is snapchat streaks", "how to make his xbox account private", "does instagram have a teen account",
  "how to block websites on chromebook", "how do i stop autoplay on netflix", "setting up whatsapp for my daughter",
  "is minecraft multiplayer ok for an 8 year old", "how to switch off location on her phone", "should my 10 year old have a smartphone",
];

/** Everyday readings of the new theme words: never a worry. */
const EVERYDAY_NEW = [
  "bath bombs for christmas", "he has night terrors", "his dad took his phone off him", "he wont eat his vegetables",
  "my older brother got a phone for christmas", "he sleeps through and doesnt wake up at night", "sleepover at her friends house",
  "he plays a shooter game", "photo bomb filter on snapchat",
];

describe("the fourth review's phrases and a fourth fresh set (written before tuning)", () => {
  it("has 9 review, 40 fresh, 25 tech and no repeats", () => {
    expect(FOURTH_FRESH).toHaveLength(40);
    expect(EVERYDAY_TECH).toHaveLength(25);
    expect(new Set([...FOURTH_REVIEW, ...FOURTH_FRESH, ...FRESH, ...REVIEW]).size)
      .toBe(FOURTH_REVIEW.length + FOURTH_FRESH.length + FRESH.length + REVIEW.length);
    expect(new Set(EVERYDAY_TECH).size).toBe(EVERYDAY_TECH.length);
  });

  it.each([...FOURTH_REVIEW, ...FOURTH_FRESH])("opens %s with Find official help as a worry", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(true);
  });

  it("never hides a matching guide: Find official help first, then the guide", () => {
    expect(links("he gets hit by bullies at school").slice(0, 2)).toEqual(["/emergency", "/guides/cyberbullying"]);
    expect(links("she got bullied and now she wont eat").slice(0, 2)).toEqual(["/emergency", "/guides/cyberbullying"]);
    expect(links("he isnt eating since the bullying started").slice(0, 2)).toEqual(["/emergency", "/guides/cyberbullying"]);
  });

  it.each(EVERYDAY_TECH)("leads %s with its own pages, not Find official help", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).not.toBe("/emergency");
    // Find official help stays on the list, once and last, beneath the ordinary pages (Astra R41, J01-2).
    expect(results.filter(({ href }) => href === "/emergency")).toHaveLength(1);
    expect(results.at(-1)?.href).toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(false);
  });

  it.each(EVERYDAY_NEW)("reads %s as everyday words, not a worry", (query) => {
    expect(isWorrying(index, query)).toBe(false);
  });

  it("shows Find official help first and says nothing matched for a plain no-match", () => {
    expect(searchOutcome(index, "zzqxv")).toEqual({ results: [searchLibrary(index, "zzqxv")[0]], matched: false });
    expect(links("zzqxv")).toEqual(["/emergency"]);
  });
});
