import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifestPath = "android/app/src/main/AndroidManifest.xml";
const projectPath = "ios/App/App.xcodeproj/project.pbxproj";
const files = ["www/site.js", "capacitor.config.json", "ios/App/App/Info.plist", "ios/App/CheckThis/Info.plist",
  "android/app/src/main/res/values/strings.xml", manifestPath, projectPath];

// Never switch the actual checkout on, even briefly while other tests read it.
async function isolatedConfig(t) {
  const fixture = mkdtempSync(join(root, ".configure-"));
  t.after(() => rmSync(fixture, { recursive: true }));
  for (const f of [...files, "scripts"]) cpSync(join(root, f), join(fixture, f), { recursive: true });
  // The copy sits in a temporary folder, so point its one shared import at the real file.
  const copy = join(fixture, "scripts/configure.mjs");
  writeFileSync(copy, readFileSync(copy, "utf8").replace('"../../lib/account-release.mjs"', JSON.stringify(new URL("../../lib/account-release.mjs", import.meta.url).href)));
  const { configure } = await import(pathToFileURL(copy));
  const read = (f) => readFileSync(join(fixture, f), "utf8");
  const saved = Object.fromEntries(files.map((f) => [f, read(f)]));
  return { configure, read, saved };
}

test("configure switches the checker on and off in all three places, and leaves the committed files as they were", async (t) => {
  const { configure, read, saved } = await isolatedConfig(t);
  configure("https://keepwise.uk", { checkerLive: true });
  assert.match(read("www/site.js"), /KW_CHECKER_LIVE = true;/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
  assert.match(read("ios/App/CheckThis/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>true</);
  configure("https://keepwise.uk");
  for (const f of files) assert.equal(read(f), saved[f], f + " should match what is committed");
});

test("the StoreKit plugin switch (KWAppleIAP) is false by default and only --apple-iap turns it on", async (t) => {
  const { configure, read, saved } = await isolatedConfig(t);
  assert.match(saved["ios/App/App/Info.plist"], /<key>KWAppleIAP<\/key>\s*<false\/>/);
  assert.throws(() => configure("https://keepwise.uk", { appleIap: "true" }), /boolean/);
  configure("https://keepwise.uk", { checkerLive: true });
  assert.match(read("ios/App/App/Info.plist"), /<key>KWAppleIAP<\/key>\s*<false\/>/);
  configure("https://keepwise.uk", { appleIap: true });
  assert.match(read("ios/App/App/Info.plist"), /<key>KWAppleIAP<\/key>\s*<true\/>/);
  configure("https://keepwise.uk");
  for (const f of files) assert.equal(read(f), saved[f], f + " should match what is committed");
});

test("only the isolated ON fixture advertises shares, OFF restores every committed byte", async (t) => {
  const { configure, read, saved } = await isolatedConfig(t);
  assert.throws(() => configure("https://www.keepwise.uk"), /Unknown KeepWise site/);
  assert.throws(() => configure("https://keepwise.uk", { checkerLive: "false" }), /boolean/);

  for (const checkerLive of [true, true, false, false]) {
    const { hosts } = configure("https://keepwise.uk", { checkerLive });
    assert.deepEqual(hosts, ["keepwise.uk"]);
    assert.deepEqual(JSON.parse(read("capacitor.config.json")).server.allowNavigation, hosts);
    const manifest = read(manifestPath);
    const plist = read("ios/App/App/Info.plist");
    assert.match(plist, /<key>WKAppBoundDomains<\/key>\s*<array>\s*<string>keepwise\.uk<\/string>\s*<\/array>/);
    assert.doesNotMatch(manifest, /fileprovider|FILE_PROVIDER_PATHS|@xml\/file_paths/i);
    assert.equal((read(projectPath).match(/APPLICATION_EXTENSION_API_ONLY = YES;/g) || []).length, 4); // CheckThis and Widgets (N5)
    assert.equal((read(projectPath).match(/PrivacyInfo\.xcprivacy in Resources \*\//g) || []).length, 6); // App, CheckThis and Widgets (N5)
    const target = read(projectPath).match(/\/\* App \*\/ = \{\s*isa = PBXNativeTarget;[\s\S]*?name = App;/)[0];
    assert.equal((target.match(/^\s*95C0BDA17FCACFEFE638BDFF .*,$/gm) || []).length, Number(checkerLive));
    assert.equal((target.match(/^\s*7B8B6A47D7900FA29A85F946 .*,$/gm) || []).length, Number(checkerLive));
    // The keepwise:// scheme is registered in every build (widget taps); only the share entries switch.
    assert.equal((plist.match(/<key>CFBundleURLTypes<\/key>/g) || []).length, 1);
    assert.match(plist, /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>keepwise<\/string>/);
    assert.equal((manifest.match(/<activity-alias/g) || []).length, Number(checkerLive));
    if (checkerLive) {
      assert.match(read("www/site.js"), /KW_CHECKER_LIVE = true;/);
      assert.match(plist, /<key>KWCheckerLive<\/key>\s*<true\/>/);
      assert.match(plist, /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>keepwise<\/string>/);
      assert.match(read("ios/App/CheckThis/Info.plist"), /<key>KWCheckerLive<\/key>\s*<true\/>/);
      assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>true</);
      assert.match(manifest, /android\.intent\.action\.SEND[\s\S]*text\/plain/);
      assert.match(manifest, /android:mimeType="image\/\*"/);
      assert.equal((manifest.match(/android\.intent\.action\.SEND"/g) || []).length, 2);
    } else {
      assert.doesNotMatch(manifest, /android\.intent\.action\.SEND|\.CheckThis/);
      for (const f of files) assert.equal(read(f), saved[f], f + " should match what is committed");
    }
  }
});

test("A4: --plan-offline only changes the home's Plan link flag, and only to a boolean", async (t) => {
  const { configure, read, saved } = await isolatedConfig(t);
  assert.equal(configure("https://keepwise.uk", { planOffline: true }).planOffline, true);
  assert.match(read("www/site.js"), /^window\.KW_PLAN_OFFLINE = true;$/m);
  for (const f of files.filter((f) => f !== "www/site.js")) assert.equal(read(f), saved[f], f);
  assert.throws(() => configure("https://keepwise.uk", { planOffline: "true" }), /boolean/);
  configure("https://keepwise.uk");
  assert.equal(read("www/site.js"), saved["www/site.js"]);
});

test("roll-112 Q02 J01-1: --launch is accounts, offline plan and Apple purchases on, checker off; never committed", async (t) => {
  const { configure, read, saved } = await isolatedConfig(t);
  assert.throws(() => configure("https://keepwise.uk", { accounts: "true" }), /boolean/);
  configure("https://keepwise.uk", { checkerLive: false, planOffline: true, appleIap: true, accounts: true });
  assert.match(read("www/site.js"), /KW_ACCOUNTS = true;/);
  assert.match(read("www/site.js"), /KW_PLAN_OFFLINE = true;/);
  assert.match(read("www/site.js"), /KW_CHECKER_LIVE = false;/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWAppleIAP<\/key>\s*<true\/>/);
  const cli = readFileSync(new URL("../scripts/configure.mjs", import.meta.url), "utf8");
  assert.match(cli, /args\.includes\("--launch"\)\s*\? \{ checkerLive: false, planOffline: true, appleIap: true, accounts: true \}/);
  const wf = readFileSync(new URL("../../.github/workflows/mobile-release.yml", import.meta.url), "utf8");
  assert.equal((wf.match(/node scripts\/configure\.mjs --launch/g) || []).length, 2);
  configure("https://keepwise.uk");
  for (const f of files) assert.equal(read(f), saved[f], f + " should match what is committed");
});
