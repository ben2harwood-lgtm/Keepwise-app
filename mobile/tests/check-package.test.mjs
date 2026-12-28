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

function check(path, expected, ...manifests) {
  const result = spawnSync("python3", ["scripts/check-package.py", path, ...manifests], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, expected, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

function bundle(aab, live) {
  execFileSync("python3", ["-c", `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as archive:
    archive.writestr("base/manifest/AndroidManifest.xml", b"fixture")
    archive.writestr("base/assets/public/site.js", "window.KW_CHECKER_LIVE = " + sys.argv[2] + ";\\n")
`, aab, String(live)]);
}

test("guard compares the archived switch, bundled settings, wake scheme and actual extension", (t) => {
  const app = join(directory(t), "App.app");
  const extension = join(app, "PlugIns/CheckThis.appex");
  mkdirSync(join(app, "public"), { recursive: true });
  function settings(live, registered = true) {
    const scheme = registered ? "<key>CFBundleURLTypes</key><array><dict><key>CFBundleURLSchemes</key><array><string>keepwise</string></array></dict></array>" : "";
    writeFileSync(join(app, "Info.plist"), '<plist version="1.0"><dict><key>KWCheckerLive</key><' + live + '/>' + scheme + '</dict></plist>');
    writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = " + live + ";\n");
  }
  settings(false);
  check(app, 0);
  // The keepwise:// scheme is registered in every build (widget taps); missing it fails, checker on or off.
  settings(false, false);
  assert.match(check(app, 1), /scheme/);
  settings(true, false);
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
  bundle(aab, false);
  const manifest = join(root, "android/app/src/main/AndroidManifest.xml");
  assert.match(check(aab, 0, manifest), /No native libraries/);
  add("base/lib/armeabi-v7a/liba.so");
  add("other/lib/arm64-v8a/liba.so");
  add("base/lib/arm64-v8a/libb.so");
  assert.match(check(aab, 1, manifest), /base\/lib\/arm64-v8a\/liba.so/);
  add("base/lib/arm64-v8a/liba.so");
  add("feature/lib/x86/libc.so");
  assert.match(check(aab, 1, manifest), /feature\/lib\/x86_64\/libc.so/);
  add("feature/lib/x86_64/libc.so");
  assert.match(check(aab, 0, manifest), /base\/lib\/armeabi-v7a\/liba.so/);
  add("base/assets/unclassified.so");
  assert.match(check(aab, 1, manifest), /base\/assets\/unclassified.so/);
});

test("release manifests must match the share switch inside the Android bundle", (t) => {
  const dir = directory(t);
  const aab = join(dir, "app-release.aab");
  const manifest = join(dir, "AndroidManifest.xml");
  const off = readFileSync(join(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
  const alias = readFileSync(join(root, "scripts/send-alias.xml"), "utf8");
  const on = off.replace("<!-- send-alias -->", alias);
  bundle(aab, false);
  assert.match(check(aab, 1), /missing merged manifest/i);
  writeFileSync(manifest, off);
  check(aab, 0, manifest);
  writeFileSync(manifest, on);
  assert.match(check(aab, 1, manifest), /SEND/);
  bundle(aab, true);
  check(aab, 0, manifest);
  writeFileSync(manifest, on.replaceAll('=".', '="uk.keepwise.app.'));
  check(aab, 0, manifest);
  writeFileSync(manifest, on.replace("image/*", "text/plain"));
  assert.match(check(aab, 1, manifest), /SEND/);
  writeFileSync(manifest, off);
  assert.match(check(aab, 1, manifest), /SEND/);
});

test("signed releases inspect the actual packages before export or upload", () => {
  const workflow = readFileSync(join(root, "../.github/workflows/mobile-release.yml"), "utf8");
  assert.match(workflow, /bundleRelease[\s\S]*python3 scripts\/check-package\.py "\$aab"[\s\S]*actions\/upload-artifact/);
  assert.match(workflow, /python3 scripts\/check-package\.py "\$aab" .*merged_manifest.*release.*AndroidManifest\.xml/);
  assert.match(workflow, /xcodebuild archive[\s\S]*python3 ..\/..\/scripts\/check-package\.py "\$RUNNER_TEMP\/App.xcarchive\/Products\/Applications\/App.app"[\s\S]*xcodebuild -exportArchive/);
  assert.doesNotMatch(workflow, /test -d .*CheckThis\.appex/);
});
