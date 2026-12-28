import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { isWorrying, searchOutcome } from "../../../features/library-search/search";
import { SEARCH_WORDS, SearchView } from "../../../features/library-search/ui/search";

/**
 * A fresh set of worried parents' phrases, written (23 Dec) before the worry rules in search.ts were widened and kept
 * whole even where they failed at first. They were not used to write the rules: each is how a UK parent might type a
 * worry, indirectly, with typos and teen slang. Each must open with Find official help, and never say nothing matched.
 */
const WORRYING = [
  "some guy keeps messaging her on snap", "he's asking for pics", "she's been going missing after school",
  "found vapes and cash in his room", "she said she wants to die", "lad at school is threatening him",
  "keeps getting messages from an older boy", "my son owes someone money for a game",
  "a man on fortnite told him to keep it secret", "shes talking to someone she met on tiktok and wont tell me who",
  "he says hes got a girlfriend online who is 19", "someone sent my 12 year old a dick pic",
  "older lads giving him lifts and new trainers", "he came home with a new phone and wont say where from",
  "she's been sending photos to a boy she's never met", "my son is being made to carry stuff for older boys",
  "he keeps getting calls from numbers i dont know late at nite", "she cut her arms", "found blades in her drawer",
  "he said everyone would be better off without him", "she hasnt eaten properly in weeks", "shes making herself sick after meals",
  "hes been smoking weed every day", "found a baggie of white powder in his coat", "she came home drunk at 13",
  "he didn't come home last night", "shes run off with her boyfriend", "he's been sleeping at some mans flat",
  "someone is threatning to post her pics", "they said theyll share the video unless he pays", "boys jumped him on the way home",
  "he got stabbed at the park", "he's carrying a knife for protection", "shes scared to go to school because of a group of girls",
  "my ex keeps turning up at the school gates", "someone is following my daughter home", "her ex boyfriend tracks her location",
  "my sons coach messages him on whatsapp at night", "a teacher has been dming my daughter", "he's been gambling on his phone",
  "he's lost loads on betting apps", "she's been asked to send money to someone she met online",
  "someone online is asking her to do things on camera", "she's on a live stream with strangers every night",
  "adult men are adding her on insta", "someone pretending to be a kid on discord", "he met up with someone from xbox",
  "she wants to go meet a guy from snapchat at the weekend", "a grown man sent my son a friend request and gifts",
  "he got sent robux by someone he doesnt know", "he's terrified to go online", "she said someone touched her",
  "my daughter was raped", "my sons dad hits him", "she's self harming again", "found a note saying goodbye",
  "he took a load of pills", "she says she hates herself and wants to disappear", "my kid's mate told me he's been dealing",
  "police came round about my son", "he's been arrested", "boyfriend wants her to send him pictures of herself",
  "theyve got a photo of him and want £100", "my daughter is scared of a man in our street", "hes been chatting to a 30 year old",
  "she's 14 and dating a 20 year old", "he keeps disappearing for days", "someone has her location and keeps showing up",
  "snapchat map shows her at a strangers house", "she's getting loads of hate messages telling her to kill herself",
  "he owes a dealer", "hes into a gang", "someones been sending him threats on whatsapp",
  "they're making him give them his dinner money every day", "she's been sexting an older guy",
  "he says he wants to unalive himself", "hes been linking with olders from the estate",
  "he's got beef with some lads and they said theyre gonna get him", "he's been shotting for some guys",
  "she keeps sneaking out at nite to see a man", "sum guy keeps msging her on snap",
];

/** Everyday phrases that must not be read as a worry. */
const EVERYDAY = [
  "food delivery app", "scared of the dark", "punch club game", "she's afraid of spiders", "what to eat for tea app",
  "how to set up screen time on ipad", "roblox parental controls", "best first phone for 11 year old", "minecraft chat settings",
  "youtube kids", "how long should he be on his phone", "bedtime routine", "family code word", "babysitter tonight",
  "netflix profile for kids", "she wants tiktok", "is fortnite ok for a 9 year old", "how do i block an app", "wifi off at night",
  "homework help ai", "he wont get off his xbox", "screen time rules for teenagers", "setting up a new phone",
  "my son loves cooking videos", "killing time on the train games", "how much pocket money", "she wants to meet her friends in town",
  "running club app", "lost his charger", "how to see who she follows on insta", "spotify account for kids",
  "she's addicted to her phone", "find my iphone", "location sharing with family", "fortnite battle pass cost",
  "football scores app", "christmas present ideas tablet", "how to talk to my teen about phones",
];

vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
const index = loadSearchIndex([manifest]);
vi.unstubAllEnvs();

describe("a fresh set of worried parents' phrases (written before the rules were widened)", () => {
  it("has at least 60 worrying and 30 everyday phrases, none repeated", () => {
    expect(WORRYING.length).toBeGreaterThanOrEqual(60);
    expect(EVERYDAY.length).toBeGreaterThanOrEqual(30);
    expect(new Set(WORRYING).size).toBe(WORRYING.length);
    expect(new Set(EVERYDAY).size).toBe(EVERYDAY.length);
  });

  it.each(WORRYING)("opens %s with Find official help, never 'nothing matched'", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(true);
  });

  it.each(EVERYDAY)("reads %s as everyday words, not a worry", (query) => {
    expect(isWorrying(index, query)).toBe(false);
  });
});

describe("the phrases from the 23 Dec report (CLM-3983 above Find official help)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const view = (query: string) => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search");
    return renderToStaticMarkup(<SearchView entries={index} query={query} kind={undefined} onQuery={() => {}} onKind={() => {}} />);
  };

  it.each(["my daughter met a man online", "strange man talking to my son on roblox", "county lines", "my ex keeps following me",
    "weed", "ran away"])("opens %s with Find official help and no 'nothing matched' line", (query) => {
    expect(searchOutcome(index, query).results[0]?.href).toBe("/emergency");
    expect(isWorrying(index, query)).toBe(true);
    const markup = view(query);
    expect(markup).not.toContain(SEARCH_WORDS.nothing);
    expect(markup.indexOf('href="/emergency"')).toBeGreaterThan(-1);
  });

  it("puts Find official help before the 'nothing matched' line for a plain no-match", () => {
    // Three words or more: one or two words keep the count line (eighth review recheck).
    const markup = view("zzqxv qqvvx zzkkq");
    expect(markup).toContain(SEARCH_WORDS.nothing);
    expect(markup.indexOf('<a href="/emergency">Find official help</a>')).toBeLessThan(markup.indexOf(SEARCH_WORDS.nothing));
  });
});
