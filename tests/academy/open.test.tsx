import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACADEMY_OPEN, academyOpens } from "../../lib/academy/open.mjs";
import { TRACKS } from "../../lib/academy/tracks";
import { isLaunchPath } from "../../lib/launch";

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
});
