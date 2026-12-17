import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifestPath = "android/app/src/main/AndroidManifest.xml";
const projectPath = "ios/App/App.xcodeproj/project.pbxproj";
const files = ["www/site.js", "capacitor.config.json", "ios/App/App/Info.plist", "ios/App/CheckThis/Info.plist",
  "android/app/src/main/res/values/strings.xml", manifestPath, projectPath];

// Never switch the actual checkout on, even briefly while other tests read it.
test("only the isolated ON fixture advertises shares, OFF restores every committed byte", async (t) => {
  const fixture = mkdtempSync(join(root, ".configure-"));
  t.after(() => rmSync(fixture, { recursive: true }));
  for (const f of [...files, "scripts"]) cpSync(join(root, f), join(fixture, f), { recursive: true });
  const { configure } = await import(pathToFileURL(join(fixture, "scripts/configure.mjs")));
  const read = (f) => readFileSync(join(fixture, f), "utf8");
  const saved = Object.fromEntries(files.map((f) => [f, read(f)]));
  assert.throws(() => configure("https://www.keepwise.uk"), /Unknown KeepWise site/);
  assert.throws(() => configure("https://keepwise.uk", { checkerLive: "false" }), /boolean/);

  for (const checkerLive of [true, true, false, false]) {
    configure("https://keepwise.uk", { checkerLive });
    const manifest = read(manifestPath);
    const plist = read("ios/App/App/Info.plist");
    const target = read(projectPath).match(/\/\* App \*\/ = \{\s*isa = PBXNativeTarget;[\s\S]*?name = App;/)[0];
    assert.equal((target.match(/^\s*95C0BDA17FCACFEFE638BDFF .*,$/gm) || []).length, Number(checkerLive));
    assert.equal((target.match(/^\s*7B8B6A47D7900FA29A85F946 .*,$/gm) || []).length, Number(checkerLive));
    assert.equal((plist.match(/<key>CFBundleURLTypes<\/key>/g) || []).length, Number(checkerLive));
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
