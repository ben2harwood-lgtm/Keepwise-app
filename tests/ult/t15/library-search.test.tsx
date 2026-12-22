import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { buildSearchIndex, loadSearchIndex } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { MAX_QUERY_CHARS, searchLibrary, type SearchEntry } from "../../../features/library-search/search";
import { SearchView } from "../../../features/library-search/ui/search";
import { isLaunchPath } from "../../../lib/launch";

const release = parseCapabilityManifest({
  ...manifest, id: "KW017", slug: "public-tool", title: "Public tool",
  reviewStatus: "published", release: "enabled", sourceIds: ["source-1"], mode: "observed-test",
})!;

describe("released local library index", () => {
  it("registers a single dark KW133 manifest", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW133", slug: "library-search", reviewStatus: "draft", release: "dark" });
  });

  it("excludes draft, held, withdrawn, disabled, malformed and closed-route entries before client projection", () => {
    const records = [
      { ...release },
      { ...release, id: "KW018", slug: "draft", title: "Draft capability", reviewStatus: "draft" as const },
      { ...release, id: "KW019", slug: "held", title: "Held capability", reviewStatus: "held" as const },
      { ...release, id: "KW020", slug: "withdrawn", title: "Withdrawn capability", reviewStatus: "withdrawn" as const },
      { ...release, id: "KW021", slug: "dark", title: "Dark capability", release: "dark" as const },
      { ...release, id: "KW022", slug: "../outside", title: "Outside" },
      { ...release, id: "KW023", slug: "closed", title: "Closed" },
    ];
    const guides = [{ id: "visible-guide", title: "Visible guide", terms: [] },
      { id: "draft-guide", title: "Draft guide", terms: [], status: "draft" }];
    const lesson = { title: "Live lesson", understand: ["full body"], do: [], output: "" };
    const courses = [{ id: "public-course", title: "Public course", summary: "Released course", toolId: "", sources: [],
      lessons: [lesson, { ...lesson, title: "Held lesson", visibility: "held" }] },
    { id: "hidden-course", title: "Hidden course", summary: "", toolId: "", sources: [], visibility: "held", lessons: [lesson] }];
    const tools = [{ id: "legacy-tool", title: "Legacy tool", summary: "" },
      { id: "withdrawn-tool", title: "Withdrawn tool", summary: "", status: "withdrawn" }];
    const result = buildSearchIndex({ manifest: records, guides, courses, tools }, (path) => !path.endsWith("/closed"));
    expect(result.map(({ title }) => title)).toEqual(["Visible guide", "Live lesson", "Legacy tool", "Public tool"]);
    expect(result[1]).toMatchObject({ kind: "lesson", context: "Public course", href: "/library/courses/public-course#lesson-1" });
    expect(JSON.stringify(result)).not.toMatch(/full body|withdrawn|held|draft|closed/i);
  });

  it("loads the existing guarded guide, lesson and tool routes with launch coverage", () => {
    const result = loadSearchIndex([manifest, release]);
    expect(result.length).toBeGreaterThan(0);
    expect(new Set(result.map(({ kind }) => kind))).toEqual(new Set(["guide", "lesson", "tool"]));
    expect(result.every(({ href }) => isLaunchPath(href.replace(/#lesson-\d+$/, "")))).toBe(true);
    // A lesson result opens that lesson, not the start of its course.
    const lessons = result.filter(({ kind }) => kind === "lesson");
    expect(lessons.every(({ href }) => /^\/library\/courses\/[a-z\d-]+#lesson-[1-9]\d*$/.test(href))).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/recognising-pressure-and-manipulation|Name the behaviour|\/library\/x\//i);
    expect(searchLibrary(result, "Apple Screen Time", "guide")[0]?.href).toBe("/library/platforms/apple-screen-time");
  });
});

describe("browser-local matching", () => {
  const entries: SearchEntry[] = [
    { id: "1", title: "Screen Time Basics", href: "/library/courses/time", kind: "lesson", terms: ["example"] },
    { id: "2", title: "Screen time", href: "/library/platforms/time", kind: "guide", terms: [] },
    { id: "3", title: "Bedtime planning", href: "/library/tools/bedtime", kind: "tool", terms: ["screen time"] },
  ];

  it("normalises punctuation and accents, filters kinds and ranks title matches first", () => {
    expect(searchLibrary(entries, " Scréen—TIME ").map(({ id }) => id)).toEqual(["2", "1", "3"]);
    expect(searchLibrary(entries, "screen time", "tool").map(({ id }) => id)).toEqual(["3"]);
    expect(searchLibrary(entries, "unrelated")).toEqual([]);
    expect(searchLibrary(entries, "[] !!")).toEqual([]);
    expect(searchLibrary(entries, " ".repeat(MAX_QUERY_CHARS) + "screen time")).toEqual([]);
  });

  it("keeps the query out of links and renders a labelled input and literal routes", () => {
    const query = "screen time";
    const markup = renderToStaticMarkup(<SearchView entries={entries} query={query} kind={undefined}
      onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain('<label for="library-search-input">Search guides, lessons and tools</label>');
    expect(markup).toContain('href="/library/platforms/time"');
    expect(markup).toMatch(/role="status"[^>]*>3 shown/);
    expect(markup).toContain('role="search"');
    expect(markup).not.toMatch(/<form|action=|href="[^"]*\?/);
  });
});

describe("everyday and danger words on the real index", () => {
  const index = loadSearchIndex([manifest, release]);
  const links = (query: string, kind?: "lesson") => searchLibrary(index, query, kind).map(({ href }) => href);

  it.each(["blackmail", "sextortion", "nudes", "nude", "threat", "threatened", "bully", "bullying", "hacked", "scam", "lost phone", "police", "abuse",
    "my child has been hacked", "Someone is blackmailing my daughter", "blackmial", "sextorsion"])("puts official help first for %s", (query) => {
    expect(links(query).slice(0, 2)).toEqual(["/emergency", "/first-hour"]);
  });

  it("keeps official help first under a filter, and leaves the first hour out for self-harm", () => {
    expect(links("blackmail", "lesson").slice(0, 2)).toEqual(["/emergency", "/first-hour"]);
    expect(links("suicide")[0]).toBe("/emergency");
    expect(links("suicide")).not.toContain("/first-hour");
    expect(searchLibrary([], "blackmail").map(({ title }) => title)).toEqual(["Find official help", "The first hour after a scam"]);
  });

  it.each([
    ["my child has been hacked", "/guides/hacked-account-or-lost-phone"],
    ["lost phone", "/guides/hacked-account-or-lost-phone"],
    ["bullying", "/guides/cyberbullying"],
    ["sextortion", "/guides/deepfake-of-your-child"],
    ["photo", "/guides/what-a-photo-gives-away"],
    ["babysitter", "/library/tools/caregiver-sheet"],
    ["qr code", "/guides/parcel-texts"],
    ["bedtime", "/guides/screen-time-agreement"],
    ["How do I stop my son playing games at bedtime?", "/library/tools/screen-routine"],
  ])("finds the page for %s", (query, href) => expect(links(query)).toContain(href));

  it("reads a typo and a whole sentence, ranked by how many words match", () => {
    expect(links("roblx")).toContain("/guides/roblox-chat-and-spending");
    expect(links("is roblx ok for my child to chat on")[0]).toMatch(/roblox/);
    expect(links("loot")).not.toContain("/emergency");
    expect(links("bedtime")).not.toContain("/emergency");
  });

  it("links official help when nothing matches", () => {
    const markup = renderToStaticMarkup(<SearchView entries={index} query="zzqxv" kind={undefined}
      onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain("No results.");
    expect(markup).toContain('<a href="/emergency">Find official help</a>');
  });
});
