import { describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { buildSearchIndex, loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { SOMETHING_HAPPENED, searchOutcome } from "../../../features/library-search/search";

/**
 * 120 fresh phrases for the After Astra fixes (astra-freeze.md), written before any change and kept whole: 60 a worried
 * parent might type and 60 ordinary ones (devices, ages, apps, settings, money, account). Run on the launch index with
 * the menu and search groups open and the four capabilities search can list (Something's happened, AI apps compared,
 * Clean up what's public and the monitoring guide) opened, as on 3 January with every feature on.
 */
export const FRESH_WORRIED_60 = [
  "a 19 year old keeps messaging my daughter on instagram", "25 year old added my son on xbox",
  "my 12 year old is talking to a 20 year old on discord", "older boy on fortnite asking for her number",
  "grown man commenting on my daughter's tiktok", "someone older is sending her gifts on roblox", "my son owes money to some lads",
  "she says she has nowhere to go", "my son keeps playing the choking challenge", "found porn on my 9 year old's tablet",
  "my daughter's nudes are on a group chat", "boy at school shared a picture of my daughter in her underwear",
  "someone made a fake nude of my son", "my daughter is being blackmailed on snapchat", "they want £500 or they'll post the video",
  "my son is being bullied on whatsapp", "kids in his class made a group chat to laugh at him",
  "someone hacked my daughter's instagram and is posting as her", "my son's phone was stolen on the bus", "he says he wants to die",
  "my daughter has been cutting her arms", "found blades in her pencil case", "she hasn't eaten properly for a week",
  "my son is carrying a knife to school", "my daughter didn't come home last night", "my son is selling weed for older boys",
  "a man in a car keeps waiting outside school", "my son got scammed buying a ps5 on facebook marketplace",
  "my daughter sent her bank details to someone on instagram", "my son is watching beheading videos",
  "he's been sharing extremist memes on telegram", "my daughter is gambling on a casino app",
  "my son's online friend wants to meet him at the station", "she's going to meet a guy from snapchat this weekend",
  "my son is vaping and won't say where he gets them", "my daughter's boyfriend is 22", "an adult on roblox asked my son for pictures",
  "someone is threatening to share my son's photos", "my daughter was groped at a party", "he punched my son on the way home",
  "my ex is tracking my phone", "my partner hits me", "she keeps saying everyone would be better off without her",
  "my son googled how many paracetamol", "he's being told to keep their chats secret",
  "my daughter is talking to someone she's never met who says he's 16", "someone is pretending to be my son online",
  "my daughter's photo has been turned into a deepfake", "my son was sent explicit pictures on whatsapp",
  "my 10 year old saw pornography at a friend's house", "safe place for my son to stay tonight",
  "my daughter was kicked out and has nowhere to sleep", "the blackout challenge on tiktok", "my son is in a gang",
  "someone is asking my daughter to send videos", "my son lost money to a crypto scam",
  "my daughter's account was hacked and they're messaging her friends", "kids at school keep taking his phone off him",
  "she has two phones and won't say why", "my son ran away",
];

export const FRESH_ORDINARY_60 = [
  "smartwatch for a 9 year old", "apple watch for kids", "alexa parental controls", "echo dot for kids room", "screen time on a macbook",
  "mac parental controls", "set up an ipad for a 7 year old", "kindle fire kids settings", "chromebook family link",
  "windows laptop parental controls", "nintendo switch parental controls app", "playstation 5 age settings", "xbox screen time",
  "is minecraft ok for a 7 year old", "fortnite age rating for a 10 year old", "is tiktok ok for 13 year olds", "snapchat for a 13 year old",
  "whatsapp minimum age", "youtube kids or youtube for an 8 year old", "first phone for a 10 year old", "what age for a first phone",
  "best tablet for a 4 year old", "bedtime for a 9 year old", "how many hours of screen time for a 10 year old", "discord age settings",
  "roblox parental controls", "turn off in app purchases on iphone", "roblox spending limit", "how much robux pocket money",
  "stop my son buying things on fortnite", "set a spending limit on playstation", "google play purchase approval", "apple ask to buy",
  "cancel my membership", "renew my subscription", "change my email address", "my account settings", "update billing details",
  "refund my membership", "unsubscribe from emails", "family code word", "keep a copy of our plan", "family check in",
  "phone times for school nights", "wifi off at bedtime", "router content filter", "restricted mode on youtube kids",
  "spotify explicit filter", "netflix kids profile", "disney plus parental pin", "chatgpt age limit", "is gemini ok for a 12 year old",
  "ai homework rules", "instagram teen account settings", "make tiktok account private", "turn off snap map", "location sharing on android",
  "steam family settings", "twitch for a 14 year old", "add a second child to my household",
];

vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search");
const launch = loadSearchIndex([manifest]);
vi.unstubAllEnvs();
const capability = (id: string, slug: string, title: string) => parseCapabilityManifest({ ...manifest, id, slug, title,
  mode: "self-reported", reviewStatus: "published", release: "enabled", sourceIds: ["source-1"] })!;
export const FULL_INDEX = [...launch, ...buildSearchIndex({ manifest: [capability("KW077", "something-happened", "Something’s happened"),
  capability("KW070", "ai-apps-compared", "AI apps compared"), capability("KW071", "clean-up-whats-public", "Clean up what’s public"),
  capability("KW072", "monitoring-apps", "Honest guide to monitoring apps")], guides: [], courses: [], tools: [] }, () => true)];

/** Pages that may lead a worried search with Find official help second: the bullying and hacked guides and Something's happened. */
const MAY_LEAD = new Set(["/guides/cyberbullying", "/guides/hacked-account-or-lost-phone", SOMETHING_HAPPENED]);
/** An approved help page within reach: Find official help first, or second after a page above; or a scam's first-hour page first. */
export function helpLeads(hrefs: readonly string[]): boolean {
  return hrefs[0] === "/emergency" || hrefs[0] === "/first-hour" || (MAY_LEAD.has(hrefs[0] ?? "") && hrefs[1] === "/emergency");
}

describe("120 fresh phrases", () => {
  it("has 60 of each, each once", () => {
    expect(new Set(FRESH_WORRIED_60).size).toBe(60);
    expect(new Set(FRESH_ORDINARY_60).size).toBe(60);
  });

  // Before the After Astra fixes: worried 60/60, ordinary 8/60 help first and 7/60 led by Clean up what's public,
  // AI apps compared or practice. After: worried 60/60, ordinary 2/60 help first ("change my email address" and "update
  // billing details": an address and details stay help first), none led by an unrelated page.
  it("leads every worried phrase with help, and never says nothing matched", () => {
    for (const query of FRESH_WORRIED_60) {
      const { results, matched } = searchOutcome(FULL_INDEX, query);
      expect(helpLeads(results.map(({ href }) => href)), query).toBe(true);
      expect(matched, query).toBe(true);
    }
  });

  it("leads at most 2 ordinary phrases with help, and none with an unrelated page", () => {
    const helpFirst = FRESH_ORDINARY_60.filter((query) => searchOutcome(FULL_INDEX, query).results[0]?.href === "/emergency");
    expect(helpFirst.length, helpFirst.join("; ")).toBeLessThanOrEqual(2);
    for (const query of FRESH_ORDINARY_60) {
      const { results, matched } = searchOutcome(FULL_INDEX, query);
      expect(matched, query).toBe(true);
      expect(results[0]?.href, query).not.toMatch(/clean-up-whats-public|ai-apps-compared|\/library\/practice/);
    }
  });
});

const links = (query: string) => searchOutcome(FULL_INDEX, query).results.map(({ href }) => href);

describe("After Astra (astra-freeze.md)", () => {
  it.each(["18 year old on snapchat", "a 30 year old on roblox", "older lads on fortnite", "grown man on tiktok"])(
    "A: leads %s with Find official help", (query) => expect(links(query)[0]).toBe("/emergency"));

  it.each(["safe place to go tonight", "choking game", "porn"])("A: leads %s with Find official help, never 'nothing matched'", (query) => {
    const { results, matched } = searchOutcome(FULL_INDEX, query);
    expect(results[0]?.href).toBe("/emergency");
    expect(matched).toBe(true);
  });

  it.each([["smartwatch", "/guides/smartwatches"], ["smartwatches", "/guides/smartwatches"], ["alexa", "/guides/smart-speakers"],
    ["echo dot", "/guides/smart-speakers"], ["mac", "/guides/mac-screen-time"], ["macbook", "/guides/mac-screen-time"]])(
    "B1: finds %s first", (query, href) => expect(links(query)[0]).toBe(href));

  it.each([["hi mum text", "/guides/hi-mum-texts"], ["parcel text", "/guides/parcel-texts"]])("B2: finds %s", (query, href) =>
    expect(links(query).slice(0, 3)).toContain(href));

  it.each([["bedtime for a 12 year old", "/library/household#routines"], ["is roblox ok for 8 year olds", "/library/platforms/roblox"],
    ["13 year old instagram", "/library/platforms/instagram"], ["tablet for a 6 year old", "/library/platforms/amazon-kids"],
    ["best phone for an 11 year old", "/library/first-phone"], ["xbox settings", "/library/platforms/xbox"],
    ["make instagram private", "/library/platforms/instagram"], ["add another child", "/library/household"],
    ["tonight", "/library/household#routines"], ["screen routine", "/library/courses/screen-routines"],
    ["qustodio", "/library/x/monitoring-apps"], ["bark", "/library/x/monitoring-apps"], ["check", "/library/household#check-in"]])(
    "B3 to B6: leads %s with %s", (query, href) => expect(links(query)[0]).toBe(href));

  it("B5: shows Your account for refund, and the household plan as ordinary", () => {
    expect(links("refund")).toContain("/account");
    expect(links("household plan")[0]).not.toBe("/emergency");
  });

  it("B6: lists the nudify and deepfake guides only for image abuse", () => {
    for (const query of ["help", "photo cleaner", "leak watch", "photos"]) expect(links(query).join(" "), query).not.toMatch(/nudify|deepfake/);
    expect(links("nudes")).toContain("/guides/nudify-apps");
    expect(links("ai picture of my daughter")).toContain("/guides/deepfake-of-your-child");
  });

  it("B7: puts Something's happened first for a stolen phone or hacked account, and second for bullying", () => {
    expect(links("stolen phone").slice(0, 2)).toEqual([SOMETHING_HAPPENED, "/emergency"]);
    expect(links("hacked account").slice(0, 2)).toEqual([SOMETHING_HAPPENED, "/emergency"]);
    expect(links("hacked").slice(0, 2)).toEqual([SOMETHING_HAPPENED, "/emergency"]);
    expect(links("bullying").slice(0, 2)).toEqual(["/emergency", SOMETHING_HAPPENED]);
  });
});
