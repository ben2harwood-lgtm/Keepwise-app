import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
// A Cloudflare workers.dev address names its account, so none is committed: the mobile preview host comes from the
// git-ignored mobile/preview-site.local (docs/mobile/README.md, Building).
// "example" as the account part is a placeholder that names no account (the website's holding tests use it).
const ADDRESS = /[a-z0-9-]+\.(?!example\.)[a-z0-9-]+\.workers\.dev/i;
// Known leftovers outside the mobile apps: the family study deployment's own docs and config. Remove each entry when
// its file stops naming the study host; the list may only shrink.
const LEFTOVERS = new Set([
  "docs/study/STUDY-DEPLOY.md",
  "scripts/study/check.mjs",
  "scripts/study/study.env",
  "wrangler.study.jsonc",
]);

test("no workers.dev address appears in tracked files (outside the listed study leftovers)", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\0").filter(Boolean);
  const found = [];
  for (const file of files) {
    if (LEFTOVERS.has(file) || /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|otf|mp3|wav|mp4|zip|jar|keystore)$/i.test(file)) continue;
    let text;
    try {
      text = readFileSync(join(repo, file), "utf8");
    } catch {
      continue;
    }
    if (ADDRESS.test(text)) found.push(file);
  }
  assert.deepEqual(found, []);
});

test("the mobile preview host is read from an ignored local file, never committed", () => {
  const ignore = readFileSync(join(repo, ".gitignore"), "utf8");
  assert.match(ignore, /^mobile\/preview-site\.local$/m);
  assert.equal(readFileSync(join(repo, "mobile/preview-site.local.example"), "utf8"), "https://your-preview-host.example\n");
  const configure = readFileSync(join(repo, "mobile/scripts/configure.mjs"), "utf8");
  assert.match(configure, /env\.KW_PREVIEW_SITE/);
  assert.match(configure, /const ALLOWED = new Set\(preview \? \[PRODUCTION, preview\] : \[PRODUCTION\]\);/);
  const gradle = readFileSync(join(repo, "mobile/android/app/build.gradle"), "utf8");
  assert.match(gradle, /buildConfigField "String", "PREVIEW_HOST"/);
  // Roll-122 store Q03 J01-4: the release build type sets it empty itself.
  assert.match(gradle, /release \{\s*\/\/[^\n]*\n\s*buildConfigField "String", "PREVIEW_HOST", "\\"\\""/);
  assert.match(readFileSync(join(repo, "mobile/android/app/src/main/java/uk/keepwise/app/StoreRules.java"), "utf8"),
    /static final String\[\] KEEPWISE_HOSTS = hosts\(BuildConfig\.PREVIEW_HOST\);/);
  assert.match(readFileSync(join(repo, "mobile/ios/App/App/KeepWiseBridge.swift"), "utf8"),
    /static let keepwiseHosts: Set<String> = hosts\(site: Bundle\.main\.object\(forInfoDictionaryKey: "KWSite"\) as\? String\)/);
});
