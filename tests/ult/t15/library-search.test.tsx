import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { buildSearchIndex, loadSearchIndex, menuPages, OPEN_TOOLS, PAGES, SEARCH_GUIDES } from "../../../features/library-search/index-source";
import { manifest } from "../../../features/library-search/manifest";
import { EMERGENCY, findIt, MAX_QUERY_CHARS, searchLibrary, searchOutcome, SOMETHING_HAPPENED, type SearchEntry } from "../../../features/library-search/search";
import { SearchView } from "../../../features/library-search/ui/search";
import { isLaunchPath } from "../../../lib/launch";
import { claims } from "../../../content/claims/register.json";
import { dashboardApprovals } from "../../../lib/household/approval.mjs";
import { academyOpens } from "../../../lib/academy/open.mjs";
import { claimSignedOff } from "../../../lib/trust/claims";
import { COURSE_OPEN, pendingOpen } from "../../helpers/switch-state";

/**
 * The two menu pages search lists as lessons (menuPages: familycourse, academy), each only while its page is served:
 * the family course once /course is on the launch list, the academy front page once it opens (lib/academy/open.mjs).
 */
const MENU_LESSONS: readonly string[] = [...(COURSE_OPEN ? ["/course"] : []), ...(academyOpens("/library/academy") ? ["/library/academy"] : [])];
const menuLesson = (href: string) => MENU_LESSONS.includes(href);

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
    const courses = [{ id: "public-course", title: "Public course", summary: "Released course", toolId: "", sources: [], guides: [],
      lessons: [lesson, { ...lesson, title: "Held lesson", visibility: "held" }] },
    { id: "hidden-course", title: "Hidden course", summary: "", toolId: "", sources: [], guides: [], visibility: "held", lessons: [lesson] }];
    // A tool with fields has a page of its own; one without only redirects and is left out.
    const tools = [{ id: "legacy-tool", title: "Legacy tool", summary: "", fields: [] }, { id: "link-only", title: "Link only", summary: "" },
      { id: "withdrawn-tool", title: "Withdrawn tool", summary: "", status: "withdrawn" }];
    // Only the /library/tools pages that stay open are listed (OPEN_TOOLS): a tool not on that list is left out.
    expect(buildSearchIndex({ manifest: [], guides: [], courses: [], tools }, () => true)).toEqual([]);
    const result = buildSearchIndex({ manifest: records, guides, courses, tools }, (path) => !path.endsWith("/closed"), new Set(["legacy-tool", "link-only", "withdrawn-tool"]));
    // A course is one result at course level; its live lessons' titles are matched, never listed one by one.
    expect(result.map(({ title }) => title)).toEqual(["Visible guide", "Public course", "Legacy tool", "Public tool"]);
    expect(result[1]).toMatchObject({ kind: "lesson", href: "/library/courses/public-course", terms: ["Released course", "Live lesson"] });
    expect(JSON.stringify(result)).not.toMatch(/full body|withdrawn|held|draft|closed/i);
  });

  it("loads the existing guarded guide, lesson and tool routes with launch coverage", () => {
    const result = loadSearchIndex([manifest, release]);
    expect(result.length).toBeGreaterThan(0);
    expect(new Set(result.map(({ kind }) => kind))).toEqual(new Set(["guide", "lesson", "tool"]));
    expect(result.every(({ href }) => isLaunchPath(href.split("#", 1)[0]))).toBe(true);
    // Courses are listed at course level (PLAN.md: the 15 parent courses are kept), never lesson by lesson.
    const lessons = result.filter(({ kind }) => kind === "lesson");
    // The only other lessons are the open menu pages (MENU_LESSONS), each listed exactly once.
    expect(lessons.every(({ href }) => /^\/library\/courses\/[a-z\d-]+$/.test(href) || menuLesson(href))).toBe(true);
    expect(lessons.filter(({ href }) => menuLesson(href)).map(({ href }) => href).sort()).toEqual([...MENU_LESSONS].sort());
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
    // Find official help is always last on an ordinary list (Astra R41, J01-2).
    expect(searchLibrary(entries, " Scréen—TIME ").map(({ id }) => id)).toEqual(["2", "1", "3", "help:emergency"]);
    expect(searchLibrary(entries, "screen time", "tool").map(({ id }) => id)).toEqual(["3", "help:emergency"]);
    // Nothing found is never an empty page.
    expect(searchLibrary(entries, "unrelated").map(({ href }) => href)).toEqual(["/emergency"]);
    expect(searchLibrary(entries, "[] !!")).toEqual([]);
    expect(searchLibrary(entries, " ".repeat(MAX_QUERY_CHARS) + "screen time")).toEqual([]);
  });

  it("keeps the query out of links and renders a labelled input and literal routes", () => {
    const query = "screen time";
    const markup = renderToStaticMarkup(<SearchView entries={entries} query={query} kind={undefined}
      onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain('<label for="library-search-input">Search guides, lessons and tools</label>');
    expect(markup).toContain('href="/library/platforms/time"');
    expect(markup).toMatch(/role="status"[^>]*>4 shown/); // three pages, then Find official help (Astra R41, J01-2)
    expect(markup).toContain('role="search"');
    expect(markup).not.toMatch(/<form|action=|href="[^"]*\?/);
  });
});

