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
  for (const method of ["products", "purchase", "restore", "unfinished", "finish", "manageSubscriptions", "appTransaction"]) {
    assert.equal(count(plugin, new RegExp(`CAPPluginMethod\\(name: "${method}"`, "g")), 1, method);
    assert.equal(count(plugin, new RegExp(`@objc func ${method}\\(_ call: CAPPluginCall\\)`, "g")), 1, method);
  }
  assert.equal(count(plugin, /CAPPluginMethod\(/g), 7);
  assert.equal(count(project, /AppleStore\.swift in Sources \*\/,/g), 1);
});

test("a transaction is finished only by finish(), which the website calls after the server recorded it", () => {
  // Exactly one finish, inside finish(_:), of the unfinished verified transaction whose signed form the website names.
  assert.equal(count(plugin, /\.finish\(\)/g), 1);
  const finish = plugin.match(/@objc func finish\(_ call: CAPPluginCall\) \{[\s\S]*?\n    \}\n/)[0];
  assert.match(finish, /for await result in Transaction\.unfinished \{\s*guard case \.verified\(let transaction\) = result, transaction\.id == id else \{ continue \}\s*await transaction\.finish\(\)/);
  assert.match(plugin, /The plugin never finishes one by itself/);
  assert.match(finish, /guard let signed = call\.getString\("signedTransaction"\), let id = Self\.transactionId\(signed\) else/);
  assert.match(source("../components/apple/transactions.ts"),
    /if \(sent\.kind === "recorded" \|\| sent\.kind === "over"\) \{\s*try \{ await store\.finish\(\{ signedTransaction \}\); \}/);
  // Renewals and redelivered unfinished transactions reach the website, verified ones only.
  assert.match(plugin, /for await result in Transaction\.updates \{\s*Self\.waiting\.clear\(result\.unsafePayloadValue\)\s*(\/\/[^\n]*\n\s*)*guard case \.verified = result else \{\s*self\?\.notifyListeners\("unverified", data: \[:\]\)\s*continue\s*\}/);
});

test("every purchase carries the account id as appAccountToken", () => {
  assert.equal(count(plugin, /\.purchase\(/g), 1);
  assert.match(plugin, /product\.purchase\(options: \[\.appAccountToken\(token\)\]\)/);
  assert.match(plugin, /guard let token = call\.getString\("appAccountToken"\)\.flatMap\(UUID\.init\(uuidString:\)\) else \{\s*call\.reject\("Sign in first"\)\s*return/);
});

test("J01-6: a purchase has five distinct outcomes, and only a thrown error is a failure", () => {
  const purchase = plugin.match(/@objc func purchase\(_ call: CAPPluginCall\) \{[\s\S]*?\n    \}\n/)[0];
  const outcomes = [...purchase.matchAll(/call\.resolve\(\["status": "([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(outcomes)].sort(), ["cancelled", "failed", "pending", "purchased-unverified", "purchased-verified"]);
  assert.match(purchase, /guard case \.verified = result else \{\s*call\.resolve\(\["status": "purchased-unverified"\]\)/);
  assert.match(purchase, /case \.pending:\s*(?:\/\/[^\n]*\n\s*)?Self\.waiting\.mark\(productId, token: token, account: account\)\s*call\.resolve\(\["status": "pending"\]\)/);
  assert.match(purchase, /@unknown default:[^\n]*\n[^\n]*\n\s*call\.resolve\(\["status": "pending"\]\)/);
  assert.match(purchase, /\} catch \{\s*call\.resolve\(\["status": "failed", "sheetOpened": opened\]\)/);
  assert.doesNotMatch(purchase, /"unknown"|"verified"|"unverified"|Purchase failed/);
});

test("J01-7: unfinished transactions are listed for the website, verified ones sent, unverified only counted, none finished", () => {
  assert.match(plugin, /for await result in Transaction\.unfinished \{\s*Self\.waiting\.clear\(result\.unsafePayloadValue\)\s*if case \.verified = result \{ signed\.append\(result\.jwsRepresentation\) \} else \{ unverified \+= 1 \}/);
  assert.match(plugin, /call\.resolve\(\["signedTransactions": signed, "unverified": unverified, "waiting": Self\.waiting\.list\(\)\]\)/);
});

test("A7: the iPhone app opens exactly the two Apple POST routes, only with KWAppleIAP on, nothing else under /api/billing", () => {
  assert.match(bridge, /static let appleAppPosts: Set<String> = \["\/api\/billing\/apple\/start", "\/api\/billing\/apple\/transaction"\]/);
  assert.match(bridge, /if method\?\.uppercased\(\) == "POST", AppleStorePlugin\.enabled, let url,/);
  assert.match(bridge, /parts\.port == nil, parts\.query == nil,\s*parts\.fragment == nil, appleAppPosts\.contains\(parts\.percentEncodedPath\)/);
  // Both checks read the host the same way: lower case, no trailing dot.
  assert.match(bridge, /keepwiseHosts\.contains\(normalHost\(parts\)\), parts\.port == nil/);
  assert.match(bridge, /let host = normalHost\(parts\)\s*if host == "stripe\.com"/);
  assert.match(bridge, /if StoreRules\.isBlocked\(url, method: navigationAction\.request\.httpMethod\) \{ return true \}/);
  assert.match(bridge, /static let blockedPaths = \["\/checkout", "\/pricing", "\/gift", "\/api\/billing"\]/);
  const config = source("../lib/apple-iap/config.ts");
  assert.match(config, /APPLE_START_PATH = "\/api\/billing\/apple\/start"/);
  assert.match(config, /method === "POST" && isIosStoreApp\(userAgent\) && \(pathname === APPLE_START_PATH \|\| pathname === APPLE_TRANSACTION_PATH\)/);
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
  for (const method of ["products", "purchase", "restore", "unfinished", "finish", "manageSubscriptions", "appTransaction"]) {
    assert.match(plugin, new RegExp(`@objc func ${method}\\(_ call: CAPPluginCall\\) \\{\\s*if refuseWhenOff\\(call\\) \\{ return \\}`), method);
  }
});

test("the app's signed record comes from AppTransaction.shared only, never refresh(), and is left out when unavailable", () => {
  const method = plugin.match(/@objc func appTransaction\(_ call: CAPPluginCall\) \{[\s\S]*?\n    \}\n/)[0];
  assert.match(method, /guard let result = try\? await AppTransaction\.shared else \{\s*call\.resolve\(\[:\]\)\s*return/);
  // Verified or unverified, both go: the server checks it.
  assert.match(method, /call\.resolve\(\["appTransaction": result\.jwsRepresentation\]\)/);
  assert.doesNotMatch(method, /case \.verified|case \.unverified|call\.reject\("(?!Unavailable)/);
  assert.doesNotMatch(plugin, /\.refresh\(/);
});

test("Ask to Buy: a pending purchase is remembered on the phone for the account that asked, until its transaction arrives or 24 hours pass", () => {
  const purchase = plugin.match(/@objc func purchase\(_ call: CAPPluginCall\) \{[\s\S]*?\n    \}\n/)[0];
  assert.equal(count(plugin, /Self\.waiting\.mark\(/g), 1, "marked only when purchase() returns .pending");
  assert.match(purchase, /case \.success\(let result\):\s*Self\.waiting\.clear\(productId, token: token\)/);
  // Cleared wherever a transaction for the product shows up: updates, unfinished and restore.
  assert.equal(count(plugin, /Self\.waiting\.clear\(result\.unsafePayloadValue\)/g), 3);
  assert.match(plugin, /static let maxAge: TimeInterval = 24 \* 60 \* 60/);
  // Older than a day, or dated more than a day ahead (the clock moved), is dropped.
  assert.match(plugin, /marks\.removeAll \{ abs\(now\.timeIntervalSince\(\$0\.at\)\) > Self\.maxAge \}/);
  // No note without the website's account mark.
  assert.match(plugin, /func mark\(_ productId: String, token: UUID, account: String, at now: Date = Date\(\)\) \{\s*guard !account\.isEmpty else \{ return \}/);
  // One locked way to the note: no other line reads or writes it.
  const change = plugin.match(/private func change<T>[\s\S]*?\n    \}\n/)[0];
  assert.match(change, /Self\.lock\.lock\(\)\s*defer \{ Self\.lock\.unlock\(\) \}/);
  assert.equal(count(plugin, /\bdefaults\.(?!standard)\w+\(/g), count(change, /\bdefaults\.\w+\(/g));
  assert.match(plugin, /static var waiting = AskToBuyMarks\(defaults: \.standard\)/);
});

test("roll-85 Q03 J01-5: when the server asks, the phone checks it is in Apple's test shop straight before the sheet", () => {
  assert.match(plugin, /let testShopOnly = call\.getBool\("testShopOnly"\) \?\? false/);
  assert.match(plugin, /if testShopOnly \{\s*guard case \.verified\(let app\)\? = try\? await AppTransaction\.shared,\s*app\.environment == \.sandbox \|\| app\.environment == \.xcode else \{\s*call\.resolve\(\["status": "failed", "sheetOpened": opened\]\)\s*return\s*\}\s*\}\s*guard let product = try await Product\.products/);
});
