/**
 * A feature that still says "draft" is checked less strictly than one that is published. On 28 December 2026 that hid a
 * missing list of sources, which would have stopped the build on the day the feature opened. So every feature is read
 * here as if it were already published and switched on. A withdrawn feature is left out: it isn't coming back as it is.
 */
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "@/contracts/capability";
import { isLaunchPath } from "@/lib/launch";

/** Drafts with no sources yet. They can't open like this, so none of them may be on the launch list. */
const NO_SOURCES_YET = [
  "academy-missions", "academy-roles", "first-session", "household-maintenance", "library-search", "my-way",
  "offline-household-pack", "recovery-map", "request-check",
];

const root = join(process.cwd(), "features");
const names = readdirSync(root).filter((name) => existsSync(join(root, name, "manifest.ts")));
const features = await Promise.all(names.map(async (name) =>
  ({ name, manifest: (await import(`../../features/${name}/manifest.ts`)).manifest })));
const coming = features.filter(({ manifest }) => manifest.reviewStatus !== "withdrawn");
const switchedOn = (manifest: object) =>
  parseCapabilityManifest({ ...manifest, reviewStatus: "published", release: "enabled" });

describe("every feature can really be switched on", () => {
  it("reads the features, including the four that open at launch", () => {
    expect(coming.map(({ name }) => name)).toEqual(expect.arrayContaining([
      "something-happened", "ai-apps-compared", "monitoring-apps", "clean-up-whats-public", ...NO_SOURCES_YET,
    ]));
  });

  it("would catch a feature with no sources", () => {
    const { manifest } = coming.find(({ name }) => name === "something-happened")!;
    expect(switchedOn({ ...manifest, sourceIds: [] })).toBeNull();
  });

  it.each(coming.filter(({ name }) => !NO_SOURCES_YET.includes(name)))("$name is valid when published and enabled", ({ manifest }) => {
    expect(switchedOn(manifest)).not.toBeNull();
  });

  it.each(coming.filter(({ name }) => NO_SOURCES_YET.includes(name)))("$name stays off the launch list until it has sources", ({ manifest }) => {
    expect(manifest.sourceIds, "It has sources now: take it off NO_SOURCES_YET").toEqual([]);
    expect(isLaunchPath(`/library/x/${manifest.slug}`)).toBe(false);
  });
});
