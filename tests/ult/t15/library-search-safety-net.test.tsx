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
