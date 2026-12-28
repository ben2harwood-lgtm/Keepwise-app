// A7-1: the iPhone StoreKit 2 plugin (ios/App/App/AppleStore.swift), checked at source level.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const plugin = source("ios/App/App/AppleStore.swift");
const bridge = source("ios/App/App/KeepWiseBridge.swift");
const project = source("ios/App/App.xcodeproj/project.pbxproj");
const count = (text, pattern) => (text.match(pattern) ?? []).length;

test("the plugin is registered once, with each method listed once", () => {
  assert.equal(count(bridge, /registerPluginInstance\(appleStore\)/g), 1);
  assert.equal(count(bridge, /let appleStore = AppleStorePlugin\(\)/g), 1);
  assert.match(plugin, /let jsName = "AppleStore"/);
  for (const method of ["products", "purchase", "restore", "manageSubscriptions"]) {
    assert.equal(count(plugin, new RegExp(`CAPPluginMethod\\(name: "${method}"`, "g")), 1, method);
    assert.equal(count(plugin, new RegExp(`@objc func ${method}\\(_ call: CAPPluginCall\\)`, "g")), 1, method);
  }
  assert.equal(count(plugin, /CAPPluginMethod\(/g), 4);
  assert.equal(count(project, /AppleStore\.swift in Sources \*\/,/g), 1);
});

test("no transaction is finished before the server accepts it (A7-1 never finishes one)", () => {
  assert.doesNotMatch(plugin, /\.finish\(\)/);
  assert.match(plugin, /never finishes a transaction/);
  // Renewals and redelivered unfinished transactions reach the website, verified ones only.
  assert.match(plugin, /for await result in Transaction\.updates \{\s*guard case \.verified = result else \{ continue \}/);
});

test("every purchase carries the account id as appAccountToken", () => {
  assert.equal(count(plugin, /\.purchase\(/g), 1);
  assert.match(plugin, /product\.purchase\(options: \[\.appAccountToken\(token\)\]\)/);
  assert.match(plugin, /guard let token = call\.getString\("appAccountToken"\)\.flatMap\(UUID\.init\(uuidString:\)\) else \{\s*call\.reject\("Sign in first"\)\s*return/);
});

test("StoreKit 2 only: no third-party SDK, no analytics, Apple's own manage sheet", () => {
  assert.deepEqual([...plugin.matchAll(/^import (\w+)/gm)].map(m => m[1]).sort(), ["Capacitor", "Foundation", "StoreKit", "UIKit"]);
  assert.match(plugin, /AppStore\.showManageSubscriptions\(in: scene\)/);
  assert.match(plugin, /try await AppStore\.sync\(\)/);
  assert.doesNotMatch(plugin, /SKPaymentQueue|RevenueCat|Analytics|URLSession/);
});

test("the StoreKit test file holds the three placeholder products, marked test-only, at the planned web prices, with no intro offers", () => {
  const storekit = JSON.parse(source("ios/App/App/Products.storekit"));
  const subs = storekit.subscriptionGroups.flatMap(group => group.subscriptions);
  assert.equal(storekit.subscriptionGroups.length, 1);
  assert.deepEqual(subs.map(sub => sub.productID).sort(),
    ["uk.keepwise.family.monthly", "uk.keepwise.family.yearly", "uk.keepwise.familyplus.yearly"]);
  for (const sub of subs) {
    assert.match(sub.referenceName, /^TEST-ONLY /);
    assert.match(sub.localizations[0].description, /^TEST ONLY/);
    assert.equal(sub.introductoryOffer, null);
  }
  // The planned web prices (lib/pricing.ts); the Apple prices themselves still wait for approval.
  assert.deepEqual(Object.fromEntries(subs.map(sub => [sub.productID, sub.displayPrice])),
    { "uk.keepwise.family.monthly": "11.00", "uk.keepwise.family.yearly": "99.00", "uk.keepwise.familyplus.yearly": "199.00" });
  // Not shipped in the app bundle: only the AppTests target (StoreKitTest) bundles it.
  const appResources = project.match(/504EC3021FED79650016851F \/\* Resources \*\/ = \{[\s\S]*?\};/)[0];
  const testResources = project.match(/0EA58DB936FF9D33BCB7E8EA \/\* Resources \*\/ = \{[\s\S]*?\};/)[0];
  assert.doesNotMatch(appResources, /Products\.storekit/);
  assert.match(testResources, /Products\.storekit in Resources/);
  assert.equal(count(project, /Products\.storekit in Resources \*\/,/g), 1);
});

test("KWAppleIAP is off by default: plugin not registered, every method rejects, no listener starts", () => {
  const plist = source("ios/App/App/Info.plist");
  assert.match(plist, /<key>KWAppleIAP<\/key>\s*<false\/>/);
  assert.match(plugin, /static var enabled: Bool \{ \(Bundle\.main\.object\(forInfoDictionaryKey: "KWAppleIAP"\) as\? Bool\) \?\? false \}/);
  assert.match(bridge, /if AppleStorePlugin\.enabled \{ bridge\?\.registerPluginInstance\(appleStore\) \}/);
  assert.match(plugin, /override public func load\(\) \{\s*guard Self\.enabled else \{ return \}\s*updates = Task/);
  for (const method of ["products", "purchase", "restore", "manageSubscriptions"]) {
    assert.match(plugin, new RegExp(`@objc func ${method}\\(_ call: CAPPluginCall\\) \\{\\s*if refuseWhenOff\\(call\\) \\{ return \\}`), method);
  }
});
