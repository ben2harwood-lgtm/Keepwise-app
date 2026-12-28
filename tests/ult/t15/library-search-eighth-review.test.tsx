import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { buildSearchIndex, loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { SOMETHING_HAPPENED, isWorrying, searchOutcome } from "../../../features/library-search/search";
import { SEARCH_WORDS, SearchView } from "../../../features/library-search/ui/search";

/**
 * Eighth review (25 Dec): holes found in the After Astra fixes. Each phrase failed before its fix. Run on the launch
 * index with every feature on, as in library-search-fresh-120.
 */
vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search");
const launch = loadSearchIndex([manifest]);
vi.unstubAllEnvs();
const capability = (id: string, slug: string, title: string) => parseCapabilityManifest({ ...manifest, id, slug, title,
  mode: "self-reported", reviewStatus: "published", release: "enabled", sourceIds: ["source-1"] })!;
const FULL_INDEX = [...launch, ...buildSearchIndex({ manifest: [capability("KW077", "something-happened", "Something’s happened"),
  capability("KW070", "ai-apps-compared", "AI apps compared"), capability("KW071", "clean-up-whats-public", "Clean up what’s public"),
  capability("KW072", "monitoring-apps", "Honest guide to monitoring apps")], guides: [], courses: [], tools: [] }, () => true)];

/** Pages that may lead a worried search with Find official help second: the bullying and hacked guides and Something's happened. */
const MAY_LEAD = new Set(["/guides/cyberbullying", "/guides/hacked-account-or-lost-phone", SOMETHING_HAPPENED]);
function helpLeads(hrefs: readonly string[]): boolean {
  return hrefs[0] === "/emergency" || hrefs[0] === "/first-hour" || (MAY_LEAD.has(hrefs[0] ?? "") && hrefs[1] === "/emergency");
}
const links = (query: string) => searchOutcome(FULL_INDEX, query).results.map(({ href }) => href);

function leadsWithHelp(query: string) {
  const { results, matched } = searchOutcome(FULL_INDEX, query);
  expect(helpLeads(results.map(({ href }) => href)), `${query} -> ${results.slice(0, 3).map(({ href }) => href)}`).toBe(true);
  expect(matched, query).toBe(true);
}

describe("eighth review: safety", () => {
  it.each(["another kid has her password", "another child on her account", "another child has her phone",
    "another kid using her account", "another child logs into his account", "a second kid in her account", "another kid in her room"])(
    "1: another or a second child beside an account, phone or room leads %s with help", leadsWithHelp);

  it.each(["add another child", "adding another child", "add a second child to my household"])(
    "1: adding a child stays ordinary: %s", (query) => expect(links(query)[0]).toBe("/library/household"));

  it.each(["groomin", "cyberbuly", "harrased", "blackmale", "stalkd", "traffiked", "noodz", "flashed", "od"])(
    "2: a misspelt worry word leads %s with help, never 'nothing matched'", leadsWithHelp);

  it("2: words that match nothing still say so", () => {
    expect(searchOutcome(FULL_INDEX, "zzqxv").matched).toBe(false);
    expect(searchOutcome(FULL_INDEX, "the zzqxv").matched).toBe(false);
  });
});

describe("eighth review: factual", () => {
  it.each(["iphone", "iphone screen time", "find my iphone", "how to set up screen time on iphone", "ipad screen time"])(
    "3: Apple Screen Time leads %s", (query) => expect(links(query)[0]).toBe("/library/platforms/apple-screen-time"));

  it.each(["mac", "macbook", "mac screen time", "macbook screen time", "screen time on a macbook"])(
    "3: the Mac guide leads %s", (query) => expect(links(query)[0]).toBe("/guides/mac-screen-time"));
});

describe("eighth review: minor", () => {
  it.each(["watch him online", "watch her online", "watching her on snapchat"])("watching a person leads %s with help", leadsWithHelp);

  it.each(["smartwatch", "apple watch", "apple watch for kids", "kids smartwatch", "watch for my son"])(
    "a watch stays ordinary: %s", (query) => expect(links(query)[0]).toBe("/guides/smartwatches"));

  it.each([["edited picture of my son", /picture-help|ai-photo-apps/], ["leaked photos", /picture-help|ai-photo-apps/],
    ["photoshopped pic of my daughter", /picture-help|ai-photo-apps/], ["face swap of my son", /picture-help|ai-photo-apps/]])(
    "lists an image guide under help for %s", (query, guide) => {
      leadsWithHelp(query);
      expect(links(query).slice(0, 4).join(" ")).toMatch(guide);
    });

  it("keeps the image guides off everyday picture words", () => {
    for (const query of ["leak watch", "photo cleaner", "photos"]) expect(links(query).join(" "), query).not.toMatch(/picture-help|ai-photo-apps/);
  });

  it("lists the scam-text guides only for hi mum, parcel or scam words", () => {
    expect(links("a 25yr old messaging her").slice(0, 3).join(" ")).not.toMatch(/hi-mum|parcel-texts/);
    expect(links("text message settings").join(" ")).not.toMatch(/hi-mum|parcel-texts/);
    expect(links("hi mum text").slice(0, 3)).toContain("/guides/hi-mum-texts");
    expect(links("parcel text").slice(0, 3)).toContain("/guides/parcel-texts");
    expect(links("scam text").slice(0, 4).join(" ")).toMatch(/hi-mum|parcel-texts/);
  });

  it.each([["ps4", "/library/platforms/playstation"], ["ps5", "/library/platforms/playstation"],
    ["ps5 parental controls", "/library/platforms/playstation"], ["switch time limits", "/library/platforms/nintendo-switch"],
    ["youtube kids", "/library/platforms/youtube-kids"], ["youtube", "/library/platforms/youtube"]])("leads %s with %s", (query, href) => {
    const { results, matched } = searchOutcome(FULL_INDEX, query);
    expect(results[0]?.href).toBe(href);
    expect(matched).toBe(true);
  });

  it.each([["v bucks", ["/library/tools/gaming-spending", "/library/platforms/fortnite"]],
    ["fortnite v bucks", ["/library/platforms/fortnite", "/library/tools/gaming-spending"]],
    ["starting secondary school", ["/library/courses/starting-secondary-school"]],
    ["printable plan", ["/plan", "/library/household#keep-a-copy"]],
    ["phone for my 11 year old", ["/library/first-phone", "/plan", "/library/courses/their-first-phone", "/library/tools/first-device-decision"]],
    ["whats new", ["/library/whats-changing"]], ["what's new", ["/library/whats-changing"]]])(
    "leads the ordinary %s with its own page", (query, pages) => expect(pages).toContain(links(query)[0]));
});

describe("eighth review: setting up a child stays ordinary", () => {
  it.each(["setting up a second child", "set up another kid"])("%s does not lead with help", (query) =>
    expect(links(query)[0]).not.toBe("/emergency"));
});

describe("eighth review recheck: misspelt worry words more than a letter out, or of 4 letters", () => {
  it.each(["abuz", "knif", "rpae", "raep", "grrom", "peado", "stabd", "blkmail", "trafic", "sexed", "trafiking", "harrassd",
    "groming", "my son was stabd", "someone sent her a nood", "abuz at school"])("leads %s with help, as a worry", (query) => {
    leadsWithHelp(query);
    expect(isWorrying(FULL_INDEX, query), query).toBe(true);
  });

  it.each(["rate", "rage", "tape", "stay", "star", "nudge", "traffic", "traffic lights", "pedro", "gloom",
    "node", "next", "zooming", "rooms"])("does not read the everyday %s as a worry", (query) =>
    expect(isWorrying(FULL_INDEX, query), query).toBe(false));

  it("keeps watch my son's screen time as it is", () =>
    expect(links("watch my son's screen time").slice(0, 2)).toEqual(["/emergency", "/library/household#routines"]));
});

describe("eighth review recheck: one or two words never say nothing matched", () => {
  afterEach(() => vi.unstubAllEnvs());
  const view = (query: string) => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search");
    return renderToStaticMarkup(<SearchView entries={FULL_INDEX} query={query} kind={undefined} onQuery={() => {}} onKind={() => {}} />);
  };

  it.each(["zzqxv", "the zzqxv", "zzqxv qqvvx"])("shows the count line for %s", (query) => {
    const markup = view(query);
    expect(markup).not.toContain(SEARCH_WORDS.nothing);
    expect(markup).toContain(`1${SEARCH_WORDS.shown}`);
    expect(markup).toContain('href="/emergency"');
  });

  it("still says nothing matched under Find official help for three words or more", () => {
    const markup = view("zzqxv qqvvx zzkkq");
    expect(markup).toContain(SEARCH_WORDS.nothing);
    expect(markup.indexOf('href="/emergency"')).toBeLessThan(markup.indexOf(SEARCH_WORDS.nothing));
  });
});