// Something's happened as the index lists it once its manifest is released and its route is open.
const happenedManifest = parseCapabilityManifest({
  ...manifest, id: "KW077", slug: "something-happened", title: "Something’s happened", mode: "self-reported",
  reviewStatus: "published", release: "enabled", sourceIds: ["source-1"],
})!;
// As built for 3 January: release r1, with the dashboard, phone times and child groups open.
vi.stubEnv("KEEPWISE_RELEASE", "r1");
vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
const index = loadSearchIndex([manifest, release]);
vi.unstubAllEnvs();
const happened = buildSearchIndex({ manifest: [happenedManifest], guides: [], courses: [], tools: [] }, () => true);
const opened = [...index, ...happened];
const links = (query: string, entries: readonly SearchEntry[] = index, kind?: "lesson" | "tool") =>
  searchLibrary(entries, query, kind).map(({ href }) => href);

/** Pages that answer a worried parent: every result before the first guide, lesson or tool that isn't one of these. */
const HELP = new Set(["/emergency", "/first-hour", "/guides/cyberbullying", "/guides/hacked-account-or-lost-phone", "/guides/ai-photo-apps",
  "/guides/picture-help", SOMETHING_HAPPENED]);

describe("Something's happened is listed only when it's open", () => {
  it("leaves it out while its manifest is dark or its route is closed", () => {
    const dark = { ...happenedManifest, reviewStatus: "draft" as const, release: "dark" as const };
    expect(buildSearchIndex({ manifest: [dark], guides: [], courses: [], tools: [] }, () => true)).toEqual([]);
    // Its route opens with its LAUNCH_PENDING line: closed, nothing is listed; open, exactly the one result.
    expect(buildSearchIndex({ manifest: [happenedManifest], guides: [], courses: [], tools: [] }, isLaunchPath))
      .toEqual(pendingOpen(SOMETHING_HAPPENED) ? happened : []);
    expect(happened.map(({ href }) => href)).toEqual([SOMETHING_HAPPENED]);
    expect(JSON.stringify(index)).not.toContain(SOMETHING_HAPPENED);
  });

  it.each(["a photo of my daughter is going round"])("is second for %s, only when open", (query) => {
    expect(links(query, opened)[1]).toBe(SOMETHING_HAPPENED);
    expect(links(query)).not.toContain(SOMETHING_HAPPENED);
  });

  // Astra B02 (J02-4): a scam opens the first hour, then Find official help, then Something's happened, never help third.
  it.each(["sent money", "scam", "scammed", "i was scammed on whatsapp"])("is third for %s, after Find official help, only when open", (query) => {
    expect(links(query, opened).slice(0, 3)).toEqual(["/first-hour", "/emergency", SOMETHING_HAPPENED]);
    expect(links(query)).not.toContain(SOMETHING_HAPPENED);
  });

  // After Astra (PLAN.md): open, Something's happened leads for a hacked account or a lost or stolen phone, with Find
  // official help second; for bullying Find official help leads and Something's happened is second. Closed: the guide,
  // then Find official help (22 Dec).
  it.each(["hacked", "lost phone", "stolen phone"])("is first for %s, with Find official help second, only when open", (query) => {
    expect(links(query, opened).slice(0, 3)).toEqual([SOMETHING_HAPPENED, "/emergency", "/guides/hacked-account-or-lost-phone"]);
    expect(links(query)).not.toContain(SOMETHING_HAPPENED);
    expect(links(query).slice(0, 2)).toEqual(["/guides/hacked-account-or-lost-phone", "/emergency"]);
  });
  it("is second for bullying, after Find official help, only when open", () => {
    expect(links("bullying", opened).slice(0, 3)).toEqual(["/emergency", SOMETHING_HAPPENED, "/guides/cyberbullying"]);
    expect(links("bullying").slice(0, 2)).toEqual(["/guides/cyberbullying", "/emergency"]);
  });
});

