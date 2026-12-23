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

  it("reports the counts", () => {
    const worried = FRESH_WORRIED_60.filter((query) => helpLeads(searchOutcome(FULL_INDEX, query).results.map(({ href }) => href)));
    const ordinaryHelpFirst = FRESH_ORDINARY_60.filter((query) => searchOutcome(FULL_INDEX, query).results[0]?.href === "/emergency");
    console.log(`worried help first or second: ${worried.length}/60; ordinary help first: ${ordinaryHelpFirst.length}/60`);
    console.log("worried misses:", FRESH_WORRIED_60.filter((query) => !worried.includes(query)));
    console.log("ordinary help first:", ordinaryHelpFirst);
    const nothing = FRESH_ORDINARY_60.filter((query) => !searchOutcome(FULL_INDEX, query).matched);
    const offTopic = FRESH_ORDINARY_60.filter((query) => /clean-up-whats-public|ai-apps-compared|practice/.test(searchOutcome(FULL_INDEX, query).results[0]?.href ?? ""));
    console.log("ordinary nothing matched:", nothing, "led by Clean up, AI apps compared or practice:", offTopic);
  });
});
