import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { configure } from "../scripts/configure.mjs";

const files = ["www/site.js", "capacitor.config.json", "ios/App/App/Info.plist", "ios/App/CheckThis/Info.plist", "android/app/src/main/res/values/strings.xml"];
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("configure switches the checker on and off in all three places, and leaves the committed files as they were", () => {
  const saved = Object.fromEntries(files.map((f) => [f, read(f)]));
  try {
    configure("https://keepwise.uk", { checkerLive: true });
    assert.match(read("www/site.js"), /KW_CHECKER_LIVE = true;/);
    assert.match(read("ios/App/App/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
    assert.match(read("ios/App/CheckThis/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
    assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>true</);
    configure("https://keepwise.uk");
    for (const f of files) assert.equal(read(f), saved[f], `${f} should match what is committed`);
  } finally {
    for (const f of files) writeFileSync(new URL(`../${f}`, import.meta.url), saved[f]);
  }
});
