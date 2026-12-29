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

// Checker-on fixture for the iPhone: the share extension's own Info.plist, as it ships.
const shareInfo = readFileSync(join(root, "ios/App/CheckThis/Info.plist"), "utf8");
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
  writeFileSync(join(extension, "Info.plist"), shareInfo);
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
  // roll-112 Q03 J01-7: a complete set still stops the release until its 16 KB alignment is checked.
  assert.match(check(aab, 1, ...manifest), /16 KB aligned/);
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

test("Q03 J01-8: each Android SEND filter needs DEFAULT, the alias must be on, and no other share route may exist", (t) => {
  const dir = directory(t);
  const aab = join(dir, "app-release.aab");
  const fails = (live, manifest, pattern) => { bundle(aab, live, manifest); assert.match(check(aab, 1), pattern); };
  // Checker on, as shipped: passes. Checker off, as shipped: passes.
  bundle(aab, true, onManifest);
  assert.match(check(aab, 0), /KW_CHECKER_LIVE=True/);
  bundle(aab, false, offManifest);
  assert.match(check(aab, 0), /KW_CHECKER_LIVE=False/);
  // A SEND filter without the DEFAULT category, or with another one beside it.
  const noDefault = onManifest.replace('<category android:name="android.intent.category.DEFAULT" />', "");
  fails(true, noDefault, /DEFAULT/);
  fails(true, onManifest.replace('<category android:name="android.intent.category.DEFAULT" />',
    '<category android:name="android.intent.category.DEFAULT" /><category android:name="android.intent.category.BROWSABLE" />'), /DEFAULT/);
  // A second action in a SEND filter.
  fails(true, onManifest.replace('<action android:name="android.intent.action.SEND" />',
    '<action android:name="android.intent.action.SEND" /><action android:name="android.intent.action.VIEW" />'), /SEND filter/);
  // The alias, or the activity it opens, switched off while the checker is on.
  fails(true, onManifest.replace('android:exported="true">', 'android:exported="true" android:enabled="false">'), /disabled/);
  fails(true, onManifest.replace('android:name=".MainActivity"', 'android:name=".MainActivity" android:enabled="false"'), /disabled/);
  // Other ways in, checker on or off.
  for (const route of ["SEND_MULTIPLE", "SENDTO", "PROCESS_TEXT"]) {
    const extra = `<intent-filter><action android:name="android.intent.action.${route}" /><category android:name="android.intent.category.DEFAULT" /><data android:mimeType="text/plain" /></intent-filter>`;
    fails(true, onManifest.replace("</activity-alias>", extra + "</activity-alias>"), new RegExp(route));
    fails(false, offManifest.replace('<action android:name="android.intent.action.MAIN" />',
      '<action android:name="android.intent.action.MAIN" /></intent-filter>' + extra + "<intent-filter>"), new RegExp(route));
  }
});

test("Q03 J01-8: with the checker on, the iPhone share extension accepts text, one link and one picture only", (t) => {
  const app = join(directory(t), "App.app");
  const extension = join(app, "PlugIns/CheckThis.appex");
  mkdirSync(join(app, "public"), { recursive: true });
  mkdirSync(extension, { recursive: true });
  writeFileSync(join(app, "public/site.js"), "window.KW_CHECKER_LIVE = true;\n");
  writeFileSync(join(app, "Info.plist"), '<plist version="1.0"><dict><key>KWCheckerLive</key><true/><key>CFBundleURLTypes</key><array><dict><key>CFBundleURLSchemes</key><array><string>keepwise</string></array></dict></array></dict></plist>');
  const rule = (body) => shareInfo.replace(/<key>NSExtensionActivationRule<\/key>\s*<dict>[\s\S]*?<\/dict>/, `<key>NSExtensionActivationRule</key><dict>${body}</dict>`);
  const write = (text) => writeFileSync(join(extension, "Info.plist"), text);
  write(shareInfo);
  assert.match(check(app, 0), /KWCheckerLive=True/);
  const text = "<key>NSExtensionActivationSupportsText</key><true/>";
  const link = (n) => `<key>NSExtensionActivationSupportsWebURLWithMaxCount</key><integer>${n}</integer>`;
  const image = (n) => `<key>NSExtensionActivationSupportsImageWithMaxCount</key><integer>${n}</integer>`;
  write(rule(text + link(1) + image(1)));
  check(app, 0);
  for (const wrong of [text + link(1) + image(5), text + link(2) + image(1), link(1) + image(1),
    text + link(1) + image(1) + "<key>NSExtensionActivationSupportsFileWithMaxCount</key><integer>1</integer>",
    text + link(1) + "<key>NSExtensionActivationSupportsImageWithMaxCount</key><true/>",
    text + link(1) + image(1) + "<key>NSExtensionActivationSupportsMovieWithMaxCount</key><integer>1</integer>"]) {
    write(rule(wrong));
    assert.match(check(app, 1), /NSExtensionActivationRule/, wrong);
  }
  write(shareInfo.replace(/<key>NSExtensionActivationRule<\/key>\s*<dict>[\s\S]*?<\/dict>/,
    "<key>NSExtensionActivationRule</key><string>SUBQUERY (extensionItems, $e, ANY $e.attachments.registeredTypeIdentifiers UTI-CONFORMS-TO \"public.data\").@count >= 1</string>"));
  assert.match(check(app, 1), /NSExtensionActivationRule/);
  write(shareInfo.replace("com.apple.share-services", "com.apple.ui-services"));
  assert.match(check(app, 1), /not a share extension/);
  rmSync(join(extension, "Info.plist"));
  assert.match(check(app, 1), /Info.plist/);
  // The shipped extension's own Info.plist is the rule the check expects.
  assert.match(shareInfo, /<key>NSExtensionActivationSupportsText<\/key>\s*<true\/>\s*<key>NSExtensionActivationSupportsWebURLWithMaxCount<\/key>\s*<integer>1<\/integer>\s*<key>NSExtensionActivationSupportsImageWithMaxCount<\/key>\s*<integer>1<\/integer>/);
});
