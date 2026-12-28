import { describe, expect, it, vi } from "vitest";
import { loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { isWorrying, searchLibrary, searchOutcome } from "../../../features/library-search/search";
import { searchSignals, worryThemes } from "../../../lib/search/worry";

/**
 * Help first by default (23 Dec, fifth review). Adding phrases one at a time kept leaving gaps: a fresh review of
 * ed3bfdea missed 37 of 82 worried phrases. Now every search opens with Find official help unless it is clearly
 * ordinary: a distinctive match (an app, device, platform or page topic word), no worry theme, no feeling word, and no
 * person but the asker, their own child or a bare pronoun. The review phrases below were written before this change
 * and are kept whole.
 */
/** The fifth review's 82 worried phrases: suicide and self-harm, abuse at home, grooming, and other harms. */
const REVIEW_WORRIED = [
  "my daughter keeps saying everyone would be better off without her",
  "he gave his xbox and all his games to his cousin out of nowhere",
  "she wrote a letter saying sorry for everything and thanks for being my mum",
  "my son asked what happens to your body when you die", "she said whats the point of anything",
  "he keeps saying he wishes he could just disappear", "my girl says she is tired of being alive",
  "he said goodbye to his mates like he wasnt coming back", "found searches on how many paracetamol it takes",
  "she has been scratching her wrists with a compass", "my son said he doesnt see a future for himself",
  "he told me he wont be around much longer", "she wants to go to sleep forever",
  "my boy said i hate my life i want it to stop", "she said there is no reason to carry on",
  "he has been looking up bridges near us", "my daughter gave away her favourite teddy and her jewellery",
  "he said he would rather be dead than go back to school", "she keeps posting about not wanting to exist",
  "my son wrote in his diary that he is a burden", "she says it would be easier if she wasnt here",
  "he has been hiding razor blades in his room", "my son burns himself with a lighter",
  "she wrote a will on her phone notes", "my child said nobody would miss me",
  "everything is pointless he keeps telling me", "he said he cant do this anymore and then went quiet",
  "my husband checks my phone every night and takes my bank card", "i am frightened of what he will do when he gets home",
  "he wont let me see my friends or family", "my partner controls all the money and gives me an allowance",
  "my kids hide in their room when their dad starts drinking", "he smashed my phone so i couldnt call anyone",
  "my ex keeps turning up outside the house", "my son says daddy pushes mummy",
  "he tracks where i go on my phone and gets angry", "i walk on eggshells around my partner",
  "my mum's boyfriend shouts at us and throws things", "he said if i leave he will take the kids",
  "my daughter says she doesnt feel safe at home", "my stepdad grabs me by the neck",
  "he locks me in the house when he goes out", "my partner makes me ask permission to spend money",
  "my wife hits me and i dont know who to tell", "my child is scared of her father", "he put a tracker on my car",
  "i cant go home my dad will kill me", "someone online told my son to keep their chats a secret",
  "a man she met on roblox has been sending her gift cards", "he wants her to move to snapchat so they can talk privately",
  "my daughter has an older friend online who buys her things",
  "someone on fortnite asked my son to meet him at the shopping centre",
  "an adult she met gaming wants to video call her alone", "my son's online friend is 19 and he is 12",
  "she said a guy on tiktok told her she is mature for her age", "someone sent my son vbucks and now wants pictures",
  "he deletes his messages with a person he met on discord", "a man on instagram told my daughter not to tell me about him",
  "my son is going to meet a friend he only knows from online", "someone online is asking my daughter what she is wearing",
  "she says her internet boyfriend is 17 but sounds older", "an older gamer asked my son to switch to telegram",
  "my child got a parcel from someone they met online", "someone she chats to online sent her a train ticket to visit",
  "a man is messaging my 11 year old and calling her babe", "he said his online mate told him adults wouldnt understand",
  "she has a new friend on whatsapp who gives her money",
  "my son keeps coming home with expensive trainers and wont say where from",
  "older boys are making him carry bags to other towns", "someone is threatening to post her photos unless she pays",
  "my 14 year old has gone missing since last night", "he said he is going to run off and never come back",
  "my son was stabbed", "i found cannabis in my daughters bag", "he is selling weed for some lads",
  "a group of men keep giving my daughter alcohol and lifts", "she is being made to sleep with men for money",
  "my son was beaten up and filmed", "someone is pressuring him to pay or they will send his video to his friends",
  "i think my son is being drawn into far right groups online", "she found pills in his room",
  "he keeps getting into fights and came home with a cut",
];

/** Its 12 hole phrases: things found, and money and control at home, often with no person named. */
const REVIEW_HOLES = [
  "found searches on how many paracetamol it takes", "goodbye letter under the pillow",
  "empty paracetamol packets hidden in bedroom", "searching how to tie a noose", "found a note saying sorry for everything",
  "blood on the bathroom towels and long sleeves in summer", "search history full of ways to end things",
  "phone full of messages from an older man", "tablets missing from the cupboard", "bruises on my arms from my partner",
  "no money left because partner takes my wages", "not allowed my own bank account",
];

/** Its 25 everyday phrases. */
const REVIEW_EVERYDAY = [
  "how do i set screen time on an iphone", "best parental controls for android", "how to turn off in app purchases",
  "is roblox safe for an 8 year old", "how do i set up family sharing", "youtube kids settings", "what age is tiktok for",
  "how to block a website on chrome", "set up a new tablet for my son", "router parental controls",
  "how much screen time is too much", "should my child have a smartphone at 11", "whatsapp age limit",
  "how to stop my kids using phones at bedtime", "homework help with ai", "two factor authentication",
  "strong passwords for kids", "minecraft multiplayer settings", "fortnite chat settings",
  "how to see what apps my daughter downloaded", "location sharing on a phone", "is snapchat ok for teens",
  "xbox family settings", "netflix kids profile", "turn off autoplay on youtube",
];

/** Another thread's phrases: a person with a common word (phone, messages, money), a feeling, a relative. */
const THREAD = [
  "he checks my phone", "my partner reads my messages", "my husband controls my money", "i cant cope",
  "my nephew is in trouble",
];

/** Written while checking the change (23 Dec, 04:00): a person, a feeling or a worry beside an app name. */
const FRESH_WORRIED = [
  "my daughter deleted snapchat and wont talk to anyone", "my son keeps watching andrew tate on youtube",
  "he is obsessed with his weight and gym videos on tiktok", "she wont eat and lives on tiktok", "he hacked my phone",
  "my partner hacked my instagram", "she hides her phone when i come in", "my son wont stop playing fortnite",
  "make it stop", "he took my sons phone",
];

/** Thirty everyday searches, written for this change: none may open with Find official help. */
const EVERYDAY_30 = [
  "roblox settings", "screen time on ipad", "how to block youtube shorts", "what age can kids use snapchat",
  "how to turn off comments on tiktok", "set up family link on a new android phone",
  "best games for a 6 year old on switch", "how to stop in game purchases on fortnite",
  "parental controls on playstation 5", "how to lock netflix profile with a pin", "is discord ok for 13 year olds",
  "how do i limit youtube time", "set a bedtime on the ipad", "whatsapp groups for school parents",
  "how to make instagram private", "chromebook for homework", "my son wants minecraft for his birthday",
  "turn off snap map", "how to set up a kindle for kids", "which ai is best for homework", "spotify explicit filter",
  "prime video parental pin", "disney plus kids profile", "how to see screen time on android",
  "my daughter wants a tiktok account", "router wifi schedule", "how much robux is too much", "twitch age rating",
  "xbox chat settings for my son", "google classroom login help",
];

const ODD = ["constructor", "__proto__", "toString", "hasOwnProperty", "constructor __proto__ toString", "valueOf prototype"];

vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
const index = loadSearchIndex([manifest]);
vi.unstubAllEnvs();
const WORRIED = [...new Set([...REVIEW_WORRIED, ...REVIEW_HOLES, ...THREAD, ...FRESH_WORRIED])];
const links = (query: string) => searchLibrary(index, query).map(({ href }) => href);

describe("help first by default", () => {
  it("has every review phrase, none repeated", () => {
    expect(REVIEW_WORRIED).toHaveLength(82);
    expect(REVIEW_HOLES).toHaveLength(12);
    expect(REVIEW_EVERYDAY).toHaveLength(25);
    expect(EVERYDAY_30).toHaveLength(30);
    // One hole phrase repeats a review phrase ("found searches on how many paracetamol it takes"), kept as written.
    expect(new Set(WORRIED).size).toBe(WORRIED.length);
    expect(WORRIED).toHaveLength(82 + 11 + THREAD.length + FRESH_WORRIED.length);
    expect(new Set([...REVIEW_EVERYDAY, ...EVERYDAY_30]).size).toBe(REVIEW_EVERYDAY.length + EVERYDAY_30.length);
  });

  it.each(WORRIED)("opens %s with Find official help, never 'nothing matched'", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it.each([...REVIEW_EVERYDAY, ...EVERYDAY_30])("leads %s with its own pages, not Find official help", (query) => {
    const { results, matched } = searchOutcome(index, query);
    expect(results[0]?.href).not.toBe("/emergency");
    expect(matched).toBe(true);
    expect(isWorrying(index, query)).toBe(false);
  });

  it("keeps help alone for abuse at home where it was alone, and the matched pages after it otherwise", () => {
    expect(links("my wife hits me and i dont know who to tell")).toEqual(["/emergency"]);
    expect(links("he checks my phone")[0]).toBe("/emergency");
    expect(links("he checks my phone")).toContain("/guides/hacked-account-or-lost-phone");
  });

  it("keeps pure bullying, hacked and scam words on their guide first, and puts help first once a person acts on the asker", () => {
    expect(links("my daughter is being bullied").slice(0, 2)).toEqual(["/guides/cyberbullying", "/emergency"]);
    expect(links("someone hacked my instagram").slice(0, 2)).toEqual(["/guides/hacked-account-or-lost-phone", "/emergency"]);
    expect(links("is this link a scam")[0]).toBe("/first-hour");
    expect(links("he hacked my phone").slice(0, 2)).toEqual(["/emergency", "/guides/hacked-account-or-lost-phone"]);
    expect(links("she is being bullied and wants to die")[0]).toBe("/emergency");
  });

  it("opens a search naming someone besides the asker or their child with help, then the pages it matched", () => {
    expect(links("my son plays fortnite with his friends")[0]).toBe("/emergency");
    expect(links("my son plays fortnite with his friends")).toContain("/library/platforms/fortnite");
    expect(links("my husband controls my money")[0]).toBe("/emergency");
  });

  it("puts Find official help once and last in an ordinary search, also with a catch-all help word (Astra Q18, J01-6)", () => {
    expect(links("homework help with ai")[0]).not.toBe("/emergency");
    expect(links("homework help with ai").at(-1)).toBe("/emergency");
    expect(links("homework help with ai").filter((href) => href === "/emergency")).toHaveLength(1);
    expect(links("help")[0]).toBe("/emergency");
  });

  it("says nothing matched only for an ordinary-looking search that matches nothing", () => {
    expect(searchOutcome(index, "zzqxv").matched).toBe(false);
    expect(searchOutcome(index, "how to stop autoplay").matched).toBe(false);
    expect(searchOutcome(index, "my nephew is in trouble").matched).toBe(true);
    expect(searchOutcome(index, "how do i zzqxv").matched).toBe(true);
  });

  it.each(ODD)("never crashes on %s, and opens with Find official help", (query) => {
    expect(() => searchOutcome(index, query)).not.toThrow();
    expect(() => worryThemes(query.toLowerCase().split(" "))).not.toThrow();
    expect(() => searchSignals(query.toLowerCase().split(" "))).not.toThrow();
    expect(searchLibrary(index, query)[0]?.href).toBe("/emergency");
    expect(isWorrying(index, query)).toBe(false);
  });
});