describe("the placement plan's search phrases, on the real index", () => {
  // dashboard/placement/test-place.js. Where its expected first page differs from the child-picture draft's
  // "open first" column, the draft wins: bullying opens the cyberbullying guide, scams the first hour,
  // a hacked account or lost phone its guide, a deepfake Find official help. Something's happened is second.
  it.each(["someone is asking my child for photos", "my daughter is meeting someone from online", "groomed", "someone has her nudes",
    "help", "self harm", "snapchat dealer", "blackmail", "threatened", "naked picture", "remove old photos", "deepfake", "tracking"])(
    "puts Find official help first for %s", (query) => {
      expect(links(query)[0]).toBe("/emergency");
      expect(links(query, opened)[0]).toBe("/emergency");
    });

  it.each([
    ["my daughter is being bullied", "/guides/cyberbullying"],
    ["he gave them his password", "/guides/hacked-account-or-lost-phone"],
    ["grandma clicked a link", "/first-hour"],
    ["is this link a scam", "/first-hour"],
    ["dad scammed money", "/first-hour"],
    ["stolen phone", "/guides/hacked-account-or-lost-phone"],
    ["hacked", "/guides/hacked-account-or-lost-phone"],
  ])("opens %s with %s, with Find official help in reach", (query, first) => {
    // Scams: the first hour, then Find official help (Astra B02, J02-4). Open (After Astra, PLAN.md): a hacked account or a lost phone
    // leads with Something's happened, then Find official help; bullying with Find official help, then Something's
    // happened. Closed: the guide, then Find official help (the emergency thread's order).
    const open = first === "/first-hour" ? [first, "/emergency"]
      : first === "/guides/cyberbullying" ? ["/emergency", SOMETHING_HAPPENED] : [SOMETHING_HAPPENED, "/emergency"];
    expect(links(query, opened).slice(0, 2)).toEqual(open);
    expect(links(query)[0]).toBe(first);
    expect(links(query).slice(0, 3)).toContain("/emergency");
    if (first !== "/first-hour") expect(links(query).slice(0, 2)).toEqual([first, "/emergency"]);
  });

  it.each(["my daughter is being bullied", "bullied group chat", "someone shared a picture of my son"])("keeps help ahead of everything for %s", (query) => {
    const help = links(query, opened);
    expect(help.slice(0, 2)).toEqual(["/emergency", SOMETHING_HAPPENED]);
    expect(help.slice(0, 3)).toContain("/emergency");
  });

  it("opens Something's happened first for spending only when it's open", () => {
    expect(links("roblox money refund", opened)[0]).toBe(SOMETHING_HAPPENED);
    expect(links("roblox money refund")[0]).toBe("/library/tools/gaming-spending");
  });

  it.each([
    ["how do I stop him buying things", "/library/tools/gaming-spending"],
    ["wifi off at night", "/library/household#routines"],
    ["he wont get off his phone", "/library/household#routines"],
    ["nightmares scary video", "/library/practice"],
    ["babysitter tonight", "/library/tools/caregiver-sheet"],
    ["which ai", "/guides/ai-chatbots"],
    ["phone times", "/library/household#routines"],
    ["family code word", "/code-word"],
    ["our rules on paper", "/library/tools/caregiver-sheet"],
    ["practise a conversation", "/library/practice"],
  ])("finds %s first", (query, href) => expect(links(query)[0]).toBe(href));

  // Seventh review (23 Dec): "saw" and "porn" are not how-to words, so a child seeing porn leads with official help, and the
  // router guide still follows it.
  it("leads my child saw porn with official help, the router guide after it", () => {
    const found = links("my child saw porn");
    expect(found[0]).toBe("/emergency");
    expect(found).toContain("/library/platforms/broadband-router");
  });

  it("finds a YouTube guide for youtube kids", () => expect(links("youtube kids")[0]).toMatch(/^\/(library\/platforms|guides)\/youtube/));
});

