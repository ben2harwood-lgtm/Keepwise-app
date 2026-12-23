import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { serve as middleware } from "../middleware";
import { servedPath } from "../lib/release";
import { TRACKS } from "../lib/academy/tracks";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { sitemapPaths } from "../app/sitemap";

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
    "/course", "/course/record",
    ...COURSE_SESSIONS.flatMap(({ href }) => href ? [href, `${href}/paper`] : []),
    "/library/x/academy-missions", "/library/x/academy-roles", "/library/x/lesson-player", "/library/x/simulation-player",
  ];
  const sitemap = sitemapPaths();
  for (const path of paths) {
    const href = path + "?from=guide#activity";
    expect(middleware(new NextRequest(new URL(href, "https://example.invalid"))).status, path).toBe(404);
    expect(servedPath(href), path).toBeUndefined();
    expect(sitemap, path).not.toContain(path);
  }
});
