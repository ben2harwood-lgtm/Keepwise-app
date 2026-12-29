import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const LIVE = { NEXT_PUBLIC_APP_URL: "https://keepwise.uk", APP_URL: "https://keepwise.uk", KEEPWISE_RELEASE: "r0", KEEPWISE_HOLDING: "off", KEEPWISE_READY: "1", KEEPWISE_PREVIEW: "", LAUNCH_ALL: "" };
const HOLDS = ["free-tools/code-word-fixes:codeWordFixesHeld", "safety/help-page-lines:helpPageLinesHeld", "safety/missing-child-help:missingChildHelpHeld",
  "safety/picture-help:pictureHelpHeld", "safety/help-pages-held:helpPagesHeld", "safety/watched-device:watchedDeviceHeld"];

/** Loads the switches with only these corrections still held. */
async function load(held: string[], env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries({ ...LIVE, ...env })) vi.stubEnv(name, value);
  for (const hold of HOLDS) {
    const [file, name] = hold.split(":");
    vi.doMock(`../lib/${file}`, async original => ({ ...(await original<object>()), [name]: () => held.includes(name) }));
  }
  vi.doMock("../lib/safety/line-fixes", async original => {
    const real = await original<typeof import("../lib/safety/line-fixes")>();
    return { ...real, QUICK_EXIT_LINE: { ...real.QUICK_EXIT_LINE, held: held.includes("QUICK_EXIT_LINE") }, LINE_FIXES: { ...real.LINE_FIXES, ONLINE_HARMS: { ...real.LINE_FIXES.ONLINE_HARMS, held: held.includes("ONLINE_HARMS") } } };
  });
  return { ...(await import("../lib/holding")) };
}
afterEach(() => {
  for (const hold of HOLDS) vi.doUnmock(`../lib/${hold.split(":")[0]}`);
  vi.doUnmock("../lib/safety/line-fixes");
  vi.unstubAllEnvs(); vi.resetModules();
});

const FIVE = [["help-pages-held", "helpPagesHeld"], ["help-page-lines", "helpPageLinesHeld"], ["missing-child-help", "missingChildHelpHeld"],
  ["picture-help", "pictureHelpHeld"], ["watched-device", "watchedDeviceHeld"]] as const;
