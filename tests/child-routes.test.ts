import { readdirSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { serve as middleware } from "../middleware";
import { isLaunchPath } from "../lib/launch";
import { servedPath } from "../lib/release";
import { TRACKS } from "../lib/academy/tracks";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { sitemapPaths } from "../app/sitemap";
import { academyOpens } from "../lib/academy/open.mjs";
import { COURSE_OPEN } from "./helpers/switch-state";

/**
 * Opened by its own switch: an academy address once it is in ACADEMY_OPEN (lib/academy/open.mjs), a course page once
 * /course is on the launch list. Only r1 serves them; r0 never does. Nothing else in these lists opens.
 */
const switchedOpen = (path: string) => academyOpens(path) || (COURSE_OPEN && (path === "/course" || path.startsWith("/course/")));

// Every simulation and mission on disk, held ones included: none may open, whatever its status.
const practiceRoutes = [["practice", "sims"], ["missions", "missions"]].flatMap(([route, folder]) => [
  `/library/academy/${route}`,
  ...readdirSync(`content/academy/${folder}`, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".json"))
    .map((file) => `/library/academy/${route}/${file.split("/").pop()!.split(".")[0].toLowerCase()}`),
]);

const overrides = ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"];

beforeEach(() => {
  for (const key of ["KEEPWISE_RELEASE", ...overrides]) vi.stubEnv(key, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function config() {
  const { default: nextConfig } = await import("../next.config.mjs");
  return nextConfig("phase-test");
}

for (const release of ["r0", " R1 "]) {
  it.each(overrides)("refuses a " + release.trim() + " build with %s enabled", async (key) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv(key, "1");
    await expect(config()).rejects.toThrow(/KEEPWISE_RELEASE/);
  });
}

it.each(["", "r0", "r1"])("locks the ordinary build against a runtime LAUNCH_ALL override (release '%s')", async (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  expect((await config()).env).toMatchObject({ LAUNCH_ALL: "" });
});

it.each(["r0", "r1"])("%s hides every Academy activity, course page and related family activity", (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const paths = [
    "/family-pact", "/for-schools/family-challenge", "/library/family-agreement", "/library/academy",
    ...TRACKS.flatMap(track => {
      const base = `/library/academy/${track.id}`;
      return [base, ...track.activities.map(activity => `${base}/${activity.id}`)];
    }),
    ...practiceRoutes,
    "/course", "/course/record",
    ...COURSE_SESSIONS.flatMap(({ href }) => href ? [href, `${href}/paper`] : []),
    "/library/x/academy-missions", "/library/x/academy-roles", "/library/x/lesson-player", "/library/x/simulation-player",
  ];
  expect(practiceRoutes).toHaveLength(2 + 50 + 42);
  const sitemap = sitemapPaths();
  for (const path of paths) {
    const href = path + "?from=guide#activity";
    // The sitemap never lists them, open or not.
    expect(sitemap, path).not.toContain(path);
    if (release === "r1" && switchedOpen(path)) {
      // Opened by its switch: served exactly as asked, query and fragment kept.
      expect(middleware(new NextRequest(new URL(href, "https://example.invalid"))).status, path).toBe(200);
      expect(servedPath(href), path).toBe(href);
      continue;
    }
    expect(middleware(new NextRequest(new URL(href, "https://example.invalid"))).status, path).toBe(404);
    expect(servedPath(href), path).toBeUndefined();
  }
  // The family activities and the player and mission capabilities never open through a switch.
  for (const path of ["/family-pact", "/for-schools/family-challenge", "/library/family-agreement", "/library/x/academy-missions",
    "/library/x/academy-roles", "/library/x/lesson-player", "/library/x/simulation-player"]) expect(switchedOpen(path), path).toBe(false);
});

it("keeps practice and missions off the launch list with no release set", () => {
  for (const path of practiceRoutes) {
    // Only an address opened in ACADEMY_OPEN (the practice and mission lists, one by one) is on the list and served.
    const open = academyOpens(path);
    expect(isLaunchPath(path), path).toBe(open);
    expect(middleware(new NextRequest(new URL(path, "https://example.invalid"))).status, path).toBe(open ? 200 : 404);
  }
});
