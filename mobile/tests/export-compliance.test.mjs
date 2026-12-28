import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("export compliance (Q06 J01-20): Info.plist declares no non-exempt encryption", () => {
  const plist = read("../ios/App/App/Info.plist");
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.equal(plist.match(/ITSAppUsesNonExemptEncryption/g).length, 1);
});

test("export compliance: the iOS code uses only Apple's system crypto, as SUBMISSION.md's evidence says", () => {
  // If this fails, a new crypto source was added: update the evidence in docs/mobile/SUBMISSION.md (blocker 8)
  // and re-check the ITSAppUsesNonExemptEncryption answer before changing this list.
  const allowed = new Set(["Capacitor", "CoreGraphics", "CryptoKit", "Foundation", "ImageIO", "LocalAuthentication",
    "Network", "Security", "StoreKit", "SwiftUI", "UIKit", "UIKit.UIGestureRecognizerSubclass", "UniformTypeIdentifiers",
    "WebKit", "WidgetKit"]);
  for (const folder of ["App", "CheckThis", "Widgets"]) {
    for (const file of readdirSync(new URL(`../ios/App/${folder}/`, import.meta.url)).filter((f) => f.endsWith(".swift"))) {
      for (const [, module] of read(`../ios/App/${folder}/${file}`).matchAll(/^import (\S+)/gm)) {
        assert.ok(allowed.has(module), `${folder}/${file} imports ${module}`);
      }
    }
  }
  const mobile = JSON.parse(read("../package.json"));
  const site = JSON.parse(read("../../package.json"));
  const names = Object.keys({ ...mobile.dependencies, ...mobile.devDependencies, ...site.dependencies });
  for (const name of names) assert.doesNotMatch(name, /crypto|sodium|nacl|forge|openssl|cipher|aes/i, name);
  const evidence = read("../../docs/mobile/SUBMISSION.md");
  assert.match(evidence, /ITSAppUsesNonExemptEncryption/);
  assert.match(evidence, /CryptoKit/);
});
