import React from "react";
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideFinderView, whoIsLooking } from "../components/GuideFinder";
import { getPlatformCatalogue } from "../lib/catalogue";
import { claims } from "../content/claims/register.json";
import { askWhich, findGuides, isGuideName, noGuide, FREE_GUIDES, guideHref, GUIDE_GROUPS, GUIDE_LIST, guidesFor } from "../lib/member/guide-list";
import { AI_TOOLS, APPS, DEVICES, keys } from "../lib/household/catalogue";
import { startMap, updatePerson } from "../lib/household/state";

const slugs = [...getPlatformCatalogue().map(({ slug }) => slug), ...FREE_GUIDES];
const family = (children: ("5-10" | "11-12" | "13-14")[] = ["11-12"]) => startMap({ adults: [], children, older: [] }, "2026-12-22");
const page = (map: ReturnType<typeof family> | null, ready = true) =>
  renderToStaticMarkup(<GuideFinderView slugs={slugs} ready={ready} household={map && { map, viewer: null }} />);
const yours = (html: string) => html.slice(0, html.indexOf('role="search"'));

beforeEach(() => vi.stubEnv("KEEPWISE_RELEASE", "r1"));
afterEach(() => vi.unstubAllEnvs());

describe("the list of guides", () => {
  it("lists every guide once, by a short name of its own, in one of the groups", () => {
    expect(Object.keys(GUIDE_LIST).sort()).toEqual([...slugs].sort());
    expect(new Set(Object.values(GUIDE_LIST).map(({ name }) => name)).size).toBe(slugs.length);
    for (const { name, group } of Object.values(GUIDE_LIST)) {
      expect(name.length).toBeLessThanOrEqual(32);
      expect(GUIDE_GROUPS).toContain(group);
    }
    const html = page(null);
    for (const slug of slugs) expect(html.split(`href="${guideHref(slug)}"`)).toHaveLength(2);
  });

  it("shows no working notes", () => {
    expect(page(null)).not.toMatch(/metadata|editorial|unknown|topic tag|coverage|source consulted|structured/i);
  });
});