describe("the child-picture draft's search words", () => {
  it.each([
    ["blackmailing", "/emergency"], ["extortion", "/emergency"], ["demanding money", "/emergency"], ["pay or share", "/emergency"],
    ["topless", "/emergency"], ["sexting", "/emergency"], ["nudified", "/emergency"], ["undress app", "/emergency"],
    ["picture going around", "/emergency"], ["pics", "/emergency"], ["spreading", "/emergency"], ["posted without permission", "/emergency"],
    ["fake video", "/emergency"], ["AI picture", "/emergency"],
    ["cyberbullying", "/guides/cyberbullying"], ["picked on", "/guides/cyberbullying"], ["nasty messages", "/guides/cyberbullying"],
    ["left out", "/guides/cyberbullying"],
    ["groomer", "/emergency"], ["older man", "/emergency"], ["secret chat", "/emergency"], ["wants to meet", "/emergency"],
    ["suicidal", "/emergency"], ["self-harm", "/emergency"], ["cutting", "/emergency"], ["overdose", "/emergency"], ["wants to die", "/emergency"],
    ["scammer", "/first-hour"], ["fraud", "/first-hour"], ["lost money", "/first-hour"], ["bank details", "/first-hour"],
    ["locked out", "/guides/hacked-account-or-lost-phone"], ["lost phone", "/guides/hacked-account-or-lost-phone"],
    ["worried about a child", "/emergency"], ["neglect", "/emergency"], ["abuse", "/emergency"], ["police", "/emergency"],
    ["Childline", "/emergency"], ["NSPCC", "/emergency"],
    ["blackmial", "/emergency"], ["sextorsion", "/emergency"],
  ])("opens %s with %s, above every guide, lesson and tool", (query, first) => {
    for (const entries of [index, opened]) {
      const found = searchLibrary(entries, query);
      // Open, Something's happened leads for a hacked account or lost phone and Find official help for bullying (After Astra).
      const lead = entries === opened && first === "/guides/hacked-account-or-lost-phone" ? SOMETHING_HAPPENED
        : entries === opened && first === "/guides/cyberbullying" ? "/emergency" : first;
      expect(found[0].href).toBe(lead);
      expect(found.some(({ kind }) => kind === "help")).toBe(true);
      const firstOther = found.findIndex(({ href }) => !HELP.has(href));
      expect(found.slice(0, firstOther === -1 ? found.length : firstOther).map(({ href }) => href)).toContain("/emergency");
    }
  });

  it("ignores family and common words, and finds the right help for a picture going round", () => {
    expect(links("a photo of my daughter is going round", opened).slice(0, 3)).toEqual(["/emergency", SOMETHING_HAPPENED, "/guides/cyberbullying"]);
    expect(links("A PHOTO of my son is going round!").slice(0, 2)).toEqual(["/emergency", "/guides/cyberbullying"]);
  });

  it("shows the then-pages after the first", () => {
    expect(links("nudes").slice(0, 2)).toEqual(["/emergency", "/guides/ai-photo-apps"]);
    expect(links("deepfake").slice(0, 2)).toEqual(["/emergency", "/guides/picture-help"]);
    expect(links("scam").slice(0, 2)).toEqual(["/first-hour", "/emergency"]);
  });

  it("opens Find official help first for photo alone, and lists no free guide the plan leaves out", () => {
    expect(links("photo")[0]).toBe("/emergency");
    expect(links("photo")).not.toContain("/guides/what-a-photo-gives-away");
  });

  it.each(["husband hits me", "my partner is scaring me", "he hits me", "my boyfriend hurts me",
    // 22 Dec: a parent, "he" or "she", an ex or a partner as the adult at home, "us" like "me", and stalking or controlling.
    "dad hits us", "dad hits my son", "he hits us", "mum hits dad", "mom hits me", "my father beats us", "my mother hurts my daughter",
    "she slaps us", "my stepdad hits me", "my girlfriend hits me", "my ex is stalking me", "coercive control", "my partner is controlling",
    "he is threatening us", "she threatens me", "scared at home", "my ex stalks us", "stalker", "domestic abuse",
  ])("shows only Find official help for %s", (query) => {
    expect(searchLibrary(opened, query)).toEqual([EMERGENCY]);
    expect(searchLibrary(index, query)).toEqual([EMERGENCY]);
  });

  it.each(["my son is being bullied", "hacked"])("keeps Find official help in the top two for %s", (query) => {
    expect(links(query, opened).slice(0, 2)).toContain("/emergency");
    expect(links(query).slice(0, 2)).toContain("/emergency");
  });

  it("no longer names the old tool pages that now send people on", () => {
    expect(JSON.stringify(index)).not.toMatch(/\/library\/tools\/(household-plan|family-agreement)"/);
  });

  it("links /emergency itself, never an anchor on it", () => {
    for (const query of ["blackmail", "nudes", "a photo is going round", "deepfake", "bullied", "groomed", "suicide", "scam", "police"]) {
      expect(links(query, opened).filter((href) => href.startsWith("/emergency"))).toEqual(["/emergency"]);
    }
  });

  it("keeps help first under a filter, and never shows an empty page", () => {
    expect(links("blackmail", index, "lesson")[0]).toBe("/emergency");
    expect(links("zzqxv")).toEqual(["/emergency"]);
    expect(links("my daughter")).toEqual(["/emergency"]);
    expect(searchLibrary([], "blackmail").map(({ title }) => title)).toEqual(["Find official help"]);
    // Ordinary: their own pages first, Find official help last (Astra R41, J01-2).
    for (const query of ["loot", "bedtime"]) {
      expect(links(query)[0], query).not.toBe("/emergency");
      expect(links(query).at(-1), query).toBe("/emergency");
      expect(links(query).filter((href) => href === "/emergency"), query).toHaveLength(1);
    }
  });

  it("reads a typo and a whole sentence", () => {
    expect(links("roblx")).toContain("/library/platforms/roblox");
    expect(links("is roblx ok for my child to chat on")[0]).toMatch(/roblox/);
    expect(links("How do I stop my son playing games at bedtime?")).toContain("/library/household#routines");
    // Check it first (links and QR codes) opens later, and the parcel-texts guide isn't in search: nothing about QR codes.
    expect(links("qr code")).not.toContain("/guides/parcel-texts");
    expect(links("bedtime")[0]).toBe("/library/household#routines");
  });
});

describe("only what's open on 3 January", () => {
  const ALLOWED = [/^\/emergency$/, /^\/first-hour$/, /^\/code-word$/, /^\/library\/practice$/, /^\/guides\/[a-z\d-]+$/,
    /^\/library\/platforms\/[a-z\d-]+$/, /^\/library\/courses\/[a-z\d-]+$/,
    // The member menu's open launch features (menuPages): parts of the household page and the open list pages.
    /^\/library\/household(#(routines|carer-brief|keep-a-copy|check-in))?$/, /^\/library\/(whats-changing|courses|programmes|platforms)$/,
    // The pages kept from before (PLAN.md, "Older pages that already work"), without the screen routine (Phone times does its job).
    /^\/library\/tools\/(new-app-decision|first-device-decision|caregiver-sheet|gaming-spending|ai-homework-agreement|independence-review)$/,
    /^\/(plan|account|library\/first-phone|library\/emails)$/,
    // The menu's course and academy pages, only once each is served (MENU_LESSONS).
    ...MENU_LESSONS.map((href) => new RegExp(`^${href.replace(/\//g, "\\/")}$`))];
  // Names and search words of every feature that is off at launch (dashboard/placement/place.js).
  const OFF = ["Add another adult", "partner husband wife share invite grandparent nan grandad login two phones who does what",
    "Spending rules", "robux v-bucks in-app purchase refund subscription cancel", "Under-16 social media plan", "ban banned under 16 social media law age 26 may",
    "Ready to get back in", "locked out backup two-step passkey change number move email recovery", "This device", "sell phone recycle hand down old phone wipe updates filter",
    "Check it first", "link qr code text message email website is this a scam parcel delivery", "Practise scams together", "Before you share a photo",
    "picture location metadata blur school uniform", "The Light", "tell me something wrong secret worried scared talk card", "How you like to read",
    "easy read large text simple dyslexia one step", "Growing up", "birthday older independence trust turning 13", "Spot the fake", "deepfake fake news game quiz",
    "School card", "homework ai cheating chatgpt school laptop teacher", "Step into their feed", "algorithm reels shorts scrolling feed",
    "Practise with money", "job earn vinted sell side hustle bank card", "Set-up evenings", "live help webinar session book someone show me",
    "Before you share with AI", "prompt private memory ai agent permission paste", "Who can see this?", "privacy public profile followers shared folder",
    "Leak watch", "breach hacked password leaked email data stolen pwned", "Ask KeepWise", "setup navigator", "check anything", "message checker"];

  it("never lists a page that's off, by its name or any of its words", () => {
    for (const query of OFF.flatMap((text) => [text, ...text.split(" ")])) {
      for (const { href } of searchLibrary(index, query)) expect(ALLOWED.some((pattern) => pattern.test(href)), `${query} -> ${href}`).toBe(true);
    }
    expect(index.map(({ href }) => href)).not.toContain("/library/tools/setup-navigator");
    expect(index.every(({ href }) => ALLOWED.some((pattern) => pattern.test(href)))).toBe(true);
  });

  it("lists the four existing pages and the open free pages", () => {
    const hrefs = index.map(({ href }) => href);
    for (const href of ["/library/practice", "/library/tools/gaming-spending", "/library/tools/ai-homework-agreement",
      "/library/tools/independence-review", "/code-word"]) expect(hrefs).toContain(href);
  });

  it("never sends the matched words to the page", () => {
    const markup = renderToStaticMarkup(<SearchView entries={index} query="babysitter" kind={undefined} onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain('href="/library/tools/caregiver-sheet"');
    expect(markup).not.toMatch(/childminder|nanny/);
    expect(JSON.stringify(searchLibrary(index, "babysitter"))).not.toMatch(/keywords|terms/);
  });
});

describe("findIt, for the dashboard", () => {
  it("is the same ranked search, and pure", () => {
    const before = JSON.stringify(index);
    expect(findIt("a photo of my daughter is going round", opened)).toEqual(searchLibrary(opened, "a photo of my daughter is going round"));
    expect(findIt("husband hits me", index)).toEqual([EMERGENCY]);
    expect(findIt("", index)).toEqual([]);
    expect(JSON.stringify(index)).toBe(before);
  });

  it("links Find official help when nothing matches", () => {
    const markup = renderToStaticMarkup(<SearchView entries={index} query="zzqxv" kind={undefined}
      onQuery={() => {}} onKind={() => {}} />);
    expect(markup).toContain('<a href="/emergency">Find official help</a>');
  });

  it("says nothing matched, above Find official help, once the search group is open; the count stays while it's closed", () => {
    const view = (query: string) => renderToStaticMarkup(<SearchView entries={index} query={query} kind={undefined} onQuery={() => {}} onKind={() => {}} />);
    const status = (markup: string) => markup.match(/<p role="status"[^>]*>([^<]*)<\/p>/)?.[1];
    expect(searchOutcome(index, "zzqxv")).toEqual({ results: [EMERGENCY], matched: false });
    expect(searchOutcome(index, "the zzqxv").matched).toBe(false);
    // A person and nothing else that matches is the safety net (23 Dec): Find official help, and a match.
    expect(searchOutcome(index, "my daughter")).toEqual({ results: [EMERGENCY], matched: true });
    // A help word, or abuse at home, is a match: Find official help is the answer, not a fallback.
    expect(searchOutcome(index, "blackmail").matched).toBe(true);
    expect(searchOutcome(index, "husband hits me")).toEqual({ results: [EMERGENCY], matched: true });
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(status(view("zzqxv"))).toBe("1 shown");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search");
    // Three words or more (eighth review recheck): one or two words keep the count, as a short search may be a misspelt worry.
    expect(status(view("zzqxv qqvvx zzkkq"))).toBe(claims.find((c) => c.id === "CLM-3983")!.wording);
    expect(view("zzqxv qqvvx zzkkq")).toContain('<a href="/emergency">Find official help</a>');
    expect(status(view("zzqxv"))).toBe("1 shown");
    expect(status(view("blackmail"))).toMatch(/^\d+ shown$/);
    vi.unstubAllEnvs();
  });
});

describe("every open launch feature, by its everyday words", () => {
  afterEach(() => vi.unstubAllEnvs());
  // As released on 3 January: the dashboard, phone times and child groups open, the carer brief closed.
  const launch = (more = "") => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child" + more);
    return loadSearchIndex([manifest]);
  };
  it.each([
    ["phone times", "/library/household#routines"], ["bedtime", "/library/household#routines"],
    ["code word", "/code-word"], ["family code word", "/code-word"],
    ["carer", "/library/tools/caregiver-sheet"], ["carer sheet", "/library/tools/caregiver-sheet"], ["babysitter", "/library/tools/caregiver-sheet"],
    ["check-in", "/library/household#check-in"], ["family check in", "/library/household#check-in"],
    ["keep a copy", "/library/household#keep-a-copy"], ["backup", "/library/household#keep-a-copy"], ["new phone", "/library/household#keep-a-copy"],
    ["family updates", "/library/whats-changing"], ["what's changed", "/library/whats-changing"],
    ["next lesson", "/library/courses"], ["courses", "/library/courses"],
    ["app guides", "/library/platforms"], ["guides", "/library/platforms"],
  ])("finds %s first", (query, href) => {
    expect(findIt(query, launch())[0]?.href).toBe(href);
  });

  it("lists a grouped feature only while its group is open, under the menu's own name", () => {
    expect(menuPages(() => false).map(({ id }) => id)).toEqual(["menu:copy", "menu:courses", "menu:familycourse", "menu:academy", "menu:guides", "menu:checkin", "menu:changed"]);
    expect(menuPages(() => true).map(({ title }) => title)).toEqual(expect.arrayContaining(["Phone times", "Our rules on paper", "Family updates"]));
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(findIt("phone times", loadSearchIndex([manifest])).map(({ href }) => href)).not.toContain("/library/household#routines");
    expect(findIt("carer", launch(",w3-carer")).map(({ href }) => href)).toContain("/library/household#carer-brief");
    expect(findIt("carer", launch()).map(({ href }) => href)).not.toContain("/library/household#carer-brief");
  });

  it("never lists a page that isn't open, and never Help by situation", () => {
    const closed = buildSearchIndex({ manifest: [], guides: [], courses: [], tools: [], pages: menuPages(() => true) }, () => false);
    expect(closed).toEqual([]);
    for (const query of ["situation help", "help by situation", "lost phone", "locked account"])
      expect(JSON.stringify(findIt(query, launch()))).not.toContain("situation-help");
  });
});

describe("the design review's search phrases (22 Dec)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const launch = (more = "") => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child" + more);
    return loadSearchIndex([manifest]);
  };
  const hrefs = (query: string, more = "") => findIt(query, launch(more)).map(({ href }) => href);

  it.each(["codeword", "code word", "family code word"])("finds the Family code word for %s", (query) => expect(hrefs(query)[0]).toBe("/code-word"));

  it.each(["eat", "eating", "food", "starving", "anorexia", "bulimia", "won't eat", "my daughter won't eat", "he wont eat anything"])(
    "shows Find official help alone for %s, never a screen routine", (query) => expect(hrefs(query)).toEqual(["/emergency"]));

  // Launch review: everyday phrases no longer trip the eating and abuse-at-home rules.
  it.each(["food delivery app", "she's scared of the dark", "he's afraid of spiders", "what to eat for tea app", "she is scared of the dark"])(
    "reads %s as everyday words, not Find official help alone", (query) => {
      expect(hrefs(query)).not.toEqual(["/emergency"]);
      expect(hrefs(query).some((href) => href !== "/emergency")).toBe(true);
    });
  it.each(["my son is scared of his dad", "she is scaring me", "he frightens us", "scared at home"])(
    "still shows Find official help alone for %s", (query) => expect(hrefs(query)).toEqual(["/emergency"]));

  it.each(["first phone", "where do i start"])("leads %s with the first-phone pages, never a closed tool", (query) => {
    const found = hrefs(query);
    expect(found.slice(0, 2).sort()).toEqual(["/library/first-phone", "/plan"]);
    expect(found.join(" ")).not.toMatch(/household-plan|setup-navigator|family-agreement|screen-routine/);
  });

  it("indexes only the open tools, and never the screen routine", () => {
    const tools = launch().map(({ href }) => href).filter((href) => href.startsWith("/library/tools/")).sort();
    expect(tools).toEqual([...OPEN_TOOLS].map((id) => `/library/tools/${id}`).sort());
    for (const query of ["screen routine", "screen-routine builder", "household plan builder", "setup navigator", "family agreement maker"])
      expect(hrefs(query).join(" "), query).not.toMatch(/\/library\/tools\/(screen-routine|household-plan|setup-navigator|family-agreement)/);
  });

  it("finds Our rules on paper alone for carer and babysitter once w3-carer is open, and the old sheet before then", () => {
    for (const query of ["carer", "babysitter"]) {
      expect(hrefs(query)[0]).toBe("/library/tools/caregiver-sheet");
      expect(hrefs(query)).not.toContain("/library/household#carer-brief");
      // The old sheet is kept on 3 January (PLAN.md, for a second home) but no longer comes second for carer words.
      expect(hrefs(query, ",w3-carer"), query).toEqual(["/library/household#carer-brief", "/emergency"]);
    }
    // The old sheet still answers a second home.
    expect(hrefs("two homes", ",w3-carer")[0]).toBe("/library/tools/caregiver-sheet");
  });

  it.each(["my account", "account", "cancel my membership", "membership"])("finds Your account for %s", (query) =>
    expect(findIt(query, launch())[0]).toMatchObject({ href: "/account", title: "Your account" }));

  // Launch review, 22 Dec: the menu's features by the words parents type.
  it.each([["phone times", "/library/household#routines"], ["check-in", "/library/household#check-in"],
    ["keep a copy", "/library/household#keep-a-copy"], ["backup", "/library/household#keep-a-copy"], ["updates", "/library/whats-changing"]])(
    "finds %s first", (query, href) => expect(hrefs(query)[0]).toBe(href));

  it("finds AI apps compared and Clean up what's public by their everyday words, only while each is open", () => {
    const capability = (id: string, slug: string, title: string) => parseCapabilityManifest({ ...manifest, id, slug, title,
      mode: "self-reported", reviewStatus: "published", release: "enabled", sourceIds: ["source-1"] })!;
    const opened = [...launch(), ...buildSearchIndex({ manifest: [capability("KW070", "ai-apps-compared", "AI apps compared"),
      capability("KW071", "clean-up-whats-public", "Clean up what’s public"), capability("KW072", "monitoring-apps", "Honest guide to monitoring apps")],
    guides: [], courses: [], tools: [] }, () => true)];
    const first = (query: string, entries: readonly SearchEntry[]) => searchLibrary(entries, query)[0]?.href;
    expect(first("which ai", opened)).toBe("/library/x/ai-apps-compared");
    expect(first("google myself", opened)).toBe("/library/x/clean-up-whats-public");
    expect(first("delete old accounts", opened)).toBe("/library/x/clean-up-whats-public");
    expect(first("monitoring app", opened)).toBe("/library/x/monitoring-apps");
    // Closed (as on this branch): none of them is listed, and the words still lead somewhere useful.
    for (const query of ["which ai", "google myself", "delete old accounts"]) expect(hrefs(query).join(" ")).not.toContain("/library/x/");
    expect(hrefs("which ai")[0]).toBe("/guides/ai-chatbots");
  });

  it("finds the programmes by search, though they left the menu", () => expect(hrefs("step by step programmes")[0]).toBe("/library/programmes"));

  it("lists only pages this release serves", async () => {
    const { servedPath } = await import("../../../lib/release");
    const index = launch(",w3-carer");
    expect(index.every(({ href }) => !!servedPath(href.split("#", 1)[0]))).toBe(true);
    // Without a release, the household page isn't served, so none of its parts is listed.
    vi.stubEnv("KEEPWISE_RELEASE", "");
    expect(loadSearchIndex([manifest]).map(({ href }) => href).filter((href) => href.startsWith("/library/household"))).toEqual([]);
  });
});

