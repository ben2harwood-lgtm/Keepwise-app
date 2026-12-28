import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseCapabilityManifest } from "../../contracts/capability";
import { parseSourceRecord } from "../../contracts/source";
import { manifest } from "../../features/something-happened/manifest";
import { SOURCES } from "../../features/something-happened/words";
import { ACCOUNT_SOURCES } from "../../features/something-happened/words-account";
import { BULLYING_SOURCES } from "../../features/something-happened/words-bullying";
import { PHONE_SOURCES } from "../../features/something-happened/words-phone";
import { PICTURE_SOURCES } from "../../features/something-happened/words-picture";
import { SPENDING_SOURCES } from "../../features/something-happened/words-spending";
import { collectSources } from "../../scripts/sources/watch.mjs";

const folder = "content/sources/something-happened";
const listed = [SOURCES, ACCOUNT_SOURCES, PHONE_SOURCES, BULLYING_SOURCES, PICTURE_SOURCES, SPENDING_SOURCES]
  .flatMap((list) => list.map(([, url]) => url as string));
const record = (id: string) => parseSourceRecord(JSON.parse(readFileSync(`${folder}/${id}.json`, "utf8")));

it("can be switched on without the catalogue refusing it", () => {
  expect(parseCapabilityManifest({ ...manifest, reviewStatus: "published", release: "enabled" })).not.toBeNull();
});

it("names every page the six plans list, and nothing else", () => {
  expect(readdirSync(folder).map((file) => file.replace(".json", "")).sort()).toEqual([...manifest.sourceIds].sort());
  expect(manifest.sourceIds.map((id) => record(id)?.url).sort()).toEqual([...listed].sort());
});

it("has a sound record for each page, which the weekly watcher collects", () => {
  const watched = collectSources();
  for (const id of manifest.sourceIds) {
    const source = record(id);
    expect(source, id).not.toBeNull();
    expect(source!.id).toBe(id);
    expect(source!.contentHash, id).toBe(createHash("sha256").update(`${source!.url}\n${source!.supportingSection}`).digest("hex"));
    expect(watched.get(source!.url), id).toContain(`source:${id}`);
  }
});
