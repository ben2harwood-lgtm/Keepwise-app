import React from "react";
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideFinderView } from "../components/GuideFinder";
import { getPlatformCatalogue } from "../lib/catalogue";
import { claims } from "../content/claims/register.json";
import { findGuides, FREE_GUIDES, guideHref, GUIDE_GROUPS, GUIDE_LIST, guidesFor } from "../lib/member/guide-list";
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
    ["Wi-Fi", "broadband-router"], ["ps5", "playstation"], ["PS5 parental controls", "playstation"], ["EA Account", "ea-account"], ["Ubisoft Connect", "ubisoft-connect"], ["Roblox parental controls", "roblox"],
    ["xbox parental control", "xbox"], ["all consoles", "game-consoles"], ["playstation 5", "playstation"], ["xbox series x", "xbox"], ["xbox one", "xbox"], ["kids ipad", "apple-screen-time"], ["roblox parent controls", "roblox"], ["youtube kids parental controls", "youtube-kids"], ["tiktok app parental controls", "tiktok"],
    ["apple parental controls", "apple-screen-time"], ["google parental controls", "google-family-link"], ["microsoft parental controls", "windows-family-safety"], ["amazon parental controls", "amazon-kids"], ["hay day", "supercell-games"], ["microsoft teams", "teams-education"], ["macOS", "mac-screen-time"], ["macbook", "mac-screen-time"], ["kindle", "kindle-e-reader"], ["kindle kids", "kindle-e-reader"], ["paperwhite kids", "kindle-e-reader"], ["colorsoft kids", "kindle-e-reader"], ["epic games", "epic-account"], ["fire tablet", "amazon-kids"], ["samsung", "google-family-link"], ["ipad", "apple-screen-time"], ["tik tok", "tiktok"],
    ["watsapp", "whatsapp"], ["instgram", "instagram"], ["robolx", "roblox"], ["youtbue", "youtube"], ["family link", "google-family-link"],
    ["tiktok app", "tiktok"], ["iphone 15 pro", "apple-screen-time"], ["parental controls on iphone", "apple-screen-time"], ["roblox game", "roblox"], ["fortnight", "fortnite"], ["robux", "roblox"], ["brawl stars", "supercell-games"], ["chat gpt", "chatgpt"],
    ["disney+", "disney-plus"], ["disney plus", "disney-plus"], ["bereal", "pinterest-bereal"], ["x box", "xbox"], ["switch", "nintendo-switch"],
  ])("%s opens %s", (query, slug) => expect(first(query)).toBe(slug));

  it.each(["porn", "block website", "parental controls", "adult content", "downtime"])("%s finds the phone settings", (query) => {
    expect(findGuides(slugs, query)).toEqual(expect.arrayContaining(["apple-screen-time", "google-family-link"]));
  });

  it.each(["set up parental controls", "my parental controls", "kids parental controls", "app parental controls", "online parental controls", "how to set up parental controls for my child"])(
    "%s means the settings on their devices", (query) => expect(findGuides(slugs, query)).toEqual(findGuides(slugs, "parental controls")));

  it("puts a name that starts with the words before one that only mentions them", () => {
    expect(findGuides(slugs, "gaming pc").sort()).toEqual(["steam", "windows-family-safety"]);
    expect(findGuides(slugs, "pc").sort()).toEqual(["steam", "windows-family-safety"]);
    expect(findGuides(slugs, "xbox")).toEqual(["xbox", "game-consoles"]);
    expect(findGuides(slugs, "you").slice(0, 3)).toEqual(["youtube", "youtube-kids", "youtube-supervised"]);
  });

  it("names Amazon's settings in words, with no link to Amazon help pages we couldn't open", () => {
    const amazon = getPlatformCatalogue().filter(({ source }) => source.sourceAttributions?.some((title) => title.startsWith("Amazon UK")));
    expect(amazon).toHaveLength(2);
    for (const { source } of amazon) expect(source.providerUrl).toBe("");
    for (const { source } of getPlatformCatalogue()) expect(source.providerUrl ?? "").not.toMatch(/amazon\.co\.uk/);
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
    for (const query of ["alexa", "google assistant"]) expect(findGuides(slugs, query)).toContain("smart-speakers");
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
    expect(guideHref("kindle-e-reader")).toMatch(/^https:\/\/www\.aboutamazon\.co\.uk\//);
  });

  it("finds nothing for something we don't cover, or for no words", () => {
    for (const query of ["", "  ", "?!", "not-a-real-app", "facebook", "facebook app", "one drive", "find my friends", "monkey", "the app", "groomed", "<script>", "monkey parental controls"]) expect(findGuides(slugs, query)).toEqual([]);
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
    expect(top).toContain("Check who can contact your child");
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
