import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasLibraryAccess } from "../../lib/access";
import { middleware } from "../../middleware";
import { academyPages, passedLines, unreviewed } from "./reviewed-wording";

const pages = academyPages();
const FLAGS = ["KEEPWISE_RELEASE", "KEEPWISE_STUDY", "KEEPWISE_PREVIEW", "LAUNCH_ALL", "LIBRARY_PREVIEW", "ADVANCED_LIBRARY_PREVIEW"];
/** Every build a family could be sent to, and the build with nothing set. Each also with the dark flags left on by mistake. */
const BUILDS = [{ KEEPWISE_RELEASE: "r0" }, { KEEPWISE_RELEASE: "r1" }, { KEEPWISE_STUDY: "1" }, {}]
  .flatMap((build) => [build, { ...build, LIBRARY_PREVIEW: "1", ADVANCED_LIBRARY_PREVIEW: "1" }]);

function build(flags: Partial<Record<string, string>>) {
  for (const flag of FLAGS) vi.stubEnv(flag, flags[flag] ?? "");
  vi.stubEnv("NODE_ENV", "production");
}
const opens = async (path: string) => (await middleware(new NextRequest(`https://keepwise.test${path}`))).status !== 404;

afterEach(() => vi.unstubAllEnvs());

describe("academy wording that no age-group reviewer has passed", () => {
  it("covers every lesson and every longer session", () => {
    expect(pages.filter(({ path }) => /^\/library\/academy\/[^/]+\/./.test(path)).length).toBeGreaterThanOrEqual(41);
    expect(pages.filter(({ path }) => /^\/library\/advanced\/[^/]+\/./.test(path))).toHaveLength(18);
    for (const { path, lines } of pages.filter((page) => page.path.split("/").length > 4)) expect(lines.length, path).toBeGreaterThan(10);
  });

  it.each(BUILDS)("cannot be opened in a hosted build: %o", async (flags) => {
    build(flags);
    const passed = passedLines();
    const open: string[] = [];
    for (const page of pages) if (await opens(page.path) && unreviewed(page, passed).length > 0) open.push(page.path);
    // A page listed here was switched on before its words were reviewed. Review the words, or switch it off again.
    expect(open).toEqual([]);
  });

  it("stays behind a membership on the preview site, where every address answers", () => {
    build({ KEEPWISE_PREVIEW: "1", LIBRARY_PREVIEW: "1" });
    expect(hasLibraryAccess(null)).toBe(false);
    for (const file of ["wrangler.jsonc", "wrangler.preview.jsonc", "wrangler.study.jsonc"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/"(LAUNCH_ALL|LIBRARY_PREVIEW|ADVANCED_LIBRARY_PREVIEW)"/);
    }
  });

  it("notices a page that is open with one changed line", async () => {
    const page = { path: "/library/academy/8-10/example", ages: ["8-10", "adults"], lines: ["Ask first.", "Then tap."] };
    const passed = new Map([["8-10", new Set(["Ask first.", "Then tap."])], ["adults", new Set(["Ask first."])]]);
    expect(unreviewed(page, passed)).toEqual(["Then tap."]);
    // LAUNCH_ALL shows that the address itself works, so a 404 above means closed and not mistyped.
    build({ LAUNCH_ALL: "1" });
    expect(await opens("/library/academy/8-10")).toBe(true);
  });
});
