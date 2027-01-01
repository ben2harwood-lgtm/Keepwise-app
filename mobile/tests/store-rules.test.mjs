import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import guard from "../www/store-guard.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
// store-guard.js names the buying paths in order to hide them, so it is checked on its own below.
const www = readdirSync(new URL("../www", import.meta.url)).filter((f) => /\.(html|js)$/.test(f) && f !== "store-guard.js");

test("the app shows no prices and no way to buy (App Store rule 3.1.1, UK steering rules)", () => {
  for (const file of www) {
    const text = read(`www/${file}`);
    assert.doesNotMatch(text, /£|\bprice|pricing|checkout|subscribe|founding|\/plan\b|\/start\b/i, file);
  }
});

const PERSONAL_SAFETY = /\b(?:if|when|someone|someone else|only) safe\b|\bstay safe\b|\bsafe (?:people|phone)\b|\bit(?:'|&#x27;)s safe to tell\b|\bkeep both safe\b|\bbut safe for now\b/gi;

test("copy avoids promises the content rules forbid", () => {
  for (const file of www) {
    const raw = read(`www/${file}`);
    const text = raw.replace(/<!--[\s\S]*?-->/g, "")
      // About the reader's own email address, not a promise about the app.
      .replace("contact us from an email address that is safe for you to use", "").replace("We will agree a safe way to check that the account is yours", "")
      // The rebuilt emergency page (off hold) tells people how to keep themselves and others safe: these exact
      // phrases are about the reader's safety, never a promise about the app. Every other "safe" still fails.
      .replace(file === "emergency.html" && raw.includes("scripts/build-offline-emergency.mjs") ? PERSONAL_SAFETY : /$^/, "");
    assert.doesNotMatch(text, /\bsafe\b|\bprotected\b|guarantee|detects? (fakes|scams)/i, file);
  }
});

test("store builds point only at keepwise.uk", () => {
  const config = JSON.parse(read("capacitor.config.json"));
  assert.deepEqual(config.server.allowNavigation, ["keepwise.uk"]);
  assert.match(read("ios/App/App/Info.plist"), /<key>WKAppBoundDomains<\/key>\s*<array>\s*<string>keepwise\.uk<\/string>\s*<\/array>/);
  assert.equal(config.server.url, undefined, "the home screen must come from the app bundle so it works offline");
  assert.match(read("www/site.js"), /"https:\/\/keepwise\.uk"/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWSite<\/key>\s*<string>https:\/\/keepwise\.uk<\/string>/);
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_site">https:\/\/keepwise\.uk</);
  assert.equal(config.android.webContentsDebuggingEnabled, false);
});

test("the home CSP allows bundled scripts and the exact injected buying guard style", () => {
  const home = read("www/index.html");
  const meta = home.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(meta && meta.index < home.search(/<link|<script/));
  const hash = createHash("sha256").update(guard.CSS).digest("base64");
  const directives = meta[1].split(/;\s*/);
  assert.deepEqual(directives.filter(d => d.startsWith("font-src")), ["font-src 'self'"]);
  assert.deepEqual(directives.filter(d => !d.startsWith("font-src")).sort(), [
    "default-src 'none'", "script-src 'self'", "style-src 'self' 'sha256-" + hash + "'",
    "img-src 'self'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'",
  ].sort());
});

test("Android has no outbound file provider or broad path grants", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.doesNotMatch(manifest, /fileprovider|FILE_PROVIDER_PATHS|@xml\/file_paths/i);
  assert.equal(existsSync(new URL("../android/app/src/main/res/xml/file_paths.xml", import.meta.url)), false);
});

