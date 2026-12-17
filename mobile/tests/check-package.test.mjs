import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
function directory(t) {
  const dir = mkdtempSync(join(root, ".package-"));
  t.after(() => rmSync(dir, { recursive: true }));
  return dir;
}

function check(path, expected) {
  const result = spawnSync("python3", ["scripts/check-package.py", path], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, expected, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

test("guard compares the archived switch, bundled settings, wake scheme and actual extension", (t) => {
  const app = join(directory(t), "App.app");
  const extension = join(app, "PlugIns/CheckThis.appex");
  mkdirSync(join(app, "public"), { recursive: true });
  function settings(live, registered = live) {
    const scheme = registered ? "<key>CFBundleURLTypes</key><array><dict><key>CFBundleURLSchemes</key><array><string>keepwise</string></array></dict></array>" : "";
    writeFileSync(join(app, "Info.plist"), '<plist version="1.0"><dict><key>KWCheckerLive</key><' + live + '/>' + scheme + '</dict></plist>');
    writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = " + live + ";\n");
  }
  settings(false);
  check(app, 0);
  settings(false, true);
  assert.match(check(app, 1), /scheme/);
  settings(true);
  assert.match(check(app, 1), /CheckThis.appex/);
  mkdirSync(extension, { recursive: true });
  check(app, 0);
  writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = false;\n");
  assert.match(check(app, 1), /site.js/);
  writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = true;\nwindow.KW_CHECKER_LIVE = false;\n");
  assert.match(check(app, 1), /site.js/);
  settings(false);
  assert.match(check(app, 1), /CheckThis.appex/);
});

test("final AAB inventory requires the matching 64-bit library in the same module", (t) => {
  const dir = directory(t);
  const aab = join(dir, "app-release.aab");
  function add(path) {
    execFileSync("python3", ["-c", "import sys, zipfile; zipfile.ZipFile(sys.argv[1], 'a').writestr(sys.argv[2], b'fixture')", aab, path]);
  }
  add("base/manifest/AndroidManifest.xml");
  assert.match(check(aab, 0), /No native libraries/);
  add("base/lib/armeabi-v7a/liba.so");
  add("other/lib/arm64-v8a/liba.so");
  add("base/lib/arm64-v8a/libb.so");
  assert.match(check(aab, 1), /base\/lib\/arm64-v8a\/liba.so/);
  add("base/lib/arm64-v8a/liba.so");
  add("feature/lib/x86/libc.so");
  assert.match(check(aab, 1), /feature\/lib\/x86_64\/libc.so/);
  add("feature/lib/x86_64/libc.so");
  assert.match(check(aab, 0), /base\/lib\/armeabi-v7a\/liba.so/);
  add("base/assets/unclassified.so");
  assert.match(check(aab, 1), /base\/assets\/unclassified.so/);
});

test("signed releases inspect the actual packages before export or upload", () => {
  const workflow = readFileSync(join(root, "../.github/workflows/mobile-release.yml"), "utf8");
  assert.match(workflow, /bundleRelease[\s\S]*python3 scripts\/check-package\.py "\$aab"[\s\S]*actions\/upload-artifact/);
  assert.match(workflow, /xcodebuild archive[\s\S]*python3 ..\/..\/scripts\/check-package\.py "\$RUNNER_TEMP\/App.xcarchive\/Products\/Applications\/App.app"[\s\S]*xcodebuild -exportArchive/);
  assert.doesNotMatch(workflow, /test -d .*CheckThis\.appex/);
});
