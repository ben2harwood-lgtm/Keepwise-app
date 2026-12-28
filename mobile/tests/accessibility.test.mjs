import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const css = read("www/app.css");
const help = read("www/emergency.html");

test("pressed urgent button keeps at least 4.5:1 against white even in dark mode", () => {
  assert.match(css, /\.button--urgent:active\s*\{\s*background: var\(--urgent-pressed\); color: var\(--white\);/);
  assert.match(css, /\.band a::before\s*\{[^}]*background: var\(--urgent-pressed\);/);
  assert.match(css, /\.band\s*\{[^}]*color: var\(--white\); background: var\(--urgent\);/);
  assert.match(css, /--white: #fff;/);
  const [, hex] = css.match(/--urgent-pressed: #([a-f0-9]{6});/) || [];
  assert.ok(hex);
  const [r,g,b] = hex.match(/../g).map(pair => parseInt(pair,16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  assert.ok(1.05 / (0.2126*r + 0.7152*g + 0.0722*b + 0.05) >= 4.5);
});

test("sage mist is the default and only dark mode switches to Night Forest", () => {
  const defaults = css.match(/:root\s*\{([^}]+)\}/)[1];
  assert.match(defaults, /--canvas: #edf2ec;/);
  assert.match(defaults, /--glass: rgba\(255,255,255,\.72\);/);
  assert.match(css, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{[^}]*--canvas: var\(--forest\);/);
  const components = css.split("* { box-sizing:")[1];
  assert.doesNotMatch(components, /#[a-f\d]{3,8}\b|rgba?\(|:\s*white\b/i);
});

test("bundled text scales and reflows, with roomy footer and emergency targets", () => {
  assert.doesNotMatch(css, /(?:font(?:-size)?|line-height): [\d.]+px/);
  assert.match(css, /font: -apple-system-body/);
  // Android: no -apple-system-body, and the WebView's own text zoom is off; the phone's font scale comes in as
  // --kw-type-scale (android TextSize.java) and the root grows by it.
  assert.match(css, /@supports not \(font: -apple-system-body\) \{\s*html \{ font-size: calc\(100% \* var\(--kw-type-scale, 1\)\); \}/);
  assert.match(css, /font: [\d.]+rem\//);
  // Words break only when one can't fit a line by itself (never "KeepWis/e" at the largest sizes; device test 11b).
  assert.match(css, /overflow-wrap: break-word/);
  assert.doesNotMatch(css, /overflow-wrap: anywhere|word-break: break-all/);
  // At the largest sizes the tab bar stops floating over the page, and the 999 badge never stacks.
  assert.match(css, /container-type: inline-size/);
  assert.match(css, /@container \(max-width: [\d.]+em\)\s*\{[^}]*\.tabs \{ position: static;/);
  assert.match(css, /content: "999";[^}]*white-space: nowrap/);
  // The emergency routes' titles shrink only when the window is too narrow for their longest word (320 points at
  // the largest sizes), inside the largest-sizes rule, never below what fits.
  assert.match(css, /@container \(max-width: 14em\) \{[\s\S]*summary \{ font-size: min\(1em, calc\(\(100cqi - 77px\) \/ 5\)\); \}\s*\}/);
  assert.match(css, /grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, [\d.]+rem\)/);
  assert.match(css, /\.foot a, \.card p a, \.band a\s*\{[^}]*min-height: 48px;[^}]*min-width: 48px/);
});

// The held page has every held card and correction on: lib/safety/picture-help.ts, missing-child-help.ts and
// help-page-lines.ts, and the warning in watched-device.ts. It isn't in the apps yet, and the four go on together, so
// this page can't ship while any of them is still held.
/** Read as text, because these tests run without a build step. */
const held = /pictureHelpHeld = \(\): boolean => true;/.test(read("../lib/safety/picture-help.ts"));
const missingHeld = /missingChildHelpHeld = \(\): boolean => true;/.test(read("../lib/safety/missing-child-help.ts"));
const linesHeld = /helpPageLinesHeld = \(\): boolean => true;/.test(read("../lib/safety/help-page-lines.ts"));
const warningHeld = /watchedDeviceHeld = \(\): boolean => true;/.test(read("../lib/safety/watched-device.ts"));
test("the held cards, corrections and warning go on together", () => assert.ok([missingHeld, linesHeld, warningHeld].every((one) => one === held)));
/** The rebuilt page is made by scripts/build-offline-emergency.mjs, from the website's words. */
const isRebuilt = (help) => help.includes("scripts/build-offline-emergency.mjs");
test("the page in the apps has the warning only once it is off hold", () => {
  const help = read("www/emergency.html");
  // The rebuilt page has its own warning in this one's place, and never both.
  assert.equal(help.includes("Someone who checks this device"), !warningHeld && !isRebuilt(help));
  assert.equal(help.includes("Someone checking this device or account may see visits and calls."), isRebuilt(help));
});
test("the rebuilt page is in the apps only once it is off hold", () =>
  assert.equal(isRebuilt(read("www/emergency.html")), !/helpPagesHeld = \(\): boolean => true;/.test(read("../lib/safety/help-pages-held.ts"))));
for (const [name, help] of [["in the apps", read("www/emergency.html")], ["held", read("held/emergency.html")]])
test(`the whole top instruction calls 999 and every number has a service name (${name})`, () => {
  const rebuilt = isRebuilt(help);
  assert.match(help, rebuilt ? /class="band"><a href="tel:999"[^>]*>Call 999 now if anyone is in immediate danger, [^<]+ or has just happened\.<\/a>/
    : /class="band"><a href="tel:999"[^>]*>If a child is in immediate danger, call 999 now\.<\/a>/);
  const names = { 999: "emergency services", 101: "police", "03001232040": "Report Fraud", "03004260101": "Police Scotland",
    "02890650222": "police in Northern Ireland", "08001979995": "Regional Emergency Social Work Service", "08001111": "Childline", 85258: "Shout", 116123: "Samaritans", "08088005000": "NSPCC", 111: "NHS", "08088088000": "Lifeline",
    "08082000247": "National Domestic Abuse", "08081689111": "Victim Support", "08000271234": "Scottish domestic abuse", "08088010800": "Welsh domestic abuse", "08088021414": "Northern Ireland domestic abuse", "03456000459": "Revenge Porn Helpline", "02070080151": "Forced Marriage Unit", "02070085000": "Forced Marriage Unit" };
  const contact = /<a href="(?:tel|sms):(\d+)[^"]*"([^>]*)>([^<]+)<\/a>/g;
  // Count each service once per incident, then check every action including both renewed calls.
  const links = help.split(/<section class="card"[^>]*>/).flatMap(section =>
    [...new Set([...section.matchAll(contact)].map(match => match[1]))]);
  const actions = [...help.matchAll(contact)];
  // The rebuilt page is compared with the website word for word in tests/safety/help-pages.test.tsx.
  if (!rebuilt) {
    assert.equal(links.length, 19);
    assert.deepEqual(actions.map(match => match[1]), [
      "999", "999", "999", "999", "116123", "101", "08001111", "03456000459",
      "999", "101", "03001232040", "101",
      "999", "999", "111", "08088088000", "08001111", "85258", "116123", "999", "101", "08088005000",
    ]);
  }
  for (const [,number,attrs,visible] of actions) {
    const label = attrs.match(/aria-label="([^"]+)"/)?.[1] || "";
    assert.equal(visible.replace(/\D/g, ""), number);
    assert.ok(label.includes(visible));
    assert.match(label, new RegExp(names[number], "i"));
  }
});

test("extension results remain readable at large sizes until Done", () => {
  const ext = read("ios/App/CheckThis/ShareViewController.swift");
  assert.doesNotMatch(ext, /Task\.sleep|asyncAfter/);
  assert.match(ext, /UIScrollView\(/);
  assert.match(ext, /setTitle\("Done"/);
  assert.match(ext, /heightAnchor.constraint\(greaterThanOrEqualToConstant: 48\)/);
  assert.match(ext, /#selector\(dismissResult\)/);
  assert.match(ext, /func dismissResult\(\)[^{]*\{\s*extensionContext\?\.completeRequest/);
  assert.match(ext, /UIAccessibility.post\(notification: \.layoutChanged, argument: label\)/);
});

test("all four pages allow only local fonts and support solid glass fallbacks", () => {
  for (const page of ["index", "emergency", "check-in", "account-deletion"]) {
    const html = read("www/" + page + ".html");
    assert.match(html, /Content-Security-Policy" content="[^"]*font-src 'self';/);
    assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|style=|@import/i);
  }
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.match(css, /prefers-color-scheme: light/);
  assert.match(css, /Newsreader, Georgia, serif/);
  assert.match(css, /Manrope, system-ui, sans-serif/);
});

test("11b round 2: largest sizes keep cards, header and 999 band inside the screen; hyphenated words stay whole", () => {
  const css = readFileSync(new URL("../www/app.css", import.meta.url), "utf8");
  const app = readFileSync(new URL("../www/app.js", import.meta.url), "utf8");
  const large = css.split("@container (max-width: 14em)")[1];
  // The header's lock button wraps under the name instead of leaving the screen.
  assert.match(large, /\.brand \{ flex-wrap: wrap;/);
  // Both home cards stack and wrap inside the card.
  assert.match(large, /\.next, \.urgent \{ flex-direction: column;/);
  assert.match(large, /#family-card:not\(\[hidden\]\) \{ flex-wrap: wrap; \}/);
  assert.match(css, /\.next > div, #family-card > span, \.urgent > div \{ min-width: 0; \}/);
  // 999 on its own line above the band's words; the badge never splits.
  assert.match(large, /\.band a \{ display: flex; flex-direction: column;/);
  assert.match(css, /content: "999";[^}]*white-space: nowrap/);
  // A solid strip behind the status bar.
  assert.match(css, /body::after \{[^}]*position: fixed; top: 0;[^}]*height: env\(safe-area-inset-top\); background: var\(--solid\);/);
  // "check-in" never breaks at its hyphen; the words are unchanged.
  assert.match(css, /\.nowrap \{ white-space: nowrap; \}/);
  assert.match(app, /keepHyphenatedWhole\(document\.body\);/);
  assert.match(app, /span\.className = "nowrap";\s*span\.textContent = part;/);
  // VoiceOver reads the wrapped text as one piece, not "check-in" and its full stop as stops of their own.
  assert.match(app, /var wrapper = document\.createElement\("span"\);\s*wrapper\.setAttribute\("role", "text"\);/);
});

test("Android hands the phone's font scale to the site and the bundled pages, with its own text zoom off", () => {
  const textSize = read("android/app/src/main/java/uk/keepwise/app/TextSize.java");
  const main = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(textSize, /static final int TEXT_ZOOM = 100;/);
  assert.match(textSize, /setTextZoom\(TEXT_ZOOM\)/);
  assert.match(textSize, /--kw-type-scale/);
  assert.match(textSize, /addDocumentStartJavaScript/);
  // The site and the bundled pages' own origin; refreshed when the app comes back or the configuration changes.
  assert.match(main, /textSizeOrigins\.add\("https:\/\/" \+ host\)/);
  assert.match(main, /bridge\.getLocalUrl\(\)[\s\S]*textSizeOrigins\.add\(local/);
  assert.match(main, /textSize\.apply\(webView, textSizeOrigins\)/);
  assert.equal((main.match(/textSize\.refresh\(/g) || []).length, 2);
  // A font size change recreates the activity (fontScale is not handled in configChanges), so onCreate runs again.
  assert.doesNotMatch(read("android/app/src/main/AndroidManifest.xml"), /configChanges="[^"]*fontScale/);
});

test("the accessibility audit (AppUITests) has its own scheme, and its offline switch exists only in Debug builds", () => {
  const project = read("ios/App/App.xcodeproj/project.pbxproj");
  assert.match(project, /productType = "com\.apple\.product-type\.bundle\.ui-testing";/);
  assert.match(project, /TEST_TARGET_NAME = App;/);
  const uiScheme = read("ios/App/App.xcodeproj/xcshareddata/xcschemes/AppUITests.xcscheme");
  assert.match(uiScheme, /BuildableName = "AppUITests\.xctest"/);
  // CI's AppTests scheme is unchanged: it runs only the unit tests.
  const unitScheme = read("ios/App/App.xcodeproj/xcshareddata/xcschemes/AppTests.xcscheme");
  assert.doesNotMatch(unitScheme, /AppUITests/);
  const bridge = read("ios/App/App/KeepWiseBridge.swift");
  const uses = bridge.split("-KWUITestOffline").length - 1;
  assert.equal(uses, 1);
  assert.match(bridge, /#if DEBUG\n[^#]*-KWUITestOffline[^#]*#endif/);
  const audit = read("ios/App/AppUITests/AccessibilityAuditTests.swift");
  assert.match(audit, /performAccessibilityAudit/);
  for (const screen of ["home", "emergency", "offline", "lock"]) assert.match(audit, new RegExp(`"${screen}"`));
});

test("Android has the same audit, ready for an emulator, and CI compiles it", () => {
  const audit = read("android/app/src/androidTest/java/uk/keepwise/app/AccessibilityAuditTest.java");
  assert.match(audit, /AccessibilityCheckPreset\.getAccessibilityHierarchyChecksForPreset\(AccessibilityCheckPreset\.LATEST\)/);
  for (const screen of ["home", "emergency", "offline", "lock"]) assert.match(audit, new RegExp(`audit\\("${screen}"`));
  assert.match(audit, /auditEveryScreen\("1\.0"\)/);
  assert.match(audit, /auditEveryScreen\("2\.0"\)/);
  assert.match(audit, /cmd uimode night /);
  const gradle = read("android/app/build.gradle");
  assert.match(gradle, /androidTestImplementation "com\.google\.android\.apps\.common\.testing\.accessibility\.framework:accessibility-test-framework:4\.1\.1"/);
  const ci = readFileSync(new URL("../../.github/workflows/mobile.yml", import.meta.url), "utf8");
  assert.match(ci, /\.\/gradlew --no-daemon testDebugUnitTest assembleDebug assembleRelease assembleDebugAndroidTest/);
});

test("Home's code word dots and calendar mark are drawn with CSS, hidden from VoiceOver, with no text", () => {
  const home = read("www/index.html");
  assert.match(home, /<span class="dots" aria-hidden="true"><\/span>/);
  assert.match(home, /<i class="calendar" aria-hidden="true"><\/i>/);
  assert.doesNotMatch(home, /•/);
  assert.doesNotMatch(home, /M22 24h22v20H22z/);
  assert.match(css, /#family-card \.dots \{[^}]*radial-gradient\(circle, currentColor/);
  assert.match(css, /\.calendar \{[^}]*border: var\(--b\) solid currentColor;/);
  assert.match(css, /\.ring:has\(strong:not\(:empty\)\) \.calendar \{ display: none; \}/);
});
