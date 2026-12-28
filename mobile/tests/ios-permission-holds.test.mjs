import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const plistPath = "mobile/ios/App/App/Info.plist";
const plist = read("../ios/App/App/Info.plist");
const { claims } = JSON.parse(read("../../content/claims/register.json"));
const release = read("../../docs/mobile/RELEASE.md");

/** Every permission string iOS shows the user: each *UsageDescription key and its text. */
const usage = [...plist.matchAll(/<key>(NS\w+UsageDescription)<\/key>\s*<string>([^<]*)<\/string>/g)]
  .map(([, key, text]) => ({ key, text }));

test("every iOS permission string in Info.plist has its exact wording in the claims register", () => {
  assert.ok(usage.length >= 3, "Face ID, camera and Photos strings are read");
  for (const { key, text } of usage) {
    const claim = claims.find((c) => c.wording === text && c.sources.includes(plistPath) && c.status !== "withdrawn");
    assert.ok(claim, `${key} has no claim in content/claims/register.json`);
  }
});

test("release blocker: while an iOS permission string waits for Ben, RELEASE.md holds the release with its claim id", () => {
  // Like CLM-8502 (emergency.test.mjs): the mobile tests have no release mode, so the gate is the HOLD line.
  const hold = release.match(/\*\*HOLD iOS permission strings ([^*]*?) \(release blocker\):\*\*/);
  for (const { key, text } of usage) {
    const claim = claims.find((c) => c.wording === text && c.sources.includes(plistPath) && c.status !== "withdrawn");
    if (!claim || claim.status === "approved") continue;
    assert.ok(hold, `${key} (${claim.id}) is ${claim.status}: keep its release blocker in docs/mobile/RELEASE.md`);
    assert.ok(hold[1].split(/,\s*/).includes(claim.id), `${claim.id} is named on the HOLD line in docs/mobile/RELEASE.md`);
  }
});