describe("/emergency and /first-hour while the site is closed", () => {
  const answer = async (held: readonly boolean[]) => {
    vi.resetModules();
    FIVE.forEach(([file, name], i) => vi.doMock(`../lib/safety/${file}`, async (original) => ({ ...(await original<object>()), [name]: () => held[i] })));
    for (const [key, value] of Object.entries({ ...LIVE, KEEPWISE_HOLDING: "" })) vi.stubEnv(key, value);
    const { holdingAnswer } = await import("../lib/holding");
    return ["/emergency", "/first-hour", "/first-hour/"].flatMap((path) => [false, true].map((known) => holdingAnswer(path, known, "keepwise.uk")));
  };
  afterEach(() => { for (const [file] of FIVE) vi.doUnmock(`../lib/safety/${file}`); vi.unstubAllEnvs(); vi.resetModules(); });
  it("show the opening soon page, to everyone, until all five switches are off", async () => {
    for (let mix = 1; mix < 32; mix++) expect(new Set(await answer(FIVE.map((_, i) => Boolean(mix & (1 << i))))), String(mix)).toEqual(new Set(["page"]));
    expect(new Set(await answer(FIVE.map(() => false)))).toEqual(new Set([null]));
  });
  it("keeps the guides that lead to that help closed to the public until then", async () => {
    const guides = ["cyberbullying", "picture-help", "hacked-account-or-lost-phone", "ai-photo-apps", "ai-companions"].flatMap((slug) => [`/guides/${slug}`, `/guides/${slug}/`]);
    await answer([true, false, false, false, false]);
    const waiting = (await import("../lib/holding")).openWhileHolding;
    expect(guides.filter((path) => waiting(path))).toEqual([]);
    await answer(FIVE.map(() => false));
    const ready = (await import("../lib/holding")).openWhileHolding;
    expect(guides.filter((path) => !ready(path))).toEqual([]);
  });
  it("start with the signed 999 line there, and offer no link back to help that isn't ready", async () => {
    await answer([false, false, true, false, false]);
    const waiting = (await import("../lib/holding")).holdingHtml();
    const { claims } = await import("../content/claims/register.json");
    expect(claims.find(({ id }) => id === "CLM-421-001")).toMatchObject({ status: "approved", approvedBy: "Ben" });
    const { urgentLine } = await import("../lib/safety/line-fixes");
    expect(waiting.replace(/<[^>]+>/g, "")).toContain(urgentLine());
    expect(waiting).toContain('href="tel:999"');
    expect(waiting.indexOf('<a href="tel:999"')).toBeLessThan(waiting.indexOf("<h1>"));
    expect(waiting).not.toContain('href="/emergency"');
    // Someone who can't speak: a link beside 999, and the help itself on this page, word for word.
    const { HELP, NO_VOICE_HELP } = await import("../lib/safety/help-pages");
    const words = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
    expect(waiting.indexOf('<a href="#no-voice">')).toBeGreaterThan(waiting.indexOf('<a href="tel:999"'));
    expect(waiting.indexOf('<a href="#no-voice">')).toBeLessThan(waiting.indexOf("<h1>"));
    expect(words(waiting)).toContain(HELP.NO_VOICE);
    const section = words(waiting.split('id="no-voice"')[1]);
    for (const line of [NO_VOICE_HELP.TITLE, NO_VOICE_HELP.MOBILE, NO_VOICE_HELP.LANDLINE, NO_VOICE_HELP.FAILS, NO_VOICE_HELP.TEXT]) expect(section).toContain(line);
    for (const { lead, rest } of [NO_VOICE_HELP.BSL, NO_VOICE_HELP.RELAY, NO_VOICE_HELP.TEXTPHONE]) expect(section).toContain(`${lead} ${rest}`);
    await answer(FIVE.map(() => false));
    const ready = (await import("../lib/holding")).holdingHtml();
    expect(ready).toContain('href="/emergency"');
    expect(ready).not.toContain("tel:999");
    expect(ready).not.toContain("no-voice");
  });
});