describe("search shows only words its own group, or a group it needs, covers", () => {
  it("names every page with no record of its own in a search row, and lists menu pages only under menu rows", () => {
    const rowsOf = (owner: string) => claims.filter((c) => c.owner === owner);
    const words = (owner: string) => rowsOf(owner).flatMap((c) => [c.wording, ...((c as { fixedParts?: string[] }).fixedParts ?? [])]);
    // PAGES: approved elsewhere (the dashboard's own tiles) or a row of the search group (CLM-3981), never another
    // closed group's row alone.
    const approvedWords = claims.filter((c) => c.status === "approved")
      .flatMap((c) => [c.wording, ...((c as { fixedParts?: string[] }).fixedParts ?? [])]);
    for (const { title } of PAGES) expect(approvedWords.includes(title) || words("KW-352/search").includes(title), title).toBe(true);
    for (const title of ["Your first-phone plan", "First-phone set-up steps", "Step-by-step programmes", "Your emails", "Your account"])
      expect(words("KW-352/search"), title).toContain(title);
    // menuPages: the menu's own names, so search needs the menu group open.
    for (const { title } of menuPages(() => true)) expect(words("KW-352/menu"), title).toContain(title);
  });

  it("never opens search before the menu, nor while CLM-3981 waits", () => {
    const signed = claims.map((c) => c.status === "withdrawn" ? c
      : { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-11", editor: "fixture", editedOn: "2026-12-10" });
    const pend = (pred: (c: { id: string }) => boolean) => signed.map((c) => pred(c) ? { ...c, status: "pending-ben" } : c);
    expect(dashboardApprovals(signed, "2026-12-11").split(",")).toEqual(expect.arrayContaining(["menu", "search"]));
    expect(dashboardApprovals(pend((c) => c.id === "CLM-3981"), "2026-12-11").split(",")).not.toContain("search");
    const noMenu = dashboardApprovals(pend((c) => c.id === "CLM-3957"), "2026-12-11").split(",");
    expect(noMenu).not.toContain("menu");
    expect(noMenu).not.toContain("search");
    // The real register: search opens only with every one of its own lines and the search lines it borrows (EXTERNAL),
    // and never ahead of the menu and dashboard groups it needs. While CLM-3981 or CLM-3957 waits it stays closed.
    const real = dashboardApprovals().split(",");
    const searchSigned = ["CLM-3976", "CLM-3981", "CLM-3983", "CLM-3770", "CLM-6050", "CLM-6051", "CLM-6052"].every((id) => claimSignedOff(id));
    if (!claimSignedOff("CLM-3981") || !claimSignedOff("CLM-3957")) expect(real).not.toContain("search");
    expect(real.includes("search")).toBe(searchSigned && real.includes("menu") && real.includes("dashboard"));
  });
});

describe("what the search index may hold (dashboard/placement/PLAN.md, 23 Dec)", () => {
  afterEach(() => vi.unstubAllEnvs());
  // The launch groups as the preview opens them: every part of the index that any of them adds.
  const all = () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu,search,household-page,problem-line,times-step,plurals,w3-carer,w3-due,w3-lesson,notice");
    return loadSearchIndex([manifest, release]);
  };
  /**
   * Everything search may list: the open launch features (the menu's pages, App guides, Something's happened and the
   * capabilities once released), the kept pages (practice, the 15 parent courses at course level, programmes, the
   * first-phone pages, the six kept tools, emails and the account) and the help pages. Free guides: only the ones the
   * help-word groups and the plan's test phrases need (SEARCH_GUIDES). Never a single lesson.
   */
  const MAY_HOLD = [/^\/library\/platforms(\/[a-z\d-]+)?$/, /^\/library\/courses(\/[a-z\d-]+)?$/, /^\/library\/practice$/,
    /^\/library\/programmes$/, /^\/library\/first-phone$/, /^\/plan$/, /^\/code-word$/, /^\/account$/, /^\/library\/emails$/,
    /^\/library\/whats-changing$/, /^\/library\/household(#(routines|carer-brief|keep-a-copy|check-in))?$/,
    /^\/library\/tools\/(gaming-spending|ai-homework-agreement|independence-review|new-app-decision|first-device-decision|caregiver-sheet)$/,
    /^\/guides\/(cyberbullying|hacked-account-or-lost-phone|ai-photo-apps|picture-help|ai-chatbots|smartwatches|smart-speakers|mac-screen-time|hi-mum-texts|parcel-texts)$/,
    /^\/library\/x\/(something-happened|ai-apps-compared|monitoring-apps|clean-up-whats-public)$/,
    // The menu's course and academy pages, only once each is served (MENU_LESSONS).
    ...MENU_LESSONS.map((href) => new RegExp(`^${href.replace(/\//g, "\\/")}$`))];

  it("lists only open launch features, kept pages and help pages", () => {
    const index = all();
    for (const { href } of index) expect(MAY_HOLD.some((pattern) => pattern.test(href)), href).toBe(true);
    expect(index.some(({ href }) => href.includes("#lesson-"))).toBe(false);
  });

  it("keeps exactly the free guides that help words and the plan's phrases need", () => {
    const guides = all().filter(({ href }) => href.startsWith("/guides/")).map(({ href }) => href.slice("/guides/".length));
    expect(new Set(guides)).toEqual(SEARCH_GUIDES);
    // Each kept guide is opened by a help-word group or a plan phrase.
    expect(links("cyberbullying")[0]).toBe("/guides/cyberbullying");
    expect(links("hacked")[0]).toBe("/guides/hacked-account-or-lost-phone");
    expect(links("nudes")).toContain("/guides/ai-photo-apps");
    expect(links("deepfake")).toContain("/guides/picture-help");
    expect(links("which ai")[0]).toBe("/guides/ai-chatbots");
  });

  it("lists each parent course once, at course level", () => {
    const courses = all().filter(({ href }) => /^\/library\/courses\/[a-z\d-]+$/.test(href));
    expect(courses.length).toBeGreaterThan(10);
    expect(new Set(courses.map(({ href }) => href)).size).toBe(courses.length);
  });
});
