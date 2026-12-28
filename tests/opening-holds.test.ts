import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const LIVE = { NEXT_PUBLIC_APP_URL: "https://keepwise.uk", APP_URL: "https://keepwise.uk", KEEPWISE_RELEASE: "r0", KEEPWISE_HOLDING: "off", KEEPWISE_PREVIEW: "", LAUNCH_ALL: "" };
const HOLDS = ["free-tools/code-word-fixes:codeWordFixesHeld", "safety/help-page-lines:helpPageLinesHeld", "safety/missing-child-help:missingChildHelpHeld",
  "safety/picture-help:pictureHelpHeld", "safety/help-pages-held:helpPagesHeld", "safety/watched-device:watchedDeviceHeld"];

/** Loads the switches with only these corrections still held. */
async function load(held: string[]) {
  vi.resetModules();
  for (const [name, value] of Object.entries(LIVE)) vi.stubEnv(name, value);
  for (const hold of HOLDS) {
    const [file, name] = hold.split(":");
    vi.doMock(`../lib/${file}`, async original => ({ ...(await original<object>()), [name]: () => held.includes(name) }));
  }
  vi.doMock("../lib/safety/line-fixes", async original => {
    const real = await original<typeof import("../lib/safety/line-fixes")>();
    return { ...real, LINE_FIXES: { ...real.LINE_FIXES, ONLINE_HARMS: { ...real.LINE_FIXES.ONLINE_HARMS, held: held.includes("ONLINE_HARMS") } } };
  });
  return { ...(await import("../lib/holding")) };
}
afterEach(() => {
  for (const hold of HOLDS) vi.doUnmock(`../lib/${hold.split(":")[0]}`);
  vi.doUnmock("../lib/safety/line-fixes");
  vi.unstubAllEnvs(); vi.resetModules();
});

describe("a page never opens with old words while its correction is off", () => {
  it.each(["codeWordFixesHeld", "helpPageLinesHeld", "missingChildHelpHeld", "pictureHelpHeld", "helpPagesHeld", "watchedDeviceHeld", "ONLINE_HARMS"])("keeps keepwise.uk closed while %s", async name => {
    const site = await load([name]);
    expect(site.siteOpened("off")).toBe(false);
    expect(site.holdingAnswer("/", false, "keepwise.uk")).toBe("page");
    // Urgent help stays reachable behind the "opening soon" page.
    expect(site.holdingAnswer("/emergency", false, "keepwise.uk")).toBeNull();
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
    expect((await load([])).holdingAnswer("/code-word", false, "keepwise.uk")).toBeNull();
  });

  it("sorts every hold, so a new one can't be forgotten", async () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : /\.(?:ts|tsx|mjs)$/.test(entry.name) ? [join(dir, entry.name)] : []);
    const found = files("lib").concat(files("features")).flatMap(file => [...readFileSync(file, "utf8").matchAll(/export const (\w+Held) = \(\): boolean =>/g)].map(match => match[1]));
    const { HIDES_ONLY } = await import("../lib/opening-holds");
    expect(found.sort()).toEqual([...HOLDS.map(hold => hold.split(":")[1]), ...HIDES_ONLY].sort());
  });
});