describe("a page never opens with old words while its correction is off", () => {
  it("waits for the sharing page's quick exit only once sharing opens, because sharing comes after the launch (Ben, 29 Dec)", async () => {
    expect((await load(["QUICK_EXIT_LINE"])).siteOpened("off")).toBe(true);
    vi.doMock("../lib/sync/held", () => ({ sharingHeld: () => false }));
    try { expect((await load(["QUICK_EXIT_LINE"])).siteOpened("off")).toBe(false); } finally { vi.doUnmock("../lib/sync/held"); }
  });
  it.each(["codeWordFixesHeld", "helpPageLinesHeld", "missingChildHelpHeld", "pictureHelpHeld", "helpPagesHeld", "watchedDeviceHeld"])("keeps keepwise.uk closed while %s", async name => {
    const site = await load([name]);
    expect(site.siteOpened("off")).toBe(false);
    expect(site.holdingAnswer("/", false, "keepwise.uk")).toBe("page");
    // Urgent help stays reachable behind the "opening soon" page, unless its own words are the ones waiting.
    const waits = name !== "codeWordFixesHeld";
    expect(site.holdingAnswer("/emergency", false, "keepwise.uk")).toBe(waits ? "page" : null);
  });

  it("waits for the online harms line only while the rebuilt help, which takes its place, is off", async () => {
    const waits = "/topics/online-harms: the line about evidence";
    await load(["helpPagesHeld", "ONLINE_HARMS"]);
    expect((await import("../lib/opening-holds")).correctionsHeld()).toContain(waits);
    expect((await load(["ONLINE_HARMS"])).siteOpened("off")).toBe(true);
    // Its words don't show then, so nothing old or unapproved is left on the page.
    const { AREAS } = await import("../lib/topics/areas");
    expect(AREAS.find(({ slug }) => slug === "online-harms")!.aiAge).toBe("AI has added new forms of old harms, such as fake images of real people.");
  });

  it("opens once every correction is on, and only with the setting", async () => {
    const site = await load([]);
    expect(site.siteOpened("off")).toBe(true);
    expect(site.siteOpened("")).toBe(false);
  });

  it("keeps /code-word behind the opening soon page while its words are held", async () => {
    const site = await load(["codeWordFixesHeld"]);
    for (const path of ["/code-word", "/code-word/", "/code-word/join"]) expect(site.holdingAnswer(path, false, "keepwise.uk"), path).toBe("page");
    expect(site.holdingAnswer("/first-hour", false, "keepwise.uk")).toBeNull();
    // Nor to invited families, members or the apps.
    for (const path of ["/code-word", "/code-word/", "/code-word/join"]) expect(site.holdingAnswer(path, true, "keepwise.uk"), path).toBe("page");
    expect(site.holdingAnswer("/guides", true, "keepwise.uk")).toBeNull();
    expect((await load([])).holdingAnswer("/code-word", false, "keepwise.uk")).toBeNull();
  });

  it("stays closed on the real address when the Worker's own address is missing, wrong or another one", async () => {
    for (const address of ["", "not an address", "https://rehearsal.example", "https://www.keepwise.uk"]) {
      const env = { APP_URL: address, NEXT_PUBLIC_APP_URL: address };
      const held = await load(["pictureHelpHeld"], env);
      for (const host of ["keepwise.uk", "KEEPWISE.UK:443", "www.keepwise.uk"]) expect(held.holdingAnswer("/", false, host), `${address} ${host}`).toBe("page");
      expect((await load([], env)).holdingAnswer("/", false, "keepwise.uk"), address).toBeNull();
    }
    // Set up for the real address and asked for by another one, or by none: still closed.
    const held = await load(["pictureHelpHeld"]);
    for (const host of ["keepwise.example.workers.dev", "", null]) expect(held.holdingAnswer("/", false, host), String(host)).toBe("page");
    // A rehearsal somewhere else opens.
    expect((await load(["pictureHelpHeld"], { APP_URL: "https://rehearsal.example" })).holdingAnswer("/", false, "rehearsal.example")).toBeNull();
  });

  it("stays closed for a build that didn't pass every launch check", async () => {
    for (const ready of ["", "0", "true"]) expect((await load([], { KEEPWISE_READY: ready })).holdingAnswer("/", false, "keepwise.uk"), ready).toBe("page");
  });

  it("shows nobody an unchecked build at the real address, and keeps only urgent help (roll-75 Q01 J01-2)", async () => {
    const site = await load([], { KEEPWISE_READY: "", APP_URL: "https://rehearsal.example" });
    for (const path of ["/", "/guides", "/library", "/privacy", "/sign-in", "/guides/picture-help"]) for (const known of [true, false])
      expect(site.holdingAnswer(path, known, "keepwise.uk"), path).toBe("page");
    for (const path of ["/emergency", "/first-hour", "/icon.svg", "/fonts/manrope-var.woff2"]) expect(site.holdingAnswer(path, false, "keepwise.uk"), path).toBeNull();
    // The same build is itself at its own address, and a checked one lets invited families in.
    expect(site.holdingAnswer("/guides", true, "rehearsal.example")).toBeNull();
    expect((await load([], { KEEPWISE_HOLDING: "" })).holdingAnswer("/guides", true, "keepwise.uk")).toBeNull();
  });

  it("sorts every hold, so a new one can't be forgotten", async () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : /\.(?:ts|tsx|mjs)$/.test(entry.name) ? [join(dir, entry.name)] : []);
    const found = files("lib").concat(files("features")).flatMap(file => [...readFileSync(file, "utf8").matchAll(/export const (\w+Held) = \(\): boolean =>/g)].map(match => match[1]));
    const { NEW_PART_HOLDS, AFTER_LAUNCH_HOLDS } = await import("../lib/opening-holds");
    expect(found.sort()).toEqual([...HOLDS.map(hold => hold.split(":")[1]), ...Object.values({ ...NEW_PART_HOLDS, ...AFTER_LAUNCH_HOLDS }).map(held => held.name).filter(name => name.endsWith("Held"))].sort());
  });
});