describe("finding a guide by name", () => {
  const first = (query: string) => findGuides(slugs, query)[0];
  it.each([
    ["snap", "snapchat"], ["insta", "instagram"], ["you tube", "youtube"], ["YOUTUBE KIDS", "youtube-kids"], ["whats app", "whatsapp"],
    ["iphone", "apple-screen-time"], ["screen time", "apple-screen-time"], ["android", "google-family-link"], ["wifi", "broadband-router"],
    ["Wi-Fi", "broadband-router"], ["EA Account", "ea-account"], ["Ubisoft Connect", "ubisoft-connect"], ["Roblox parental controls", "roblox"],
    ["all consoles", "game-consoles"], ["kids ipad", "apple-screen-time"], ["roblox parent controls", "roblox"], ["youtube kids parental controls", "youtube-kids"], ["tiktok app parental controls", "tiktok"],
    ["apple parental controls", "apple-screen-time"], ["google parental controls", "google-family-link"], ["microsoft parental controls", "windows-family-safety"], ["amazon parental controls", "amazon-kids"], ["hay day", "supercell-games"], ["microsoft teams", "teams-education"], ["macOS", "mac-screen-time"], ["macbook", "mac-screen-time"], ["kindle", "kindle-e-reader"], ["kindle kids", "kindle-e-reader"], ["Kindle Kids parental controls", "kindle-e-reader"], ["kindle paperwhite kids", "kindle-e-reader"], ["kindle colorsoft kids", "kindle-e-reader"], ["kindel", "kindle-e-reader"], ["fire tablet kids", "amazon-kids"],
    ["amazon echo", "smart-speakers"], ["echo dot", "smart-speakers"], ["apple tv", "apple-tv"], ["steam deck", "steam"], ["epic games", "epic-account"], ["fire tablet", "amazon-kids"], ["samsung", "google-family-link"], ["ipad", "apple-screen-time"], ["tik tok", "tiktok"],
    ["watsapp", "whatsapp"], ["instgram", "instagram"], ["robolx", "roblox"], ["youtbue", "youtube"], ["family link", "google-family-link"],
    ["tiktok app", "tiktok"], ["iphone 15 pro", "apple-screen-time"], ["parental controls on iphone", "apple-screen-time"], ["roblox game", "roblox"], ["fortnight", "fortnite"], ["robux", "roblox"], ["brawl stars", "supercell-games"], ["chat gpt", "chatgpt"],
    ["disney+", "disney-plus"], ["disney plus", "disney-plus"], ["bereal", "pinterest-bereal"], 
  ])("%s opens %s", (query, slug) => expect(first(query)).toBe(slug));

  it.each(["porn", "block website", "parental controls", "adult content", "downtime"])("%s finds the phone settings", (query) => {
    expect(findGuides(slugs, query)).toEqual(expect.arrayContaining(["apple-screen-time", "google-family-link"]));
  });

  it.each(["set up parental controls", "my parental controls", "kids parental controls", "app parental controls", "online parental controls", "how to set up parental controls for my child"])(
    "%s means the settings on their devices", (query) => expect(findGuides(slugs, query)).toEqual(findGuides(slugs, "parental controls")));

  it("puts a name that starts with the words before one that only mentions them", () => {
    expect(findGuides(slugs, "pc")).toEqual(["windows-family-safety"]);
    expect(findGuides(slugs, "you").slice(0, 3)).toEqual(["youtube", "youtube-kids", "youtube-supervised"]);
  });

  it("starts with the set-up steps for every console, then that console's own guide", () => {
    for (const [query, slug] of [["ps5", "playstation"], ["PS5 parental controls", "playstation"], ["playstation 5", "playstation"], ["xbox", "xbox"],
      ["x box", "xbox"], ["xbox one", "xbox"], ["xbox series x", "xbox"], ["xbox series s parental controls", "xbox"], ["xbox parental control", "xbox"],
      ["switch", "nintendo-switch"], ["nintendo switch 2", "nintendo-switch"]])
      expect(findGuides(slugs, query).slice(0, 2), query).toEqual(["game-consoles", slug]);
  });

  it("asks which service for PC games, and never picks Steam", () => {
    for (const query of ["PC games", "pc games parental controls", "Gaming PC", "gaming laptop", "games on my computer", "how to set up pc gaming", "games for pc", "games for my computer", "pc games time limits", "how to block pc games", "pc games spending", "pc games chat", "family pc games", "pc games settings", "pc games for kids", "gaming laptop for kids", "how to play pc games", "switch off pc games", "star wars pc games"]) {
      expect(findGuides(slugs, query), query).toEqual(["windows-family-safety"]);
      expect(askWhich(query)?.options.map(({ slug }) => slug), query).toEqual(["steam", "epic-account", "ea-account", "ubisoft-connect"]);
    }
    for (const query of ["pc", "roblox", "steam", "games", "windows computer"]) expect(askWhich(query), query).toBeUndefined();
  });

  it("puts the Fire tablet guide first for Amazon Kids, and games for video games", () => {
    expect(findGuides(slugs, "amazon kids")[0]).toBe("amazon-kids");
    expect(findGuides(slugs, "video games")).toEqual(findGuides(slugs, "games"));
    expect(findGuides(slugs, "video games")).toContain("game-consoles");
  });

  it("says there's no guide for a product whose name is close to one we have", () => {
    for (const [query, name, general] of [["Google Pay", "Google Pay"], ["google pay parental controls", "Google Pay"], ["Google Voice", "Google Voice"],
      ["Sky Kids", "Sky Kids"], ["sky kids app", "Sky Kids"], ["Apple TV app", "the Apple TV app"], ["Apple TV+", "the Apple TV app"],
      ["PC Game Pass", "PC Game Pass", "windows-family-safety"], ["Grok", "Grok", "ai-chatbots"], ["Perplexity parental controls", "Perplexity", "ai-chatbots"],
      ["preplexity", "Perplexity", "ai-chatbots"], ["google  pay", "Google Pay"], ["sky  kids", "Sky Kids"], ["Spotify Kids", "Spotify Kids"], ["samsung kids", "Samsung Kids", "google-family-link"],
      ["khan academy kids", "Khan Academy Kids"], ["meet me", "MeetMe"], ["google play games", "Google Play Games"], ["connect 4", "Connect 4"]]) {
      expect(noGuide(query)?.name, query).toBe(name);
      expect(findGuides(slugs, query), query).toEqual(general ? [general] : []);
      expect(askWhich(query), query).toBeUndefined();
    }
    for (const query of ["Google Play", "Apple TV", "apple tv 4k", "Sky", "kids", "Xbox", "ChatGPT"]) expect(noGuide(query), query).toBeUndefined();
    expect(findGuides(slugs, "Google Play")).toEqual(["google-play"]);
    expect(findGuides(slugs, "Apple TV")).toEqual(["apple-tv"]);
  });

  it("asks where a voice assistant is, and names the guide when a PC game is named", () => {
    for (const query of ["voice assistant", "Google Assistant", "Google voice assistant"]) {
      expect(findGuides(slugs, query)).toEqual([]);
      expect(askWhich(query)?.options).toHaveLength(3);
    }
    for (const query of ["Roblox games on PC", "roblox pc games", "roblox on pc"]) {
      expect(findGuides(slugs, query), query).toEqual(["roblox"]);
      expect(askWhich(query), query).toBeUndefined();
    }
  });

  it("doesn't take a call for help as the name of a product", () => {
    for (const query of ["help", "help me", "I need help", "search", "child", "999", "call 999", "help me call 999", "call 112", "999!", "call 9 9 9", "call 0800 1111", "online safety", "child safety", "safety", "i message"]) expect(findGuides(slugs, query), query).toEqual([]);
    expect(findGuides(slugs, "help with roblox")).toEqual(["roblox"]);
  });

  it("knows device models by name", () => {
    for (const query of ["Fire HD 8", "fire hd 10 kids", "fire 7"]) expect(findGuides(slugs, query), query).toEqual(["amazon-kids"]);
    for (const query of ["iPhone SE", "iphone 16e", "iPhone X", "iphone xr"]) expect(findGuides(slugs, query)[0], query).toBe("apple-screen-time");
    for (const query of ["Nintendo Switch Lite", "switch oled"]) expect(findGuides(slugs, query), query).toEqual(["game-consoles", "nintendo-switch"]);
    expect(findGuides(slugs, "one plus 13")).toEqual(["google-family-link"]);
    for (const query of ["i phone 15", "i pad mini"]) expect(findGuides(slugs, query)[0], query).toBe("apple-screen-time");
    for (const query of ["my laptop", "kids laptop", "childs computer", "my pc", "laptop settings", "my laptop parental controls"])
      expect(findGuides(slugs, query), query).toContain("windows-family-safety");
    for (const query of ["Galaxy S24+", "Galaxy A55 5G", "OnePlus 13R", "pixel 8a", "samsung galaxy z fold 6", "z flip 6", "galaxy s24 fe", "galaxy s25 edge", "oneplus nord 4", "Pixel 9 Pro XL"])
      expect(findGuides(slugs, query), query).toEqual(["google-family-link"]);
    for (const query of ["iPad 10th generation", "iphone15"]) expect(findGuides(slugs, query)[0], query).toBe("apple-screen-time");
    expect(findGuides(slugs, "flip phone")).toEqual([]);
    for (const query of ["Amazon Kindle", "Amazon Kindle Kids"]) expect(findGuides(slugs, query)[0], query).toBe("kindle-e-reader");
    expect(findGuides(slugs, "Amazon Kids")[0]).toBe("amazon-kids");
    for (const query of ["Fall Guys PC game", "rocket league pc game"]) expect(findGuides(slugs, query), query).toEqual(["epic-account"]);
    expect(findGuides(slugs, "oneplus")).toEqual(["google-family-link"]);
    for (const query of ["screen time on phone", "block apps on phone", "parental controls on phone"])
      expect(findGuides(slugs, query), query).toEqual(expect.arrayContaining(["apple-screen-time", "google-family-link"]));
    for (const query of ["internet", "the internet", "internet parental controls"]) expect(findGuides(slugs, query), query).toContain("broadband-router");
    expect(findGuides(slugs, "internet safety")).toEqual([]);
    expect(findGuides(slugs, "clash of clans on pc")).toEqual(["supercell-games"]);
    expect(findGuides(slugs, "laptop time limits")).toEqual([]);
    expect(findGuides(slugs, "amazon kids+")).toEqual(["amazon-kids"]);
    expect(findGuides(slugs, "family safety")).toContain("windows-family-safety");
    expect(findGuides(slugs, "galaxy s24 ultra")).toEqual(["google-family-link"]);
  });

  it("treats only a guide's own name as sure, so any other answer keeps the help in view", () => {
    for (const query of ["Roblox", "roblox parental controls", "Google Play", "you tube", "Disney+"]) expect(isGuideName(query), query).toBe(true);
    for (const query of ["", "call", "messages", "robolx", "roblox chat", "kindle", "help"]) expect(isGuideName(query), query).toBe(false);
  });

  it("shows both kinds of phone when the maker isn't named", () => {
    for (const query of ["phone", "phones", "my sons phone", "phone parental controls"])
      expect(findGuides(slugs, query), query).toEqual(expect.arrayContaining(["apple-screen-time", "google-family-link"]));
    expect(findGuides(slugs, "utube")).toContain("youtube");
    expect(findGuides(slugs, "u tube")).toContain("youtube");
  });

  it("knows when someone else is looking, but not from a page still loading", () => {
    const map = {} as never;
    const keys = [{ view: "map", map, viewer: null }, { view: "map", map, viewer: "p2" }, { view: "empty" }, { view: "cleared" }, { view: "waiting" }, { view: "choose", adults: [] }]
      .map((display) => whoIsLooking(display as Parameters<typeof whoIsLooking>[0], true));
    expect(new Set(keys).size).toBe(6);
    expect(keys).not.toContain(undefined);
    expect(whoIsLooking({ view: "checking" }, true)).toBeUndefined();
    // Neither may keep what the last person typed.
    for (const view of ["starting", "error"] as const) expect(whoIsLooking({ view }, true)).toBe(view);
    // Without sharing nobody has said who they are, so it never counts as the same known adult.
    expect(whoIsLooking({ view: "map", map, viewer: null }, false)).toBe("map");
  });

  it("finds every guide in the catalogue by its full title", () => {
    for (const { slug, title } of getPlatformCatalogue().filter(({ coverage }) => coverage === "prepared-guide"))
      expect(findGuides(slugs, title), title).toContain(slug);
  });

  it("doesn't link to a help page nobody could open", () => {
    const urls = getPlatformCatalogue().map(({ source }) => source.providerUrl ?? "");
    expect(urls.concat(slugs.concat("kindle-e-reader").map((slug) => guideHref(slug) ?? "")).join(" ")).not.toMatch(/amazon\.co\.uk\/(gp|csad)|digprjsurvey/);
    expect(guideHref("kindle-e-reader")).toBeUndefined();
  });

  it("links to free guides that exist", () => {
    for (const slug of FREE_GUIDES) expect(existsSync(`content/guides/${slug}.mdx`)).toBe(true);
  });

  it("finds a guide for every app, AI tool and device on the household map", () => {
    const { missing } = guidesFor({ apps: keys(APPS), devices: [], ai: [] });
    for (const { label } of Object.values(APPS)) if (!missing.includes(label)) expect(findGuides(slugs, label), label).not.toEqual([]);
    for (const [id, label] of Object.entries(AI_TOOLS)) if (id !== "voice-assistant")
      expect(findGuides(slugs, label.replace(/ \(.*/, "")), label).toContain("ai-chatbots");
    for (const query of ["character ai", "meta ai", "grok", "claude", "perplexity"]) expect(findGuides(slugs, query)).toContain("ai-chatbots");
    expect(findGuides(slugs, "alexa")).toContain("smart-speakers");
    for (const [id, label] of Object.entries(DEVICES)) if (!["basic-phone", "landline", "pc-games", "android-tablet"].includes(id))
      expect(findGuides(slugs, label), label).not.toEqual([]);
  });

  it("finds every guide by its own short name, also with parental controls after it", () => {
    for (const slug of slugs) for (const end of ["", " parental controls"])
      expect(findGuides(slugs, slug.replace(/-/g, " ") + end), slug + end).toContain(slug);
  });

  it("shows a related guide beside the maker's own help, never instead of it", () => {
    expect(findGuides(slugs, "kindle")).toEqual(["kindle-e-reader", "amazon-kids"]);
    expect(findGuides(slugs, "epic games")).toEqual(["epic-account", "fortnite"]);
  });

  it("finds nothing for something we don't cover, or for no words", () => {
    for (const query of ["", "  ", "?!", "not-a-real-app", "facebook", "facebook app", "one drive", "find my friends", "monkey", "the app", "groomed", "<script>", "monkey parental controls", "X", "X parental controls", "x app", "locket", "locket app", "ring", "ring doorbell", "the x app"]) expect(findGuides(slugs, query)).toEqual([]);
  });
});

describe("your own child's apps", () => {
  it("opens a guide that exists for every app and device on the map, or says there isn't one", () => {
    const all = guidesFor({ apps: keys(APPS), devices: keys(DEVICES), ai: ["chatgpt"] });
    for (const { slug } of all.guides) expect(slugs).toContain(slug);
    expect(all.missing).toEqual(["Facebook", "Banking app"]);
    expect(all.guides.find(({ slug }) => slug === "apple-screen-time")?.label).toBe("iPhone and iPad");
    for (const [slug, label] of [["playstation", "PlayStation"], ["xbox", "Xbox"], ["nintendo-switch", "Nintendo Switch"], ["google-family-link", "Android phone"]])
      expect(all.guides).toContainEqual({ slug, label });
    expect(all.guides.filter(({ slug }) => slug === "ai-chatbots")).toHaveLength(1);
  });

  it("opens an AI tool's own guide, then the general one", () => {
    const ai = (id: "chatgpt" | "character-ai" | "grok" | "my-ai" | "claude") => guidesFor({ apps: [], devices: [], ai: [id] }).guides.map(({ slug }) => slug);
    expect(ai("chatgpt")).toEqual(["chatgpt", "ai-chatbots"]);
    expect(ai("character-ai")).toEqual(["ai-companions", "ai-chatbots"]);
    expect(ai("claude")).toEqual(["other-ai-apps", "ai-chatbots"]);
    expect(ai("grok")).toEqual(["ai-chatbots"]);
    expect(guidesFor({ apps: [], devices: [], ai: ["grok", "perplexity", "chatgpt"] }).missing).toEqual(["Grok", "Perplexity"]);
  });

  it("asks where a voice assistant is used, instead of assuming a speaker", () => {
    const { guides, unsure } = guidesFor({ apps: [], devices: [], ai: ["voice-assistant"] });
    expect(guides).toEqual([]);
    expect(unsure[0].options.map(({ slug }) => slug)).toEqual(["smart-speakers", "apple-screen-time", "google-family-link"]);
  });

  it("asks which one when a choice on the map could be several things", () => {
    const { guides, unsure, missing } = guidesFor({ apps: [], devices: ["android-tablet", "pc-games"], ai: [] });
    expect({ guides, missing }).toEqual({ guides: [], missing: [] });
    expect(unsure.map(({ options }) => options.map(({ slug }) => slug)))
      .toEqual([["google-family-link", "amazon-kids"], ["steam", "epic-account", "ea-account", "ubisoft-connect"]]);
    let map = family();
    map = updatePerson(map, map.people.find(({ role }) => role === "child")!.id, { devices: ["pc-games"] });
    expect(yours(page(map))).toContain("Which service do they play on?");
  });

  it("opens the Mac guide for a Mac", () => {
    expect(guidesFor({ apps: [], devices: ["mac"], ai: [] })).toEqual({ guides: [{ slug: "mac-screen-time", label: "Mac" }], unsure: [], missing: [] });
  });

  it("puts each child's apps above the box, apps before devices, and leaves adults out", () => {
    let map = family(["11-12", "13-14"]);
    const [one, two] = map.people.filter(({ role }) => role === "child");
    map = updatePerson(map, one.id, { apps: ["roblox"], devices: ["iphone"] });
    map = updatePerson(map, two.id, { apps: ["snapchat", "facebook"] });
    map = updatePerson(map, "p1", { apps: ["reddit"] });
    const top = yours(page(map));
    expect(top.indexOf(">Roblox<")).toBeGreaterThan(top.indexOf("Child 1"));
    expect(top.indexOf(">iPhone<")).toBeGreaterThan(top.indexOf(">Roblox<"));
    expect(top.indexOf(">Snapchat<")).toBeGreaterThan(top.indexOf("Child 2"));
    expect(top).toContain("No guide yet for Facebook.");
    expect(top).toContain("check who can contact your child");
    expect(top.indexOf("call 999 now.")).toBeGreaterThan(0);
    expect(top.indexOf("call 999 now.")).toBeLessThan(top.indexOf('href="/emergency"'));
    expect(top.indexOf('href="/emergency"')).toBeLessThan(top.indexOf("<details"));
    expect(top).toContain('href="/emergency"');
    expect(top).not.toContain("Reddit");
    expect(top).not.toContain("Add your child");
  });

  it("offers to add them when the map has none or there is no map", () => {
    expect(yours(page(null))).toContain('href="/library/household"');
    expect(yours(page(family()))).toContain('href="/library/household#the-map"');
    for (const map of [null, family()]) expect(yours(page(map))).toContain("Add your child’s apps");
  });

  it("offers adults without children nothing to add", () => {
    expect(yours(page(startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-22")))).not.toContain("Add your child");
  });

  it("says nothing about a map it can't show yet", () => {
    const html = renderToStaticMarkup(<GuideFinderView slugs={slugs} household={undefined} />);
    expect(yours(html)).not.toMatch(/Add your child|household/);
    expect(html).toContain("Snapchat");
  });

  it("stays hidden, without moving, until the map has been read", () => {
    expect(page(null, false)).not.toContain("data-ready");
    expect(page(null)).toContain("data-ready");
  });
});

describe("wording", () => {
  const rows = claims.filter((c) => c.owner === "KW-352/app-guides");
  it("is registered, and the page opens only once all of it is approved", () => {
    expect(rows).toHaveLength(10);
    for (const row of rows) for (const file of row.sources) {
      expect(existsSync(file)).toBe(true);
      for (const text of [row.wording, ...(row.fixedParts ?? [])]) expect(readFileSync(file, "utf8")).toContain(text);
    }
    expect(readFileSync("app/library/platforms/page.tsx", "utf8")).toContain('if (approved("app-guides"))');
  });
});
