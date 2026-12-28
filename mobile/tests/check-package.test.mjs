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

const offManifest = readFileSync(join(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
const onManifest = offManifest.replace("<!-- send-alias -->", readFileSync(join(root, "scripts/send-alias.xml"), "utf8"));

// J01-8: a bundle as Gradle builds it: the manifest inside is aapt2's protobuf XmlNode (Resources.proto), not XML.
// The fixture encoder writes XmlElement fields namespace_uri (2), name (3), attribute (4: namespace_uri 1, name 2,
// value 3) and child (5: XmlNode, element 1), plus a source position (3) the reader must skip.
function bundle(aab, live, manifest = offManifest) {
  execFileSync("python3", ["-c", `
import sys, zipfile
from xml.etree import ElementTree

def varint(n):
    out = b""
    while True:
        byte = n & 0x7F
        n >>= 7
        if n:
            out += bytes([byte | 0x80])
        else:
            return out + bytes([byte])

def field(number, payload):
    return varint(number << 3 | 2) + varint(len(payload)) + payload

def split(tag):
    return tag[1:].split("}") if tag.startswith("{") else ["", tag]

def element(node):
    uri, name = split(node.tag)
    out = (field(2, uri.encode()) if uri else b"") + field(3, name.encode())
    for key, value in node.attrib.items():
        a_uri, a_name = split(key)
        out += field(4, (field(1, a_uri.encode()) if a_uri else b"") + field(2, a_name.encode()) + field(3, value.encode())
                     + varint(5 << 3) + varint(16842752))
    for child in node:
        out += field(5, field(1, element(child)) + field(3, varint(1 << 3) + varint(7)))
    return out

root = ElementTree.fromstring(sys.argv[3])
with zipfile.ZipFile(sys.argv[1], "w") as archive:
    archive.writestr("base/manifest/AndroidManifest.xml", field(1, element(root)) + field(3, varint(1 << 3) + varint(1)))
    archive.writestr("base/assets/public/site.js", "window.KW_CHECKER_LIVE = " + sys.argv[2] + ";\\n")
`, aab, String(live), manifest]);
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
  const manifest = [];
  assert.match(check(aab, 0, ...manifest), /No native libraries/);
  add("base/lib/armeabi-v7a/liba.so");
  add("other/lib/arm64-v8a/liba.so");
  add("base/lib/arm64-v8a/libb.so");
  assert.match(check(aab, 1, ...manifest), /base\/lib\/arm64-v8a\/liba.so/);
  add("base/lib/arm64-v8a/liba.so");
  add("feature/lib/x86/libc.so");
  assert.match(check(aab, 1, ...manifest), /feature\/lib\/x86_64\/libc.so/);
  add("feature/lib/x86_64/libc.so");
  assert.match(check(aab, 0, ...manifest), /base\/lib\/armeabi-v7a\/liba.so/);
  add("base/assets/unclassified.so");
  assert.match(check(aab, 1, ...manifest), /base\/assets\/unclassified.so/);
});

test("Q03 J01-8: the share switch is checked against the manifest built into the Android bundle", (t) => {
  const dir = directory(t);
  const aab = join(dir, "app-release.aab");
  bundle(aab, false);
  assert.match(check(aab, 0), /Verified Android share settings for KW_CHECKER_LIVE=False/);
  bundle(aab, false, onManifest);
  assert.match(check(aab, 1), /SEND/);
  bundle(aab, true, onManifest);
  check(aab, 0);
  bundle(aab, true, onManifest.replaceAll('=".', '="uk.keepwise.app.'));
  check(aab, 0);
  bundle(aab, true, onManifest.replace("image/*", "text/plain"));
  assert.match(check(aab, 1), /SEND/);
  bundle(aab, true);
  assert.match(check(aab, 1), /SEND/);
  // A manifest file beside the bundle is no longer accepted: only what is inside the bundle counts.
  const beside = join(dir, "AndroidManifest.xml");
  writeFileSync(beside, offManifest);
  assert.match(check(aab, 1, beside), /inside the bundle/);
});

test("Q03 J01-8: a bundle without a readable manifest fails closed", (t) => {
  const dir = directory(t);
  const aab = join(dir, "app-release.aab");
  execFileSync("python3", ["-c", `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as archive:
    archive.writestr("base/assets/public/site.js", "window.KW_CHECKER_LIVE = false;\\n")
`, aab]);
  assert.match(check(aab, 1), /Missing base manifest/);
  execFileSync("python3", ["-c", `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as archive:
    archive.writestr("base/manifest/AndroidManifest.xml", b"<manifest/>")
    archive.writestr("base/assets/public/site.js", "window.KW_CHECKER_LIVE = false;\\n")
`, aab]);
  assert.match(check(aab, 1), /Invalid/);
});

test("Q03 J01-8: the iPhone check reads the Info.plist inside the archived .app, binary or XML", (t) => {
  const app = join(directory(t), "App.app");
  mkdirSync(join(app, "public"), { recursive: true });
  writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = false;\n");
  execFileSync("python3", ["-c", `
import plistlib, sys
with open(sys.argv[1], "wb") as out:
    plistlib.dump({"KWCheckerLive": False, "CFBundleURLTypes": [{"CFBundleURLSchemes": ["keepwise"]}]}, out, fmt=plistlib.FMT_BINARY)
`, join(app, "Info.plist")]);
  assert.match(check(app, 0), /KWCheckerLive=False/);
});

test("signed releases inspect the actual packages before export or upload", () => {
  const workflow = readFileSync(join(root, "../.github/workflows/mobile-release.yml"), "utf8");
  assert.match(workflow, /bundleRelease[\s\S]*python3 scripts\/check-package\.py "\$aab"[\s\S]*actions\/upload-artifact/);
  assert.match(workflow, /python3 scripts\/check-package\.py "\$aab"\n/);
  assert.doesNotMatch(workflow, /check-package\.py "\$aab" .*merged_manifest/);
  assert.match(workflow, /xcodebuild archive[\s\S]*python3 ..\/..\/scripts\/check-package\.py "\$RUNNER_TEMP\/App.xcarchive\/Products\/Applications\/App.app"[\s\S]*xcodebuild -exportArchive/);
  assert.doesNotMatch(workflow, /test -d .*CheckThis\.appex/);
});
