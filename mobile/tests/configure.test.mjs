import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const files = ["www/site.js", "capacitor.config.json", "ios/App/App/Info.plist", "ios/App/CheckThis/Info.plist", "android/app/src/main/res/values/strings.xml"];

test("configure switches the checker on and off in all three places, and leaves the committed files as they were", async t => {
  // Exercise both generated states only on copies, never in the store build or alongside its parallel tests.
  const root = mkdtempSync(join(import.meta.dirname, "fixture-"));
  t.after(() => rmSync(root, { recursive: true }));
  for (const file of [...files, "scripts/configure.mjs"]) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    copyFileSync(new URL("../" + file, import.meta.url), join(root, file));
  }
  // The copy sits in a temporary folder, so point its one shared import at the real file.
  const copy = join(root, "scripts/configure.mjs");
  writeFileSync(copy, readFileSync(copy, "utf8").replace('"../../lib/account-release.mjs"', JSON.stringify(new URL("../../lib/account-release.mjs", import.meta.url).href)));
  const { configure } = await import(pathToFileURL(copy));
  const read = (p) => readFileSync(join(root, p), "utf8");
  const saved = Object.fromEntries(files.map((f) => [f, read(f)]));
  configure("https://keepwise.uk", { checkerLive: true });
  assert.match(read("www/site.js"), /KW_CHECKER_LIVE = true;/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
  assert.match(read("ios/App/CheckThis/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>true</);
  configure("https://keepwise.uk");
  for (const f of files) assert.equal(read(f), saved[f], `${f} should match what is committed`);
});
