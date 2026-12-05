import { describe, expect, it } from "vitest";
import { affectedAssets, assetCurrentness, replacementFlag, type DerivedAsset, type VersionEvidence } from "../lib/derived-assets";
const oldHash = "a".repeat(64), newHash = "b".repeat(64), assetHash = "c".repeat(64);
function source(id = "content/source.mdx", changes: Partial<VersionEvidence> = {}): VersionEvidence {
  return { id, fileHash: newHash, version: 2, reviewedHash: newHash, review: "reviewed",
    publication: "published", eligible: true, ...changes };
}
function asset(id = "print/card.html", changes: Partial<DerivedAsset> = {}): DerivedAsset {
  return { ...source(id), fileHash: assetHash, reviewedHash: assetHash, version: 1,
    dependencies: [{ sourceId: "content/source.mdx", pin: { fileHash: newHash, version: 2 } }], downloaded: false, ...changes };
}
describe("local derivative currentness and replacement requirements", () => {
  it("requires both exact historical identity and explicit exact-byte source and derivative clearance", () => {
    expect(assetCurrentness(asset(), [source()]).state).toBe("current");
    for (const change of [{ review: "unknown" }, { review: "unreviewed" }, { publication: "draft" },
      { publication: "unknown" }, { eligible: false }, { reviewedHash: oldHash }] as Partial<VersionEvidence>[]) {
      expect(assetCurrentness(asset(), [source(undefined, change)]).state).toBe("held");
      expect(assetCurrentness(asset(undefined, change), [source()]).state).toBe("held");
    }
  });
  it("does not backfill an unknown historical pin despite today's exact source hash match", () => {
    const unknown = asset(undefined, { dependencies: [{ sourceId: "content/source.mdx", pin: null }] });
    expect(assetCurrentness(unknown, [source()])).toMatchObject({ state: "unknown", reasons: ["content/source.mdx: historical derivation pin unknown"] });
    expect(assetCurrentness(asset(undefined, { dependencies: [] }), [source()]).state).toBe("unknown");
  });
  it("flags only direct dependents on revisions and keeps deterministic ordering, retries and inputs", () => {
    const stale = { dependencies: [{ sourceId: "content/source.mdx", pin: { fileHash: oldHash, version: 1 } }] };
    const assets = [asset("z/card", stale), asset("a/card", stale), asset("other/card", { dependencies: [{ sourceId: "content/other.mdx", pin: null }] })];
    const before = JSON.stringify(assets);
    const expected = affectedAssets(assets, [source()], ["content/source.mdx"]);
    expect(expected.map(f => [f.assetId, f.state])).toEqual([["a/card", "stale"], ["z/card", "stale"]]);
    expect(affectedAssets([...assets].reverse(), [source()], ["content/source.mdx", "content/source.mdx"])).toEqual(expected);
    expect(JSON.stringify(assets)).toBe(before);
    expect(affectedAssets(assets, [source()], ["content/unrelated.mdx"])).toEqual([]);
  });
  it("treats version-only revisions as stale even when bytes are equal", () => {
    expect(assetCurrentness(asset(), [source(undefined, { version: 3 })]).state).toBe("stale");
  });
  it.each([{ sources: [] }, { sources: [source(undefined, { fileHash: null })] },
    { sources: [source(undefined, { publication: "withdrawn" })] }, { sources: [source(undefined, { review: "rejected" })] }])("holds affected assets for deleted, missing, withdrawn or rejected sources: %j", ({ sources }) => {
    expect(affectedAssets([asset(), asset("unrelated", { dependencies: [] })], sources, ["content/source.mdx"]).map(f => [f.assetId, f.state]))
      .toEqual([["print/card.html", "held"]]);
  });
  it("requires all direct sources, independently of their input order", () => {
    const multi = asset(undefined, { dependencies: [...asset().dependencies, { sourceId: "content/second.mdx", pin: { fileHash: newHash, version: 2 } }] });
    const sources = [source(), source("content/second.mdx")];
    expect(assetCurrentness(multi, sources).state).toBe("current");
    expect(affectedAssets([multi], sources.reverse(), ["content/second.mdx"])[0].state).toBe("current");
    expect(assetCurrentness(multi, [source()]).state).toBe("held");
    expect(assetCurrentness(multi, [source(), source("content/second.mdx", { fileHash: oldHash, reviewedHash: oldHash })]).state).toBe("stale");
  });
  it("cannot remotely retract downloads and supplies an advisory without delivery", () => {
    expect(assetCurrentness(asset(undefined, { downloaded: true }), [])).toMatchObject({ state: "held", remoteRetractable: false,
      downloadedCopyAdvisory: "Downloaded copies cannot be remotely retracted; provide a reviewed replacement advisory when authorised" });
    expect(assetCurrentness(asset(), [source()]).downloadedCopyAdvisory).toBeNull();
  });
  it("holds rejected or unrelated replacements and preserves unknown pin/review evidence", () => {
    expect(replacementFlag(asset(), undefined, [source()])).toMatchObject({ replacementId: null, state: "unknown" });
    expect(replacementFlag(asset(), asset("replacement", { review: "rejected" }), [source()]).state).toBe("held");
    expect(replacementFlag(asset(), asset("replacement", { dependencies: [{ sourceId: "content/source.mdx", pin: null }] }), [source()]).state).toBe("unknown");
    expect(replacementFlag(asset(), asset("replacement", { review: "unknown" }), [source()]).state).toBe("held");
    expect(replacementFlag(asset(), asset("replacement", { dependencies: [] }), [source()]).state).toBe("held");
    expect(replacementFlag(asset(), asset("replacement"), [source()])).toMatchObject({ replacementId: "replacement", state: "current" });
  });
  it("rejects ambiguous or invalid identities/pins rather than choosing a winning row", () => {
    expect(() => affectedAssets([asset(), asset()], [source()], [])).toThrow("Duplicate identity");
    expect(() => assetCurrentness(asset(), [source(), source()])).toThrow("Duplicate identity");
    expect(() => assetCurrentness(asset(undefined, { dependencies: [...asset().dependencies, ...asset().dependencies] }), [source()])).toThrow("Duplicate dependency");
    expect(() => assetCurrentness(asset("../outside"), [source()])).toThrow("Invalid exact identity");
    expect(() => assetCurrentness(asset(undefined, { fileHash: "not-a-hash" }), [source()])).toThrow("Invalid hash");
    expect(() => assetCurrentness(asset(undefined, { dependencies: [{ sourceId: "content/source.mdx", pin: { fileHash: newHash, version: 0 } }] }), [source()])).toThrow("Invalid version");
    expect(() => affectedAssets([asset()], [source()], ["/absolute"])).toThrow("Invalid exact identity");
  });
});