test("App and CheckThis declare their required reasons and the not-yet-attested collected data, without tracking", () => {
  const project = read("ios/App/App.xcodeproj/project.pbxproj");
  for (const target of ["App", "CheckThis"]) {
    const manifest = read(`ios/App/${target}/PrivacyInfo.xcprivacy`);
    assert.match(manifest, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    assert.match(manifest, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
    // J01-3: the seven types from STORE-PACK-V1 section 4, each linked, never tracking, App Functionality only.
    assert.match(manifest, /NOT YET ATTESTED[\s\S]*?<key>NSPrivacyCollectedDataTypes<\/key>/);
    const collected = manifest.split("<key>NSPrivacyCollectedDataTypes</key>")[1].split("<key>NSPrivacyAccessedAPITypes</key>")[0];
    const entries = collected.split("<dict>").slice(1);
    // roll-112 Q04 J01-2/3: the launch app (household sharing off) sends no user content, and declares Product
    // interaction. CheckThis ships only with the checker, which sends what was shared.
    assert.deepEqual(entries.map(e => e.match(/<string>NSPrivacyCollectedDataType(\w+)<\/string>/)[1]),
      ["EmailAddress", "UserID", "DeviceID", "PurchaseHistory", target === "App" ? "ProductInteraction" : "OtherUserContent", "OtherUsageData", "OtherDataTypes"]);
    for (const entry of entries) {
      assert.match(entry, /<key>NSPrivacyCollectedDataTypeLinked<\/key>\s*<true\/>/);
      assert.match(entry, /<key>NSPrivacyCollectedDataTypeTracking<\/key>\s*<false\/>/);
      assert.deepEqual([...entry.matchAll(/<string>(NSPrivacyCollectedDataTypePurpose\w+)<\/string>/g)].map(m => m[1]), ["NSPrivacyCollectedDataTypePurposeAppFunctionality"]);
    }
    assert.match(manifest, /NSPrivacyAccessedAPICategoryFileTimestamp[\s\S]*?<string>C617\.1<\/string>/);
    if (target === "App") assert.match(manifest, /NSPrivacyAccessedAPICategoryUserDefaults[\s\S]*?<string>CA92\.1<\/string>/);
    else assert.doesNotMatch(manifest, /UserDefaults/);
    const build = project.split(`Build configuration list for PBXNativeTarget "${target}"`)[1];
    const phase = build.split("buildRules")[0].match(/(\w+) \/\* Resources \*\//)[1];
    const resources = project.split(phase + " /* Resources */ = {")[1].split("};")[0];
    assert.match(resources, /PrivacyInfo\.xcprivacy in Resources/);
  }
});

test("CheckThis uses extension-only APIs and hands off on user launch or return", () => {
  const project = read("ios/App/App.xcodeproj/project.pbxproj");
  const configs = project.split("isa = XCBuildConfiguration;").filter(c => c.includes("INFOPLIST_FILE = CheckThis/Info.plist;"));
  assert.equal(configs.length, 2);
  for (const config of configs) assert.match(config, /APPLICATION_EXTENSION_API_ONLY = YES;/);
  const share = read("ios/App/CheckThis/ShareViewController.swift");
  assert.doesNotMatch(share, /UIApplication|UIResponder|openApp\(|Opening KeepWise|keepwise:\/\/check/);
  // The keepwise:// scheme is registered in every build for widget taps; the wake-up route needs the checker on.
  assert.match(read("ios/App/App/Info.plist"), /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>keepwise<\/string>/);
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /switch SharedInbox\.isWakeURL\(url\) \{\s*case true where checkerLive: return \.wake\s*default: return \.ignore/);
  assert.match(read("ios/App/App/App.swift"), /bridge\.allowsWake\(url\) \{\s*bridge\.openPendingShare\(\)/);
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /func allowsWake\(_ url: URL\) -> Bool \{ KeepWiseLink\.route\(url, checkerLive: checkerLive\) == \.wake \}/);
  assert.match(share, /if saved \{[\s\S]*?Tap Done, then open KeepWise\./);
  assert.match(read("ios/App/App/App.swift"), /phase == \.active .*openPendingShare\(\)/);
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /func viewDidAppear[\s\S]*?openPendingShare\(\)/);
});

test("Android keeps sign-in cookies out of backups and doesn't ask for exact alarms", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /SCHEDULE_EXACT_ALARM" tools:node="remove"/);
  assert.doesNotMatch(manifest, /activity-alias|android\.intent\.action\.SEND/);
});

test("neither app puts shared text in the address", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift") + read("ios/App/CheckThis/SharedInbox.swift");
  const java = read("android/app/src/main/java/uk/keepwise/app/ShareLink.java") + read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  // Q02 J01-8: Android hands shared text over in memory too (share-text-handover.js), cut at 4000.
  assert.doesNotMatch(java, /#share=|encodeURIComponent/);
  assert.match(java, /static final int MAX_SHARE = 4000/);
  assert.match(java, /readAsset\("public\/share-text-handover\.js"\)/);
  // Q02 J01-8: iOS hands shared text over in memory (share-text-handover.js), capped at 4000 before it is saved.
  assert.doesNotMatch(swift, /#share=/);
  assert.match(swift, /static let maxShare = 4000/);
  assert.match(swift, /forResource: "share-text-handover", withExtension: "js", subdirectory: "public"/);
});

test("native guards allow the whole deletion journey and still block buying", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  const java = read("android/app/src/main/java/uk/keepwise/app/StoreRules.java");
  for (const native of [swift, java]) {
    const blocked = native.match(/(?:blockedPaths|BLOCKED_PATHS) = (.+)/)[1];
    assert.deepEqual(blocked.match(/"[^"]+"/g), ['"/checkout"', '"/pricing"', '"/gift"', '"/api/billing"']);
    // J01-2: deletion child routes (confirmation, cancel, done) are no longer refused natively.
    for (const path of ["/account/delete/", "/auth/delete-account/"]) assert.ok(!native.includes('"' + path + '"'), path);
    assert.match(native, /whole deletion journey stays open/);
  }
});

test("both apps block the buying paths and Stripe, and load the same guard script", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  const java = read("android/app/src/main/java/uk/keepwise/app/StoreRules.java");
  for (const path of ["/checkout", "/pricing", "/api/billing"]) {
    assert.ok(swift.includes(`"${path}"`), `iOS misses ${path}`);
    assert.ok(java.includes(`"${path}"`), `Android misses ${path}`);
  }
  for (const native of [swift, java]) assert.match(native, /stripe\.com/);
  assert.match(swift, /forResource: "store-guard"[\s\S]*injectionTime: \.atDocumentStart/);
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(main, /registerPlugin\(StoreRulesPlugin\.class\);\s*super\.onCreate/);
  assert.match(main, /addDocumentStartJavaScript/);
  assert.match(main, /public\/store-guard\.js/);
  assert.match(main, /setAllowFileAccess\(false\)/);
  assert.match(main, /catch \(SecurityException/);
  assert.match(read("android/app/src/main/AndroidManifest.xml"), /ACCESS_NETWORK_STATE/);
  assert.match(read("android/app/proguard-rules.pro"), /-keep class uk\.keepwise\.app\.\*\*/);
});

test("the guard hides buy elements and membership prices, not money in guides", () => {
  for (const sel of ["[data-kw-buy]", "[data-buy]", 'a[href^="/pricing"]', 'a[href^="/checkout"]', 'a[href*="stripe.com"]']) {
    assert.ok(guard.CSS.includes(sel), sel);
  }
  for (const price of ["£79 a year", "£9.99/mo", "£99 per year", "then £99/yr", "£9.99 a month"]) assert.match(price, guard.PRICE, price);
  assert.ok(!guard.CSS.includes("[data-buy-box]"), "the free-check button lives in the buy box: hide only the buy link");
  for (const money of ["send £200 now", "lost £1,200 to a scam", "a £5 gift card", "£79"]) assert.doesNotMatch(money, guard.PRICE, money);
});

test("Android 12+ transfer rules exclude every domain with a path", () => {
  const rules = read("android/app/src/main/res/xml/data_extraction_rules.xml");
  for (const section of ["cloud-backup", "device-transfer"]) {
    const body = rules.split(`<${section}>`)[1].split(`</${section}>`)[0];
    for (const domain of ["root", "file", "database", "sharedpref", "external"]) {
      assert.match(body, new RegExp(`<exclude domain="${domain}" path="\\." />`), `${section} ${domain}`);
    }
  }
  assert.match(read("android/app/src/main/AndroidManifest.xml"), /usesCleartextTraffic="false"/);
});

test("iOS share hand-over: capped before writing, file in Caches, out of backups, expires", () => {
  const inbox = read("ios/App/CheckThis/SharedInbox.swift");
  assert.match(inbox, /func put[\s\S]*clean\(text\)/);
  assert.match(inbox, /Library\/Caches/);
  assert.match(inbox, /isExcludedFromBackup = true/);
  assert.match(inbox, /completeFileProtection/);
  assert.doesNotMatch(inbox, /UserDefaults/);
});

test("the share extension's Info.plist names its bundle (Xcode refuses to embed it otherwise)", () => {
  const plist = read("ios/App/CheckThis/Info.plist");
  for (const key of ["CFBundleIdentifier", "CFBundleExecutable", "CFBundlePackageType", "NSExtensionPointIdentifier"]) {
    assert.match(plist, new RegExp(`<key>${key}</key>`), key);
  }
});

test("screenshot sharing: images go to the checker in memory, never in the URL", () => {
  // SEND and MIME filters are checked on the ON manifest in configure.test.mjs.
  const java = read("android/app/src/main/java/uk/keepwise/app/ShareImage.java");
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const inbox = read("ios/App/CheckThis/SharedInbox.swift");
  // Both apps run the one hand-over script, filled in with the site's origin.
  assert.match(main, /handOverTemplate = readAsset\("public\/share-handover\.js"\)/);
  assert.match(bridge, /forResource: "share-handover", withExtension: "js", subdirectory: "public"/);
  for (const native of [java, bridge]) {
    assert.match(native, /__KW_ORIGIN__|ORIGIN_PLACEHOLDER/);
    assert.match(native, /__KW_JPEG__|JPEG_PLACEHOLDER/);
  }
  assert.match(java, /MAX_SIDE = 2000/);
  assert.match(inbox, /maxSide: CGFloat = 2000/);
  // The picture is only ever handed to the checker page on our own site, and dropped after any other page load.
  // (The rules themselves are unit-tested: PendingShareTest.java and AppTests/ShareDeliveryTests.swift.)
  const pendingJava = read("android/app/src/main/java/uk/keepwise/app/PendingShare.java");
  // Opened with this share's own marker (#share-image, or #share-text for text, Q02 J01-8).
  assert.match(pendingJava, /ShareImage\.isCheckerPage\(url, site, marker\)/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/ShareImage.java"), /return isCheckerPage\(url, site, needFragment \? FRAGMENT : null\);/);
  assert.match(main, /switch \(pending\.pageFinished\(view\.getUrl\(\), getString\(R\.string\.keepwise_site\), SystemClock\.elapsedRealtime\(\)\)\) \{\s*case DELIVER: runHandOver\(view, pending\.takeDeliveredScript\(\)\)/);
  assert.match(bridge, /self\.act\(on: self\.delivery\.pageFinished\(url: webView\.url, site: site, newestRequest: ShareRequest\.current\(\)\?\.id, now: ShareClock\.now\(\)\), webView\)/);
  // Q02 J01-8: and opened with this share's own marker (#share-image or #share-text).
  // Q03: a newer request drops it quietly; any other page means the person left before it was ready (.lost).
  assert.match(bridge, /guard let owner = request, owner == newestRequest else \{ cancel\(\); return \.dropped \}\s*guard CheckerPage\.matches\(url, site: site, needFragment: true\),\s*url\.flatMap\(\{ URLComponents\(url: \$0, resolvingAgainstBaseURL: false\)\?\.percentEncodedFragment \}\) == waiting\.marker else \{\s*cancel\(\)\s*return \.lost\s*\}/);
  // iOS keeps the picture in the app until the checker says it is ready, then re-checks the request, page and
  // deadline at that moment (Astra B3): no picture ever waits inside the page.
  assert.match(bridge, /delivery\.wait\(held\.payload, expires: expires, request: held\.request\)/);
  assert.match(bridge, /self\.delivery\.tick\(pageReady: \(result as\? Bool\) == true, url: webView\.url, site: site,\s*newestRequest: ShareRequest\.current\(\)\?\.id, now: ShareClock\.now\(\)\)/);
  assert.match(bridge, /let now = ShareClock\.now\(\)\s*let deadline = ShareDelivery\.scriptDeadline\(cutoff: cutoff, now: now\)[\s\S]{0,160}guard deadline > now, let site,\s*let script = CheckerPage\.handOverScript\(jpeg, site: site, deadline: Date\(\)\.addingTimeInterval\(deadline\.timeIntervalSince\(now\)\)\)/);
  assert.match(bridge, /min\(cutoff, now\.addingTimeInterval\(0\.25\)\)/);
  // One hand-over each for a picture and for text (Q02 J01-8), both after the request check.
  // Q03 J01-7 (second reading): both run through runHandOver, which reads the script's answer.
  assert.equal((bridge.match(/evaluateJavaScript\(script/g) || []).length, 1);
  assert.equal((bridge.match(/guard let request, ShareRequest\.isCurrent\(request\) else \{ return \}\s*runHandOver\(script, request: request, webView\)/g) || []).length, 2);
  // A request marker that can't be written removes the old one, so no earlier request stays newest.
  assert.match(inbox, /\} catch \{\s*try\? FileManager\.default\.removeItem\(at: url\)\s*\}\s*\}\s*return id/);
  // An old picture is reported, never swept silently before take().
  assert.match(bridge, /let image = SharedImageInbox\.take\(\)\s*SharedImageInbox\.dropIfStale\(\)/);
  assert.equal((bridge.match(/SharedImageInbox\.dropIfStale\(\)/g) || []).length, 1);
  // A picture that misses its deadline is reported, not dropped silently.
  assert.match(main, /case FAILED: shareFailed\(\)/);
  assert.match(bridge, /case \.failed: stopPolling\(\); shareFailed\(webView\)/);
  assert.match(main, /public void onResume\(\) \{[\s\S]{0,300}shareFailed\(\)/);
  // iOS: the deadline runs from when the picture was shared, and old pictures aren't picked up at all.
  // Q02 J01-12: on the elapsed-time clock, from when the request started.
  assert.match(bridge, /ShareDelivery\.deadline\(requestStarted: now\.addingTimeInterval\(-newest\.elapsed\), now: now,/);
  // A picture: 2 minutes from the request (text: 10, Q02 J01-8).
  assert.match(bridge, /maxAge: TimeInterval = SharedImageInbox\.maxAge\) -> Date \{\s*min\(now\.addingTimeInterval\(CheckerPage\.deliveryWindow\), requestStarted\.addingTimeInterval\(maxAge\)\)/);
  assert.match(bridge, /case \.image: return SharedImageInbox\.maxAge\s*case \.text: return SharedInbox\.maxAge/);
  // iOS: every saved share carries the request that produced it, and only the newest request's share is taken or
  // delivered, including on the page-load path.
  assert.match(inbox, /try \(tag \+ jpeg\)\.write\(to: url, options: \[\.atomic, \.completeFileProtection\]\)/);
  assert.match(bridge, /guard let newest = ShareRequest\.current\(\), newest\.id == request else \{ return \}/);
  assert.match(bridge, /guard let owner = request, owner == newestRequest else \{ cancel\(\); return \.dropped \}\s*guard CheckerPage\.matches\(url, site: site, needFragment: false\) else \{ cancel\(\); return \.lost \}/);
  assert.match(bridge, /guard ShareRequest\.current\(\)\?\.id == shared\.request else \{ return \}/);
  // An unusable (too old) picture is reported, not dropped silently.
  assert.match(bridge, /case \.unusable\?:[\s\S]{0,120}loadHomeNote\(webView, "share-failed"\)/);
  // Android: the stall timer starts before the provider is asked, and the open itself can be cancelled.
  const reader = read("android/app/src/main/java/uk/keepwise/app/ShareReader.java");
  assert.match(reader, /timer\.schedule\(\(\) -> cancelInBackground\(cancel\)[\s\S]{0,120}opener\.open\(cancel\)/);
  // Cancelling a provider can block, so it never runs on the main thread or the timer.
  assert.match(main, /shareGeneration\+\+;[\s\S]{0,400}ShareReader\.cancelInBackground\(shareCancel\);/);
  assert.doesNotMatch(main, /stalled\.cancel\(\)|shareCancel\.cancel\(\)/);
  assert.match(main, /openAssetFileDescriptor\(uri, "r", signal\)/);
  // The home box doesn't cut a long paste itself (logic.js cuts it and adds &cut=1).
  assert.doesNotMatch(read("www/index.html"), /<textarea[^>]*maxlength/);
  assert.match(inbox, /static let maxAge: TimeInterval = 2 \* 60/);
  // iOS: a share request only saves its result while it is the newest request.
  // Q02 J01-9: checked and saved together under the share lock.
  assert.equal((read("ios/App/CheckThis/ShareViewController.swift").match(/guard ShareRequest\.publish\(request, \{ Shared(Image)?Inbox\.put\(/g) || []).length, 2);
  assert.match(inbox, /static func publish\(_ request: String, _ save: \(\) -> Bool\) -> Bool \{\s*ShareLock\.run \{ read\(\)\?\.id == request && save\(\) \} \?\? false/);
  // Android: a stalled provider is cut off, at most eight reads run at once, and a read still stuck after its time
  // limit is reported as failed (and its result dropped) even if the provider ignores cancellation.
  assert.match(main, /new ThreadPoolExecutor\(0, 8, /);
  assert.match(main, /shareTimer\.schedule\(\(\) -> runOnUiThread\(\(\) -> readOverdue\(generation\)\),\s*ShareImage\.READ_TIMEOUT_MS \+ 1000/);
  assert.match(main, /private void readOverdue\(int generation\) \{[\s\S]{0,250}shareGeneration\+\+;\s*showHomeNote\("share-failed"\)/);
  assert.match(reader, /cancel\.setOnCancelListener\(\(\) -> \{[\s\S]{0,120}in\.close\(\)/);
  // A waiting picture has a deadline from when it was shared, and is dropped (not delivered) once it passes,
  // including when the app comes back from the background.
  assert.match(pendingJava, /if \(now > deadline\) return Outcome\.FAILED;/);
  assert.match(main, /public void onResume\(\) \{[\s\S]{0,300}pending\.resumed\(SystemClock\.elapsedRealtime\(\)\) == PendingShare\.Outcome\.FAILED/);
  assert.match(bridge, /if now > expires \{ cancel\(\); return \.failed \}/);
  assert.match(bridge, /func openPendingShare\(\) \{[\s\S]{0,400}if delivery\.resumed\(now: ShareClock\.now\(\)\) == \.failed \{ stopPolling\(\); shareFailed\(webView\) \}/);
  // Android: user-qualified authorities refused, and our own provider refused by owner, not by name.
  assert.match(main, /ownsProvider\(stream\.getAuthority\(\)\)/);
  assert.match(main, /resolveContentProvider\(authority, 0\)[\s\S]{0,80}getPackageName\(\)\.equals\(info\.packageName\)/);
  // Android reads the picture once, capped, so what was measured is what is decoded.
  assert.match(reader, /decodeByteArray\(input, 0, input\.length, bounds\)/);
  assert.doesNotMatch(reader + main, /decodeStream\(/);
  // iOS: a new share request clears anything an earlier one left, before it can fail.
  const ext = read("ios/App/CheckThis/ShareViewController.swift");
  // Q02 J01-9: begin() does the clearing itself, under the share lock, before it records the new request.
  assert.match(ext, /private func handOver\(\) async \{[\s\S]{0,400}let request = ShareRequest\.begin\(\)/);
  assert.match(inbox, /static func begin\(\) -> String \{\s*let id = UUID\(\)\.uuidString\s*ShareLock\.run \{\s*SharedImageInbox\.discard\(\)\s*SharedInbox\.discard\(\)/);
  // iOS: the waiting picture file has file protection and is kept out of backups (checked inside SharedImageInbox).
  const imageInbox = inbox.slice(inbox.indexOf("enum SharedImageInbox"));
  assert.ok(imageInbox.length > 0 && inbox.includes("enum SharedImageInbox"));
  const put = imageInbox.slice(imageInbox.indexOf("static func put"), imageInbox.indexOf("static func take"));
  assert.match(put, /\.completeFileProtection/);
  assert.match(put, /isExcludedFromBackup = true/);
  assert.match(imageInbox, /kCGImageSourceShouldCache: false/);
  // Android reads only content:// pictures from other apps, off the main thread, turned upright.
  assert.match(main, /ShareImage\.isReadableUri\(/);
  assert.match(main, /shareRead = shareWorker\.submit\(/);
  assert.match(main, /if \(shareRead != null\) shareRead\.cancel\(true\);/);
  assert.match(reader, /TAG_ORIENTATION/);
  assert.match(read("ios/App/CheckThis/Info.plist"), /NSExtensionActivationSupportsImageWithMaxCount/);
  assert.match(read("ios/App/CheckThis/ShareViewController.swift"), /loadFileRepresentation\(forTypeIdentifier: UTType\.image\.identifier\)/);
  assert.doesNotMatch(read("ios/App/CheckThis/ShareViewController.swift"), /pngData\(\)/);
  assert.doesNotMatch(main, /share-image=|#share-image\?/);
});

test("OFF keeps the form hidden and still handles stale shares without opening a missing page", async () => {
  assert.match(read("www/site.js"), /window\.KW_CHECKER_LIVE = false;/);
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_checker_live"[^>]*>false</);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWCheckerLive<\/key>\s*<false\/>/);
  // Q02 J01-8: on Android too, a share needs the approved question as well as the checker.
  assert.match(read("android/app/src/main/java/uk/keepwise/app/MainActivity.java"), /if \(!Boolean\.parseBoolean\(getString\(R\.string\.keepwise_checker_live\)\) \|\| !ShareHold\.APPROVED\) \{\s*if \(bridge != null\) showHomeNote\("checker-soon"\);\s*return;/);
  // Q02 J01-8: a waiting share also needs the approved question before it can be shown.
  assert.equal((read("ios/App/App/KeepWiseBridge.swift").match(/guard sharesOpen else \{ loadHomeNote\(webView, "checker-soon"\); return \}/g) || []).length, 2);
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /private var sharesOpen: Bool \{ checkerLive && ShareConfirm\.approved \}/);
  assert.match(read("www/app.js"), /var checkerLive = window\.KW_CHECKER_LIVE === true;\s*if \(!checkerLive\) \{\s*document\.getElementById\("check-form"\)\.hidden = true;/);
  assert.doesNotMatch(read("www/index.html"), /checker-off-note/);
  // The keepwise:// scheme is registered (widget taps), but with the checker off its wake-up route is refused.
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /case true where checkerLive: return \.wake/);
  // The iOS share extension checks the switch before it reads or saves anything.
  assert.match(read("ios/App/CheckThis/Info.plist"), /<key>KWCheckerLive<\/key>\s*<false\/>/);
  const ext = read("ios/App/CheckThis/ShareViewController.swift");
  const gate = ext.indexOf('forInfoDictionaryKey: "KWCheckerLive"');
  assert.ok(gate > 0 && gate < ext.indexOf("await sharedImage()") && gate < ext.indexOf("await sharedText()"));
  assert.match(read("www/index.html"), /id="checker-soon-note"/);
});

test("native unit tests are wired into the projects and CI", () => {
  const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
  assert.match(pbx, /TEST_HOST = "\$\(BUILT_PRODUCTS_DIR\)\/App\.app\/\$\(BUNDLE_EXECUTABLE_FOLDER_PATH\)\/App"/);
  for (const f of ["ShareDeliveryTests.swift", "SharedInboxTests.swift"]) assert.match(pbx, new RegExp(f.replace(".", "\\.") + " in Sources"));
  assert.match(read("ios/App/App.xcodeproj/xcshareddata/xcschemes/AppTests.xcscheme"), /AppTests\.xctest/);
  assert.match(read("ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme"), /App\.app/);
  assert.match(read("android/app/build.gradle"), /testImplementation "org\.robolectric:robolectric:/);
  const ci = read("../.github/workflows/mobile.yml");
  assert.match(ci, /-scheme AppTests[\s\S]{0,400} test /);
  assert.match(ci, /testDebugUnitTest/);
});

test("iOS CI runs AppTests signed to run locally with the StoreKit testing entitlements, and fails on a skip", () => {
  const ci = read("../.github/workflows/mobile.yml");
  const step = ci.slice(ci.indexOf("- name: Native unit tests (AppTests"));
  assert.match(step, /CODE_SIGN_IDENTITY=- CODE_SIGN_ENTITLEMENTS="\$PWD\/AppTests\/StoreKitTesting\.entitlements" test/);
  assert.match(step, /-parallel-testing-enabled NO/);
  assert.match(step, /if grep -E "Test Case \.\* skipped" apptests\.log; then echo "::error::AppTests skipped a test"; exit 1; fi/);
  assert.doesNotMatch(ci.slice(ci.indexOf("\n  ios:")), /\$\{\{\s*secrets/); // No team, no certificate, no secrets.
  const entitlements = read("ios/App/AppTests/StoreKitTesting.entitlements");
  assert.match(entitlements, /<key>get-task-allow<\/key>\s*<true\/>/);
  assert.match(entitlements, /<string>group\.uk\.keepwise\.app<\/string>/);
  // Only the test run uses it: the shipped app keeps its own entitlements, with no get-task-allow.
  assert.doesNotMatch(read("ios/App/App/App.entitlements"), /get-task-allow/);
  assert.doesNotMatch(read("ios/App/App.xcodeproj/project.pbxproj"), /StoreKitTesting\.entitlements/);
});

test("Q02: hardware keyboard typing counts for the idle re-lock: own content world, trusted events only, throttled", async () => {
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(bridge, /KeyActivity\.install\(on: webView\?\.configuration\.userContentController\) \{ \[weak self\] in self\?\.rules\.touched\(\) \}/);
  assert.match(bridge, /guard message\.name == Self\.name, message\.world == Self\.world, message\.frameInfo\.isMainFrame else \{ return \}\s*onKey\(\)/);
  // The script and its handler exist only in KeyActivity's own world, never in the page's.
  assert.match(bridge, /static let world = WKContentWorld\.world\(name: "kwKeyActivity"\)/);
  assert.match(bridge, /controller\.add\(KeyActivity\(onKey: onKey\), contentWorld: world, name: name\)/);
  assert.match(bridge, /WKUserScript\(source: script, injectionTime: \.atDocumentStart, forMainFrameOnly: true, in: world\)/);
  const keyActivity = bridge.slice(bridge.indexOf("final class KeyActivity"), bridge.indexOf("/// A shared picture waiting"));
  assert.doesNotMatch(keyActivity, /controller\.add\(KeyActivity\(onKey: onKey\), name:/);
  assert.match(bridge, /override func pressesBegan\(_ presses: Set<UIPress>, with event: UIPressesEvent\) \{\s*onTouch\(\)/);
  // The injected script itself: a capturing keydown listener, once per page, at most one message every 5 seconds.
  const script = bridge.match(/static let script = """\n([\s\S]*?)\n    """/)[1];
  const { runInNewContext } = await import("node:vm");
  let listener = null;
  let capture = null;
  const posted = [];
  let now = 1_000_000;
  const context = {
    Date: { now: () => now },
    document: { addEventListener(type, fn, useCapture) { if (type === "keydown") { listener = fn; capture = useCapture; } } },
    window: { webkit: { messageHandlers: { kwKeyActivity: { postMessage: value => posted.push(value) } } } },
  };
  runInNewContext(script, context);
  runInNewContext(script, context); // A second injection adds nothing.
  assert.equal(capture, true);
  const typed = { isTrusted: true };
  for (const fake of [undefined, {}, { isTrusted: false }, { isTrusted: "true" }]) listener(fake);
  assert.equal(posted.length, 0, "events the page makes up never count");
  listener(typed); listener(typed);
  assert.equal(posted.length, 1);
  now += 4_999; listener(typed);
  assert.equal(posted.length, 1);
  now += 1; listener(typed);
  assert.equal(posted.length, 2);
  delete context.window.webkit; // No handler: never throws.
  now += 10_000;
  assert.doesNotThrow(() => listener(typed));
});

test("Android wipes every share payload from the Activity's Intent, checker on or off", () => {
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const payload = read("android/app/src/main/java/uk/keepwise/app/SharedPayload.java");
  // The first thing openShared does (cold start and onNewIntent both go through it).
  assert.match(main, /private void openShared\(Intent intent\) \{[\s\S]{0,300}SharedPayload shared = SharedPayload\.take\(intent\);\s*if \(shared == null\) return;/);
  assert.match(main, /openShared\(getIntent\(\)\)/);
  assert.match(main, /setIntent\(intent\);\s*openShared\(intent\);/);
  assert.doesNotMatch(main, /intent\.get(CharSequence|Parcelable|String)Extra|IntentCompat/);
  assert.match(payload, /intent\.replaceExtras\(new Bundle\(\)\);\s*intent\.setClipData\(null\);\s*intent\.setDataAndType\(null, null\);/);
  assert.match(read("../docs/mobile/RELEASE.md"), /HOLD iPad B3[\s\S]*HOLD Android S1[\s\S]*HOLD S5/);
});

test("the Android app explicitly targets the centrally configured SDK", () => {
  assert.match(read("android/app/build.gradle"), /defaultConfig\s*\{[^}]*\btargetSdk\s*=\s*rootProject\.ext\.targetSdkVersion\b/);
});

test("only the exact wake-up reaches the inbox, and the extension never opens the app itself (J01-13)", () => {
  const app = read("ios/App/App/App.swift");
  const inbox = read("ios/App/CheckThis/SharedInbox.swift");
  const ext = read("ios/App/CheckThis/ShareViewController.swift");
  assert.match(inbox, /static let wakeURL = URL\(string: "keepwise:\/\/check"\)!/);
  assert.match(inbox, /url\.absoluteString == wakeURL\.absoluteString/);
  assert.match(app, /SharedInbox\.isWakeURL\(url\)[\s\S]{0,140}openPendingShare/);
  assert.match(app, /url\.scheme\?\.lowercased\(\) == "keepwise"[\s\S]{0,250}return\s*\}\s*SceneDelegateProxy/);
  assert.doesNotMatch(ext, /UIApplication|UIResponder/);
  // J01-13 (N4): a Share extension may not open its app, so it never tries.
  assert.doesNotMatch(ext, /extensionContext\?\.open\(/);
  assert.doesNotMatch(ext, /Open KeepWise to continue/);
  // Q02 J01-11: Done is always showing, from the start, so the manual fallback is always there.
  assert.match(ext, /showResult\("Tap Done, then open KeepWise\."\)\s*return/);
  assert.doesNotMatch(ext, /done\.isHidden = true/);
  assert.match(ext, /done\.addTarget\(self, action: #selector\(dismissResult\), for: \.touchUpInside\)[\s\S]*@objc private func dismissResult\(\) \{\s*extensionContext\?\.completeRequest/);
});

test("A8 (J08-11): Capacitor never logs plugin calls, in any build (recovery codes and backups pass through saveFile)", () => {
  const config = JSON.parse(read("capacitor.config.json"));
  // "none" turns Capacitor's logging off in debug and release builds alike (Android Logger.shouldLog, iOS CAPLog).
  assert.equal(config.loggingBehavior, "none");
  assert.equal(config.android?.loggingBehavior, undefined, "no Android override of the logging setting");
  assert.equal(config.ios?.loggingBehavior, undefined, "no iPhone override of the logging setting");
  assert.equal(config.android?.webContentsDebuggingEnabled, false);
  // The app's own native code writes nothing to the device log either.
  const java = readdirSync(new URL("../android/app/src/main/java/uk/keepwise/app", import.meta.url));
  for (const file of java) {
    assert.doesNotMatch(read(`android/app/src/main/java/uk/keepwise/app/${file}`), /\bLog\.[vdiwe]\(|\bLogger\.|System\.out/, file);
  }
  for (const file of ["FileSave.swift", "KeepWiseBridge.swift"]) {
    assert.doesNotMatch(read(`ios/App/App/${file}`), /\bCAPLog\.|\bNSLog\(|\bprint\("/, file);
  }
});

test("A8 (J08-12): the native save and print guards stay in place", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  const ios = read("ios/App/App/FileSave.swift");
  // J08-1: never truncate an existing document; tell the provider when a write fails.
  assert.doesNotMatch(android, /open(OutputStream|FileDescriptor)\([^)]*"wt"/);
  assert.match(android, /openFileDescriptor\(target, "w"\)/);
  // J01-5: never into a document that might exist: a new one, created in the chosen folder, then opened.
  assert.match(android, /new Intent\(Intent\.ACTION_OPEN_DOCUMENT_TREE\)/);
  assert.doesNotMatch(android, /ACTION_CREATE_DOCUMENT/);
  assert.match(android, /takePersistableUriPermission\(target,/);
  assert.match(android, /if \(!StoreRules\.canCreateIn\(documentFlags\(resolver, parent\)\)\)/);
  assert.match(android, /target = DocumentsContract\.createDocument\(resolver, parent, type, name\);[\s\S]{0,500}openFileDescriptor\(target, "w"\)/);
  assert.match(android, /closeWithError\(/);
  // J08-2: only a granted content:// document from another app's provider.
  assert.match(android, /StoreRules\.isSaveTarget\(folder\.getScheme\(\), folder\.getAuthority\(\), tree, granted/);
  assert.match(android, /FLAG_GRANT_WRITE_URI_PERMISSION/);
  // J08-3: main frame only, and never while locked or covered.
  assert.match(android, /WebViewFeature\.WEB_MESSAGE_LISTENER/);
  assert.match(android, /isUsingLegacyBridge\(\)/);
  // J01-1: each file call needs its own record that it came through the main-frame listener (on the main thread),
  // from the page now open (the same interceptor as the widgets' J01-10).
  assert.match(android, /if \(Looper\.myLooper\(\) != Looper\.getMainLooper\(\) \|\| !"StoreRules"\.equals\(message\.getString\("pluginId"\)\)/);
  assert.match(android, /String id = message\.getString\("callbackId"\);\s*if \(id == null\) return;\s*received\.put\(id, pages\);\s*(\/\/[^\n]*\n\s*)*if \("fileTicket"\.equals\(message\.getString\("methodName"\)\)\) receivedIn\.put\(id, liveGeneration\);/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/MainActivity.java"),
    /bridge\.registerInterceptor\("message", message -> \{\s*(WidgetsPlugin\.received\(message\);\s*)?StoreRulesPlugin\.received\(message\);\s*calls\.intercept\(message\);/);
  for (const method of ["fileSupport", "fileTicket", "saveFile", "print"]) {
    const body = android.slice(android.indexOf(`public void ${method}(PluginCall call)`));
    assert.match(body, /^[^{]*\{\s*Integer page = takeReceived\(call\.getCallbackId\(\)\);[\s\S]{0,200}?runOnUiThread\(\(\) -> \{\s*if \(page == null \|\| page != pages\) \{ call\.reject\("unavailable"\); return; \}/, method);
  }
  assert.doesNotMatch(android, /keepwiseBridgeCheck|listenerBridgeConfirmed/);
  // J01-4: Android print is off on pages the household lock protects while the lock is on.
  assert.match(android, /private boolean printOffHere\(\) \{\s*return HouseholdLock\.requiresUnlock\(view\(\)\.getUrl\(\)\) && enabled\(\);/);
  assert.match(android, /if \(printOffHere\(\)\) \{ call\.reject\("unavailable"\); return; \}/);
  // J01-12, J01-13: one ticket per tap, used once at entry, for saveFile, savePdf and print; no wall clock anywhere.
  assert.match(android, /if \(from == null \|\| !from\.equals\(view\(\)\.getUrl\(\)\) \|\| !filesAllowed\(\)\) \{ call\.reject\("unavailable"\); return; \}\s*JSObject response = new JSObject\(\);\s*response\.put\("ticket", tickets\.issue\(\)\);/);
  assert.equal((android.match(/long operation = tickets\.use\(ticket\);/g) ?? []).length, 3);
  assert.equal((android.match(/String ticket = call\.getString\("ticket"\);/g) ?? []).length, 3);
  assert.doesNotMatch(android, /saveStillWanted|relockedAt|getLong\("since"\)|System\.currentTimeMillis/);
  // ... again before the folder picker opens (or the remembered folder is used), as iPhone does before its sheet.
  assert.match(android, /if \(!tickets\.current\(savingGeneration\)\) \{\s*saving = null;\s*call\.reject\("unavailable"\);\s*return;\s*\}\s*savingName = name;/);
  // J01-14: and right before the picker is launched.
  assert.match(android, /if \(!filesAllowed\(\) \|\| !tickets\.current\(savingGeneration\)\) \{\s*saving = null;\s*call\.reject\("unavailable"\);\s*return;\s*\}[\s\S]{0,400}pickerOpen = true;\s*savePicker\.launch\(intent\);/);
  // The generation moves on every page load, every same-document change, a re-lock, the lock screen and leaving.
  assert.match(android, /void pageStarted\(String url\) \{\s*(\/\/[^\n]*\n\s*)*if \(!StoreRules\.isSite\(url\)\) siteWait\+\+;\s*drawnDocument = null;\s*pages\+\+;\s*moved\(\);/);
  assert.match(android, /void checkHistory\(String url\) \{\s*\/\/[^\n]*\n\s*moved\(\);/);
  assert.match(android, /if \(wasUnlocked && !session\.unlocked\) moved\(\);/);
  assert.match(android, /if \(session\.unlocked\) moved\(\);/);
  assert.match(android, /away = true;\s*(\/\/[^\n]*\n\s*)+if \(!pickerOpen && printing == null\) moved\(\);/);
  assert.match(android, /awaitingLockPage = true;\s*(\/\/[^\n]*\n\s*)*coverUntilDrawn\(\);\s*moved\(\);/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/MainActivity.java"), /doUpdateVisitedHistory[\s\S]{0,200}rules\.checkHistory\(url\);/);
  // J01-13: print and PDF draw only through the adapter bound to the ticket's generation.
  const bound = read("android/app/src/main/java/uk/keepwise/app/BoundPrintAdapter.java");
  assert.match(bound, /if \(!tickets\.current\(generation\)\) \{\s*callback\.onLayoutFailed\(null\);\s*return;\s*\}\s*inner\.onLayout\(oldAttributes, newAttributes, tickets\.bind\(cancel\)/);
  assert.match(bound, /if \(!tickets\.current\(generation\)\) \{\s*callback\.onWriteFailed\(null\);\s*return;\s*\}\s*inner\.onWrite\(pages, destination, tickets\.bind\(cancel\)/);
  assert.doesNotMatch(android, /createPrintDocumentAdapter\((jobName|"KeepWise")\)(?!, tickets)[^;]*;/);
  assert.equal((android.match(/new BoundPrintAdapter\(view\(\)\.createPrintDocumentAdapter\(/g) ?? []).length, 2);
  const tickets = read("android/app/src/main/java/uk/keepwise/app/FileTickets.java");
  assert.match(tickets, /void bump\(\) \{\s*generation\+\+;\s*ticket = null;[\s\S]{0,200}signal\.cancel\(\);/);
  assert.doesNotMatch(tickets, /currentTimeMillis|elapsedRealtime|nanoTime/);
  assert.equal((android.match(/if \(!filesAllowed\(\)\) \{ call\.reject\("unavailable"\); return; \}/g) ?? []).length, 1);
  assert.match(read("ios/App/App/KeepWiseBridge.swift"), /FileCallGate\.install\(on: capacitor, site: site\)/);
  assert.match(ios, /message\.frameInfo/);
  assert.equal((ios.match(/!self\.filesBlocked/g) ?? []).length, 4);
  // J01-4: the picker's destination waits for onResume's lock check, and must still be the same page and session.
  const result = android.slice(android.indexOf("private void saveResult("), android.indexOf("private void acceptPickedSave()"));
  assert.doesNotMatch(result, /FILE_WRITER|writeNewDocument/);
  assert.match(result, /if \(!away\) acceptPickedSave\(\);/);
  assert.match(android, /showUnlessLocked\(\);\s*\/\/[^\n]*\n\s*acceptPickedSave\(\);/);
  assert.match(android, /if \(!filesAllowed\(\) \|\| !tickets\.current\(savingGeneration\)\) \{\s*saving = null;\s*call\.reject\("unavailable"\);\s*return;\s*\}\s*\/\/ A write left running/);
  // J01-6: the write grant must come with this picker result.
  assert.match(result, /int grants = Intent\.FLAG_GRANT_WRITE_URI_PERMISSION \| Intent\.FLAG_GRANT_PERSISTABLE_URI_PERMISSION;\s*if \(\(data\.getFlags\(\) & grants\) != grants\)/);
  // J01-4 (iPhone): a re-lock closes an open share sheet or print preview and a save started before it is not shown.
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(bridge, /if wasUnlocked && !session\.unlocked \{[^}]*moved\(\)\s*FileSheets\.shared\.closeForLock\?\(\)/);
  // J01-12, J01-13 (iPhone): the same tickets; the generation moves on address changes, loads, re-lock, lock screen
  // and cover, and a move closes an open print preview.
  assert.equal((ios.match(/let operation = self\.tickets\.use\(call\.getString\("ticket"\)\)/g) ?? []).length, 2);
  assert.equal((ios.match(/self\.tickets\.current\(operation\)/g) ?? []).length, 3);
  assert.match(ios, /page == webView\.url\?\.absoluteString, !self\.filesBlocked,\s*let ticket = self\.tickets\.issue\(\)/);
  assert.match(ios, /FileSheets\.shared\.closeOnMove = FileSheets\.shared\.closeForLock/);
  assert.doesNotMatch(ios + bridge, /saveStillWanted|relockedAt|getDouble\("since"\)/);
  assert.match(bridge, /func moved\(\) \{\s*tickets\.bump\(\)\s*FileSheets\.shared\.closeOnMove\?\(\)/);
  assert.match(bridge, /func cover\(\) \{\s*(\/\/[^\n]*\n\s*)*returnTurn \+= 1\s*covered = true\s*moved\(\)/);
  assert.match(bridge, /observe\(\\\.url, options: \[\.new\]\) \{ \[weak self\] view, _ in\s*self\?\.rules\.checkVisiblePage\(view\)\s*\/\/[^\n]*\n\s*self\?\.rules\.moved\(\)/);
  assert.match(bridge, /if webView\.isLoading \{ self\?\.rules\.moved\(\) \}/);
  assert.match(bridge, /awaitingLockPage = true\s*moved\(\)/);
  assert.match(bridge, /CAPPluginMethod\(name: "fileTicket"/);
  assert.equal((ios.match(/FileSheets\.shared\.closeForLock = \{|sheets\.closeForLock = \{/g) ?? []).length, 2);
  // J01-11: a sheet still being dismissed is not yet gone.
  assert.doesNotMatch(ios, /isBeingDismissed\)\)/);
  // J08-4: a print that never opens is answered at once.
  assert.match(android, /if \(job == null\) \{\s*printing = null;/);
  // J08-5: each print's adapter answers only its own call.
  assert.match(android, /new BoundPrintAdapter\(view\(\)\.createPrintDocumentAdapter\(jobName\), tickets,\s*operation, \(\) -> \{\s*Activity activity = getActivity\(\);\s*if \(activity != null\) activity\.runOnUiThread\(\(\) -> printSheetClosed\(call\)\);\s*\}\);/);
  assert.match(android, /if \(call == null \|\| printing != call\) return;/);
  // J01-10: a print job still only "created" when the sheet finishes is checked again, not called cancelled at once.
  assert.match(read("android/app/src/main/java/uk/keepwise/app/BoundPrintAdapter.java"), /inner\.onFinish\(\);\s*if \(finished != null\) finished\.run\(\);/);
  assert.match(android, /if \(!stillCreated\) printFinished\(call\);\s*else if \(!away\) checkPrintLater\(call, 1\);/);
  // J08-9: one write at a time across activity rebuilds; the worker is never shut down with the activity.
  assert.match(android, /static final AtomicBoolean WRITING/);
  assert.doesNotMatch(android, /\.shutdown\(\)/);
  // J08-10: print offered only where it works.
  assert.match(android, /response\.put\("print", canPrint\(\) && !printOffHere\(\)\)/);
  assert.match(ios, /"print": UIPrintInteractionController\.isPrintingAvailable/);
  // Only the outcomes the web helper knows (lib/files/output.ts): no other rejection words.
  for (const [name, text] of [["android", android.slice(android.indexOf("---- A8"))], ["ios", ios]]) {
    for (const [, word] of text.matchAll(/reject\("([^"]*)"\)/g)) {
      assert.ok(["busy", "failed", "unavailable"].includes(word), `${name}: ${word}`);
    }
  }
});

test("A8: Save as PDF and the folder line are registered, and stay off until Ben approves them", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  const { claims } = JSON.parse(read("../content/claims/register.json"));
  const gates = [
    ["CLM-414-001", "SAVE_AS_PDF_APPROVED", "SAVE_AS_PDF_LABEL"],
    ["CLM-414-002", "FOLDER_LINE_APPROVED", "FOLDER_LINE"],
  ];
  for (const [id, flag, text] of gates) {
    const claim = claims.find(c => c.id === id);
    assert.ok(claim, id);
    assert.ok(claim.sources.includes("mobile/android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java"), id);
    const wording = android.match(new RegExp(`static final String ${text} = "([^"]*)";`))?.[1];
    assert.equal(wording, claim.wording, `${id}: the shipped words are the registered words`);
    const approved = android.match(new RegExp(`static final boolean ${flag} = (true|false);`))?.[1];
    assert.equal(approved, String(claim.status === "approved"), `${id}: flip ${flag} only once the claim is approved`);
  }
  // Each text is used only behind its flag.
  assert.match(android, /return SAVE_AS_PDF_APPROVED && printOffHere\(\);/);
  assert.match(android, /if \(pdf\) response\.put\("pdfLabel", SAVE_AS_PDF_LABEL\);/);
  assert.match(android, /if \(page == null \|\| page != pages \|\| !pdfHere\(\)\) \{ call\.reject\("unavailable"\); return; \}/);
  assert.match(android, /if \(!FOLDER_LINE_APPROVED\) \{ openFolderPicker\(call\); return; \}\s*\/\/[^\n]*\n\s*new android\.app\.AlertDialog\.Builder\(getActivity\(\)\)\s*\.setMessage\(FOLDER_LINE\)/);
  assert.equal((android.match(/SAVE_AS_PDF_LABEL|FOLDER_LINE\b/g) ?? []).length, 4, "each text declared once and used once");
  // Save as PDF goes through the same tied-down save: a new document in the chosen folder, checked again before drawing.
  const pdf = android.slice(android.indexOf("private void savePdfInto("), android.indexOf("private void pdfDone("));
  assert.match(pdf, /openNewDocument\(context, folder, name, "application\/pdf"\)/);
  assert.match(pdf, /if \(!filesAllowed\(\) \|\| !tickets\.current\(savingGeneration\)\) \{\s*pdfDone\(activity, call, document, false, "unavailable"\);/);
  // The page is drawn through the generation-bound adapter into the writer's own copy of the descriptor; a throw
  // from the WebView answers failed; the copy is closed only in the writer's answer.
  assert.match(pdf, /page = new BoundPrintAdapter\(view\(\)\.createPrintDocumentAdapter\("KeepWise"\), tickets, savingGeneration, null\);[\s\S]{0,400}copy = document\.file\.dup\(\);\s*\} catch \(RuntimeException \| IOException e\) \{[^}]*pdfDone\(activity, call, document, false, null\);/);
  assert.match(pdf, /PdfWriter\.write\(page, attributes, copy, cancel, written -> \{\s*closeQuietly\(copy\);/);
  assert.equal((pdf.match(/closeQuietly\(copy\)/g) ?? []).length, 1);
  // A time limit cancels the drawing and answers the call once; destroying the plugin leaves the answer to the writer.
  assert.match(pdf, /view\(\)\.postDelayed\(timeLimit, PDF_TIME_LIMIT_MS\);/);
  assert.match(android, /PDF_TIME_LIMIT_MS = 60_000;/);
  assert.doesNotMatch(android.slice(android.indexOf("protected void handleOnDestroy()")), /\.run\(\)|cancel\(\)/);
  // The busy flag is always released, and a document that wasn't written is deleted.
  const done = android.slice(android.indexOf("private void pdfDone("), android.indexOf("private Uri savedFolder("));
  assert.match(done, /try \{\s*done = document != null && finishDocument\(context, document, written\);\s*\} finally \{\s*WRITING\.set\(false\);/);
  assert.match(android, /boolean done = closeDocument\(document\.file, written\);\s*if \(!written\) deleteDocument\(context\.getContentResolver\(\), document\.uri\);/);
  // The writer answers once, whatever the adapter does.
  const writer = readFileSync(new URL("../android/app/src/main/java/android/print/PdfWriter.java", import.meta.url), "utf8");
  assert.match(writer, /if \(!ended\.compareAndSet\(false, true\)\) return;/);
  assert.equal((writer.match(/catch \(RuntimeException e\)/g) ?? []).length, 3);
});

test("Q02 J01-1: an account change locks everything, natively, and an idle app re-locks", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const watch = read("android/app/src/main/java/uk/keepwise/app/SignInWatch.java");
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const lock = read("ios/App/App/HouseholdLock.swift");
  // Read natively: CookieManager on page start, page finish and return; the cookie store observer on iPhone.
  assert.match(android, /CookieManager\.getInstance\(\)\.getCookie\(getContext\(\)\.getString\(R\.string\.keepwise_site\)\)/);
  assert.match(android, /void pageStarted\(String url\) \{\s*(\/\/[^\n]*\n\s*)*if \(!StoreRules\.isSite\(url\)\) siteWait\+\+;\s*drawnDocument = null;\s*pages\+\+;\s*moved\(\);\s*checkAccount\(\);/);
  assert.match(android, /void pageLoaded\(WebView web\) \{\s*checkAccount\(\);/);
  assert.match(android, /checkAccount\(\);\s*watchIdle\(\);/);
  assert.match(bridge, /cookies\.add\(rules\)\s*rules\.readSignIn\(cookies\)/);
  assert.match(lock, /extension StoreRulesPlugin: WKHTTPCookieStoreObserver \{[\s\S]*func cookiesDidChange\(in cookieStore: WKHTTPCookieStore\) \{\s*readSignIn\(cookieStore\)/);
  // Read only: the app never sets, changes, deletes or extends a cookie (as course-resume.test.mjs checks for the bridge).
  assert.doesNotMatch(lock, /nonPersistent|expiresDate|setCookie|\.delete\(|HTTPCookie\(/);
  assert.doesNotMatch(android + watch, /setCookie|removeAllCookies|removeSessionCookies|setAcceptCookie/);
  // A SHA-256 of the account in memory. Between runs (brief D item 1) only a salted SHA-256 of its `sub` and the salt,
  // under two keys, kept out of backups; never a cookie or the account id itself.
  for (const [name, text] of [["android", watch], ["ios", lock]]) {
    assert.match(text, /SHA-?256/, name);
    assert.doesNotMatch(text, /SharedPreferences|UserDefaults|putString/, name);
  }
  assert.match(watch, /static final String MARK = "signInMark";\s*static final String SALT = "signInSalt";/);
  assert.match(lock, /static let markKey = "signInMark"\s*static let saltKey = "signInSalt"/);
  assert.deepEqual([...watch.matchAll(/memory\.put\((\w+),/g)].map(m => m[1]).sort(), ["MARK", "SALT", "SALT"]);
  assert.deepEqual([...lock.matchAll(/memory\.set\([^,]+, for: Self\.(\w+)\)/g)].map(m => m[1]).sort(), ["markKey", "saltKey", "saltKey"]);
  assert.match(watch, /return sha256\(salt \+ "\\n" \+ "account:" \+ sub\);/);
  assert.match(lock, /SHA256\.hash\(data: Data\(\(salt \+ "\\n" \+ "account:" \+ sub\)\.utf8\)\)/);
  assert.match(lock, /excluded\.isExcludedFromBackup = true/);
  assert.match(bridge, /var signIn = SignInWatch\(memory: SignInMarkFile\.standard\(\), deviceUnlocked: \{ UIApplication\.shared\.isProtectedDataAvailable \},\s*waitsForSite: true\)/);
  // Cold start (review of 1ff5cc40f): a site response marks the cookies loaded before they are read for it.
  assert.match(bridge, /self\.rules\.signIn\.siteResponded\(\)\s*self\.rules\.readSignIn\(cookies\) \{ answer\(self\.rules\.mayShow\(url\)\) \}/);
  // Android: the app's own preferences, which never go to cloud backup or a new phone.
  assert.match(android, /@Override public void put\(String key, String value\) \{ prefs\(\)\.edit\(\)\.putString\(key, value\)\.apply\(\); \}/);
  const rules = read("android/app/src/main/res/xml/data_extraction_rules.xml");
  assert.equal((rules.match(/<exclude domain="sharedpref" path="\." \/>/g) ?? []).length, 2);
  assert.match(read("android/app/src/main/AndroidManifest.xml"), /android:fullBackupContent="false"/);
  // A change is acted on before the stored mark changes.
  assert.match(android, /if \(signIn\.changed\(cookies\)\) \{\s*accountChanged\(\);\s*signIn\.commit\(\);/);
  assert.match(lock, /self\.signIn\.changed\(session: session, renew: renew\) \{\s*self\.accountChanged\(\)\s*self\.signIn\.commit\(\)/);
  // What a change does, on both platforms.
  const changed = android.slice(android.indexOf("private void accountChanged()"), android.indexOf("void touched()"));
  for (const step of [/session\.unlocked = false;/, /if \(prompt != null\) cancelPrompt\(\);/, /moved\(\);/, /activity\.dropWaitingShare\(\);/,
    /prefs\(\)\.edit\(\)\.remove\(PLAN_SAVED\)\.remove\(COURSE\)\.apply\(\);/, /remove\("lockDisabled"\)/,
    // A protected page on screen: covered, and Home opened until drawn (checked with the widgets below).
    /if \(HouseholdLock\.requiresUnlock\(web\.getUrl\(\)\)\) \{\s*freshHome = true;[\s\S]{0,300}web\.post\(this::openSafeHome\);/]) {
    assert.match(changed, step);
  }
  assert.match(android, /if \(freshHome && home\(web\.getUrl\(\)\)\) \{\s*freshHome = false;\s*web\.clearHistory\(\);/);
  assert.match(main, /void dropWaitingShare\(\) \{\s*dropHeldShare\(\);\s*pending\.cancel\(\);\s*reads\.replace\(/);
  const ios = bridge.slice(bridge.indexOf("func accountChanged()"), bridge.indexOf("func touched()"));
  for (const step of [/session\.unlocked = false/, /prompt\?\.invalidate\(\)/, /moved\(\)/, /FileSheets\.shared\.closeForLock\?\(\)/,
    /dropWaitingShare\(\)/, /removeObject\(forKey: "kw\.planSaved"\)/, /CourseResume\.save\(0\)/, /removeObject\(forKey: preference\)/,
    /if HouseholdLock\.requiresUnlock\(view\.url\) \{[\s\S]{0,80}view\.isHidden = true\s*view\.load\(URLRequest\(url: bridge\.config\.appStartServerURL\.appendingPathComponent\("index\.html"\)\)\)/]) {
    assert.match(ios, step);
  }
  // Five minutes in front with no touch, while unlocked.
  assert.match(main, /public boolean dispatchTouchEvent\(android\.view\.MotionEvent event\) \{\s*if \(rules != null\) rules\.touched\(\);/);
  assert.match(android, /if \(!session\.unlocked \|\| away\) return;\s*if \(session\.idle\(SystemClock\.elapsedRealtime\(\)\)\) \{\s*moved\(\);/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/HouseholdLock.java"), /if \(now - lastTouch < 300_000\) return false;\s*unlocked = false;/);
  assert.match(lock, /guard lastTouch\.duration\(to: now\) >= \.seconds\(300\) else \{ return false \}\s*unlocked = false/);
  assert.match(bridge, /guard !covered, session\.idle\(\.now\) else \{ return \}/);
  assert.match(bridge, /window\.addGestureRecognizer\(watcher\)/);
});


test("PR 414 review: a late render fails, old-account pages stay unreachable, cookies are read before a site page shows", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  const adapter = read("android/app/src/main/java/uk/keepwise/app/BoundPrintAdapter.java");
  const callbacks = read("android/app/src/main/java/android/print/BoundCallbacks.java");
  const activity = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const lock = read("ios/App/App/HouseholdLock.swift");
  // BLOCKER 1: a layout or write finishing after the page moved on is a failure; a late PDF is not kept.
  assert.match(adapter, /BoundCallbacks\.layout\(callback, \(\) -> tickets\.current\(generation\)\)/);
  assert.match(adapter, /BoundCallbacks\.write\(callback, \(\) -> tickets\.current\(generation\)\)/);
  assert.match(callbacks, /if \(current\.still\(\)\) inner\.onLayoutFinished\(info, changed\);\s*else inner\.onLayoutFailed\(null\);/);
  assert.match(callbacks, /if \(current\.still\(\)\) inner\.onWriteFinished\(pages\);\s*else inner\.onWriteFailed\(null\);/);
  assert.match(android, /boolean kept = written && tickets\.current\(generation\);\s*if \(answered\.compareAndSet\(false, true\)\) pdfDone\(activity, call, document, kept, null\);/);
  // BLOCKER 2: every Back and Forward page is recorded at the change, swiping goes off, and none is shown again.
  const changed = bridge.slice(bridge.indexOf("func accountChanged()"), bridge.indexOf("func mayShow("));
  // The page on screen is recorded too (the sign-out from /account leaves it in Back).
  assert.match(changed, /lastAccountPages\.record\(\(history\.backList \+ \[history\.currentItem\]\.compactMap \{ \$0 \} \+ history\.forwardList\)\s*\.filter \{ !bundled\(\$0\.url, "emergency\.html"\) && !bundled\(\$0\.initialURL, "emergency\.html"\) \}\)\s*view\.allowsBackForwardNavigationGestures = false/);
  assert.match(bridge, /navigationAction\.navigationType == \.backForward[\s\S]{0,120}lastAccountPages\.holds\(url: url\)[\s\S]{0,140}leaveLastAccountPage\(view\)[\s\S]{0,20}return true/);
  assert.match(bridge, /if lastAccountPages\.holds\(view\.backForwardList\.currentItem\) \{ return leaveLastAccountPage\(view\) \}/);
  assert.match(bridge, /allowsBackForwardNavigationGestures = (!onFreshHome && )?!lastAccountPages\.anyIn\(around\) &&/);
  // SHOULD-FIX 3: a site response waits for the cookie read; resume reads them too.
  assert.match(lock, /decidePolicyFor navigationResponse: WKNavigationResponse[\s\S]{0,1400}check\(webView, url\) \{ allowed in\s*if allowed \{ pass\(\) \} else \{ decisionHandler\(\.cancel\) \}/);
  assert.match(bridge, /self\.rules\.readSignIn\(cookies\) \{ answer\(self\.rules\.mayShow\(url\)\) \}/);
  assert.match(bridge, /func resume\(\) \{[\s\S]{0,900}readSignIn\(store\) \{ \[weak self\] in\s*(\/\/[^\n]*\n\s*)*guard let self, turn == self\.returnTurn, self\.covered else \{ return \}\s*self\.uncover\(\)/);
  // A cookie store that never answers can't leave the app blank: three seconds, then re-locked and uncovered.
  assert.match(bridge, /asyncAfter\(deadline: \.now\(\) \+ 3\) \{ \[weak self\] in\s*guard let self, turn == self\.returnTurn, self\.covered else \{ return \}\s*self\.session\.unlocked = false[\s\S]{0,500}self\.uncover\(\)/);
  // Minor: only HttpOnly, path "/" cookies on the configured site host.
  assert.match(lock, /cookie\.isHTTPOnly && cookie\.path == "\/" && domain == host/);
  // SHOULD-FIX 4: same-document moves and navigation decisions check the account first (Android).
  assert.match(android, /void checkHistory\(String url\) \{\s*(\/\/[^\n]*\n\s*)*moved\(\);\s*checkAccount\(\);/);
  assert.match(android, /public Boolean shouldOverrideLoad\(Uri url\) \{\s*(\/\/[^\n]*\n\s*)*checkAccount\(\);/);
  // SHOULD-FIX 5: the save folder goes with the account (Android).
  const away = android.slice(android.indexOf("private void accountChanged()"), android.indexOf("void touched()"));
  assert.match(away, /String folder = rememberedFolder\(prefs\(\)\);\s*if \(folder != null\) forgetFolder\(getContext\(\), Uri\.parse\(folder\)\);/);
  assert.match(android, /private Uri savedFolder\(\) \{\s*String saved = rememberedFolder\(prefs\(\)\);\s*if \(saved == null\) return null;\s*Uri folder = Uri\.parse\(saved\);/);
  assert.match(android, /static String rememberedFolder\(SharedPreferences state\) \{\s*try \{\s*return state\.getString\(SAVE_FOLDER, null\);\s*\} catch \(ClassCastException wrongType\) \{\s*state\.edit\(\)\.remove\(SAVE_FOLDER\)\.apply\(\);\s*return null;\s*\}\s*\}/);
  assert.equal(android.match(/\bgetString\s*\(\s*SAVE_FOLDER\s*,/g)?.length, 1);
  // Minor: keys count for the idle re-lock; the idle check stops while away; onFinish survives a destroyed activity.
  assert.match(activity, /public boolean dispatchKeyEvent\(android\.view\.KeyEvent event\) \{\s*if \(rules != null\) rules\.touched\(\);/);
  assert.match(android, /private void checkIdle\(\) \{\s*(\/\/[^\n]*\n\s*)*if \(!session\.unlocked \|\| away\) return;/);
  assert.match(android, /Activity activity = getActivity\(\);\s*if \(activity != null\) activity\.runOnUiThread\(\(\) -> printSheetClosed\(call\)\);/);
});

test("Q02 J01-1 with the widgets: an account change drops a widget tap and its cover; a widget tap moves the file generation; the widget cover blocks files", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const changed = android.slice(android.indexOf("private void accountChanged()"), android.indexOf("void touched()"));
  assert.match(changed, /boolean hadWidget = widgetPage != null && !WidgetData\.keptOnAccountChange\(getBridge\(\)\.getLocalUrl\(\), widgetPage\);\s*if \(hadWidget\) \{\s*widgetTap\+\+;\s*widgetPage = null;\s*widgetFrom = null;\s*\}/);
  // Only the widget's own cover is lifted, never while leaving a buying page, and no other cover is touched.
  assert.match(changed, /\} else \{\s*web\.post\(web::clearHistory\);\s*(\/\/[^\n]*\n\s*)*if \(hadWidget && !leavingBlocked && !StoreRules\.isBlocked\(web\.getUrl\(\)\) && !away\) showUnlessLocked\(\);\s*\}/);
  assert.doesNotMatch(changed, /coveredUntilDrawn = false|safeScreen = null/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/WidgetData.java"), /static boolean keptOnAccountChange\(String local, String target\) \{\s*return local != null && target != null && target\.equals\(local \+ "\/" \+ CONTACT_PAGE\);/);
  // The emergency screen itself is untouched by the account change.
  assert.doesNotMatch(changed, /EmergencyActivity\.\w+\(|EmergencyCalls/);
  // Emergency help still on its way is left to replace the page (openSafeHome would drop it).
  assert.match(changed, /if \(widgetPage != null\) \{\s*(\/\/[^\n]*\n\s*)*supersedeQueuedLock\(\);\s*\} else if \(HouseholdLock\.requiresUnlock\(web\.getUrl\(\)\)\) \{\s*freshHome = true;\s*web\.setVisibility\(View\.INVISIBLE\);\s*supersedeQueuedLock\(\);\s*(\/\/[^\n]*\n\s*)*web\.post\(this::openSafeHome\);\s*\} else \{/);
  assert.match(android, /void openFromWidget\(String page\) \{\s*(\/\/[^\n]*\n\s*)*moved\(\);/);
  // Every file check goes through filesAllowed() -> filesBlocked(), which counts each cover as covered.
  assert.match(android, /private boolean filesBlocked\(\) \{\s*return away \|\| awaitingLockPage \|\| prompt != null \|\| view\(\)\.getVisibility\(\) != View\.VISIBLE \|\| lockedHere\(\) \|\|\s*(\/\/[^\n]*\n\s*)*widgetPage != null \|\| coveredUntilDrawn \|\| safeScreen != null;/);
  const files = android.slice(android.indexOf("---- A8"));
  for (const method of ["fileTicket", "saveFile", "savePdf", "print"]) {
    const body = files.slice(files.indexOf(`public void ${method}(PluginCall call)`));
    assert.match(body.slice(0, 1200), /filesAllowed\(\)/, method);
  }
  for (const check of ["private void openFolderPicker(", "private void acceptPickedSave()", "private void savePdfInto("]) {
    const body = files.slice(files.indexOf(check));
    assert.match(body.slice(0, 1500), /!filesAllowed\(\) \|\| !tickets\.current\(savingGeneration\)/, check);
  }
  // iPhone: the widget route moves the generation, and an account change drops a widget tap still waiting.
  assert.match(bridge, /guard let url = target\?\.url else \{ return \}\s*(\/\/[^\n]*\n\s*)*moved\(\)\s*supersedeQueuedLock\(\)/);
  assert.match(bridge, /static func dropWaitingWidget\(\) \{\s*pendingWidgetPage = WidgetData\.keptOnAccountChange\(pendingWidgetPage\)/);
  assert.match(read("ios/App/Widgets/WidgetData.swift"), /static func keptOnAccountChange\(_ page: String\?\) -> String\? \{\s*page == Self\.page\(contact\) \? page : nil/);
  // A widget tap reaches the drop and the generation move through KeepWiseLink.
  assert.match(bridge, /guard case \.widget\(let widget\)\? = KeepWiseLink\.route\(url, checkerLive: false\), let page = WidgetData\.page\(widget\)[\s\S]{0,80}pendingWidgetPage = page/);
  assert.match(bridge, /Self\.pendingWidgetPage = nil\s*rules\.openBundledPage\(page\)/);
  const ios = bridge.slice(bridge.indexOf("func accountChanged()"), bridge.indexOf("func touched()"));
  assert.match(ios, /KeepWiseBridgeViewController\.dropWaitingWidget\(\)/);
});

test("Robolectric bridge tests stand in for the WebView provider Robolectric lacks (service worker controller, WebView version)", () => {
  const t = read("android/app/src/test/java/uk/keepwise/app/BridgeFileCallsTest.java");
  assert.match(t, /shadows = \{[^}]*BridgeFileCallsTest\.NoServiceWorkers\.class \}/);
  assert.match(t, /@Implements\(ServiceWorkerController\.class\)\s*public static class NoServiceWorkers \{\s*@Implementation\s*public static ServiceWorkerController getInstance\(\)/);
  assert.match(t, /@Before\s*public void installWebView\(\) \{[\s\S]{0,300}ShadowWebView\.setCurrentWebViewPackage\(webView\);/);
});

// Release check 6e610161e: share deadlines (ShareClock, compiled into App and CheckThis) and the household lock
// (ContinuousClock, App) measure time since boot. Declared as SystemBootTime, reason 35F9.1. Widgets uses neither.
test("App and CheckThis declare the time since boot (35F9.1); Widgets has no reason to", () => {
  for (const target of ["App", "CheckThis"]) {
    assert.match(read(`ios/App/${target}/PrivacyInfo.xcprivacy`), /<string>NSPrivacyAccessedAPICategorySystemBootTime<\/string>\s*<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>\s*<string>35F9\.1<\/string>\s*<\/array>/, target);
  }
  for (const file of ["KeepWiseWidgets.swift", "WidgetData.swift"]) {
    assert.doesNotMatch(read(`ios/App/Widgets/${file}`), /ShareClock|ContinuousClock|clock_gettime|systemUptime|mach_absolute_time/);
  }
  assert.doesNotMatch(read("ios/App/Widgets/PrivacyInfo.xcprivacy"), /SystemBootTime/);
});

// Release check 6e610161e: the app (and its test host) needs iOS 17 or later, as the widgets already did. Every build
// configuration of those targets says so, and the store pack says it.
test("the app, its widgets and its tests need iOS 17 or later in every configuration", () => {
  const project = read("ios/App/App.xcodeproj/project.pbxproj");
  const configs = [...project.matchAll(/isa = XCBuildConfiguration;([\s\S]*?)name = (\w+);/g)];
  for (const id of ["uk.keepwise.app", "uk.keepwise.app.Widgets", "uk.keepwise.app.AppTests"]) {
    const mine = configs.filter(([, body]) => body.includes(`PRODUCT_BUNDLE_IDENTIFIER = ${id};`));
    assert.deepEqual(mine.map(([, , name]) => name).sort(), ["Debug", "Release"], id);
    for (const [, body, name] of mine) assert.match(body, /IPHONEOS_DEPLOYMENT_TARGET = 17\.0;/, `${id} ${name}`);
  }
  assert.match(read("../docs/mobile/STORE-PACK-V1.md"), /Requires iOS 17 or later/);
});

// Release check 6e610161e: the signed archive is checked for debug entitlements, and every upload gets a new build number.
test("the signed archive check and the build-number rule are written down", () => {
  const submission = read("../docs/mobile/SUBMISSION.md");
  assert.match(submission, /Signed archive check[\s\S]{0,200}codesign -d --entitlements -[\s\S]{0,300}get-task-allow[\s\S]{0,300}aps-environment/);
  const release = read("../docs/mobile/RELEASE.md");
  assert.match(release, /Build number rule[\s\S]{0,400}CURRENT_PROJECT_VERSION=<run number>/);
  assert.match(read("../.github/workflows/mobile-release.yml"), /CURRENT_PROJECT_VERSION="\$BUILD_NUMBER"/);
  assert.match(release, /system boot time 35F9\.1/);
});

test("roll-86 Q03 J01-1, J01-17: no WebView or a dead renderer opens emergency help; a site that is down shows Home's note", () => {
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(main, /super\.onCreate\(savedInstanceState\);\s*(\/\/[^\n]*\n\s*)*if \(bridge == null \|\| bridge\.getWebView\(\) == null\) \{\s*startActivity\(EmergencyActivity\.intent\(this\)\);\s*finish\(\);\s*return;/);
  assert.match(main, /public boolean onRenderProcessGone\(WebView view, android\.webkit\.RenderProcessGoneDetail detail\) \{[\s\S]{0,900}if \(!detail\.didCrash\(\) && now - lastRendererRestart > 30_000\) \{ lastRendererRestart = now; recreate\(\); return true; \}\s*startActivity\(EmergencyActivity\.intent\(MainActivity\.this\)\);\s*finish\(\);\s*return true;/);
  // Roll-106 Q08 J01-3: Capacitor destroys the view once when the activity goes; the handler only takes it off the screen.
  assert.doesNotMatch(main.slice(main.indexOf("onRenderProcessGone"), main.indexOf("onReceivedHttpError")), /view\.destroy\(\)/);
  assert.match(main, /onReceivedHttpError[\s\S]{0,500}request\.isForMainFrame\(\) && "GET"\.equalsIgnoreCase\(request\.getMethod\(\)\) && StoreRules\.isPagePath\(request\.getUrl\(\)\.getPath\(\)\)\s*&& rules != null && StoreRules\.isUnavailableStatus\(response\.getStatusCode\(\)\)[\s\S]{0,80}rules\.siteFailed/);
});

test("roll-106 Q08 J01-2: after a cookie timeout no protected page shows until a read of this return answers, lock on or off", () => {
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const lock = read("ios/App/App/HouseholdLock.swift");
  assert.match(lock, /let started = returnTurn[\s\S]{0,600}if let self, started == self\.returnTurn \{ self\.accountUnchecked = false; self\.accountKnownTurn = started \}\s*then\?\(\)/);
  assert.match(bridge, /if self\.accountKnownTurn != turn \{ self\.accountUnchecked = true \}\s*self\.uncover\(\)/);
  assert.match(bridge, /if accountUnchecked, HouseholdLock\.requiresUnlock\(view\.url\) \{ return leaveLastAccountPage\(view\) \}/);
});

test("roll-106 Q08 J01-1: a backup cancelled while its bytes go out isn't kept", () => {
  const plugin = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  assert.match(plugin, /out\.flush\(\);\s*(\/\/[^\n]*\n\s*)*written = stillWanted\.getAsBoolean\(\);/);
});
