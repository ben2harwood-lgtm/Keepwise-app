import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACADEMY_OPEN, academyOpens } from "../../lib/academy/open.mjs";
import { ADVANCED_TRACKS } from "../../lib/academy/advanced";
import { TRACKS } from "../../lib/academy/tracks";
import { isLaunchPath } from "../../lib/launch";
import { academyPages } from "./reviewed-wording";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
beforeEach(() => { for (const flag of ["LAUNCH_ALL", "KEEPWISE_PREVIEW", "ADVANCED_LIBRARY_PREVIEW"]) vi.stubEnv(flag, ""); vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("../../lib/academy/open.mjs"); vi.resetModules(); });

const some = ["/library/academy/8-10/ask-before-you-tap", "/library/academy/13-14/practice/sim-09-a", "/library/advanced/teens/group-chat-screenshots"];

describe("opening the academy a page at a time", () => {
  it("opens an address and the lists above it, and nothing beside it", () => {
    for (const path of [...some, "/library/academy", "/library/academy/8-10", "/library/academy/practice", "/library/advanced", "/library/advanced/teens"]) {
      expect(academyOpens(path, some), path).toBe(true);
    }
    for (const path of ["/library", "/", "/library/academy/8-10/what-game-coins-cost", "/library/academy/11-12", "/library/academy/missions", "/library/academy/look-closer",
      "/library/academy/8-10/ask-before-you-tap/x", "/library/academy/8", "/library/advanced/grandparent", "/library/advanced/teens/x"]) {
      expect(academyOpens(path, some), path).toBe(false);
    }
  });

  it("is closed until an address is listed", () => {
    if (ACADEMY_OPEN.length === 0) for (const path of [...some, "/library/academy", "/library/advanced"]) expect(isLaunchPath(path), path).toBe(false);
    for (const path of ACADEMY_OPEN) expect(isLaunchPath(path), path).toBe(true);
  });

  it("lists only addresses that have a page", async () => {
    const pages = new Set(["/library/academy/look-closer", ...academyPages().map((page) => page.path),
      ...ADVANCED_TRACKS.flatMap((t) => t.sessions.map((s) => `/library/advanced/${t.id}/${s.id}`))]);
    expect(ACADEMY_OPEN.filter((path) => !pages.has(path))).toEqual([]);
  });

  it("lists only the open lesson and session on the academy home and the age page", async () => {
    vi.doMock("../../lib/academy/open.mjs", async (original) => {
      const real = await original<typeof import("../../lib/academy/open.mjs")>();
      return { ...real, ACADEMY_OPEN: some, academyOpens: (path: string) => real.academyOpens(path, some) };
    });
    const links = (html: string) => [...html.matchAll(/href="(\/library\/a[^"#]+)/g)].map((match) => match[1]);
    const { default: Home } = await import("../../app/library/academy/page");
    const home = renderToStaticMarkup(await Home());
    expect(new Set(links(home))).toEqual(new Set(["/library/academy", "/library/academy/8-10", "/library/academy/practice", "/library/advanced/teens"]));
    const { default: Track } = await import("../../app/library/academy/[track]/page");
    const track = links(renderToStaticMarkup(await Track({ params: Promise.resolve({ track: "8-10" }) })));
    expect(new Set(track)).toEqual(new Set([some[0], "/library/academy"]));
    await expect(Track({ params: Promise.resolve({ track: "adults" }) })).rejects.toThrow(/404/);
    const { default: Longer } = await import("../../app/library/advanced/[track]/page");
    const longer = renderToStaticMarkup(await Longer({ params: Promise.resolve({ track: "teens" }) }));
    expect(new Set(links(longer))).toEqual(new Set([some[2], "/library/advanced", "/library/academy"]));
    expect(longer).not.toContain("Draft for testing");
    expect(TRACKS[0].activities.length).toBeGreaterThan(1);
  });

  it("deals Look closer cards from open lessons only", async () => {
    const { cardTracks, CARDS } = await import("../../lib/academy/look-closer");
    expect(cardTracks()).toEqual([]);
    const card = CARDS.find(({ track }) => track === "13-14")!;
    vi.doMock("../../lib/academy/open.mjs", async (original) => {
      const real = await original<typeof import("../../lib/academy/open.mjs")>();
      const list = [`/library/academy/${card.track}/${card.activity}`];
      return { ...real, ACADEMY_OPEN: list, academyOpens: (path: string) => real.academyOpens(path, list) };
    });
    vi.resetModules();
    const opened = (await import("../../lib/academy/look-closer")).cardTracks();
    expect(opened.map(({ id }) => id)).toEqual([card.track]);
    expect(new Set(opened[0].cards.map(({ activity }) => activity))).toEqual(new Set([card.activity]));
  });

  it("lets a listed longer session through the middleware, and keeps every other one a 404", async () => {
    vi.doMock("../../lib/academy/open.mjs", async (original) => {
      const real = await original<typeof import("../../lib/academy/open.mjs")>();
      return { ...real, ACADEMY_OPEN: some, academyOpens: (path: string) => real.academyOpens(path, some) };
    });
    vi.stubEnv("NODE_ENV", "production");
    const { serve } = await import("../../middleware");
    const status = (path: string) => serve(new NextRequest(new URL(path, "https://example.test"))).status;
    for (const path of ["/library/advanced", "/library/advanced/teens", some[2], `${some[2]}/`]) expect(status(path), path).toBe(200);
    const closed = ADVANCED_TRACKS.flatMap((t) => [`/library/advanced/${t.id}`, ...t.sessions.map((s) => `/library/advanced/${t.id}/${s.id}`)])
      .filter((path) => path !== some[2] && path !== "/library/advanced/teens");
    expect(closed.length).toBe(19);
    for (const path of [...closed, "/library/advanced/teens/x", `${some[2]}/x`]) expect(status(path), path).toBe(404);
    // Opening every other page doesn't open these, and the free site never has them.
    vi.stubEnv("LAUNCH_ALL", "1");
    for (const path of closed) expect(status(path), path).toBe(404);
    vi.stubEnv("LAUNCH_ALL", "");
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const path of [some[2], "/library/advanced"]) expect(status(path), path).toBe(404);
  });
});
