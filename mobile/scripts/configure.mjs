#!/usr/bin/env node
// Points the app at one KeepWise site before `cap sync`.
// Usage: node scripts/configure.mjs [https://keepwise.uk] [--checker-live]
// Writes www/site.js (read by the home screen) and the allowed hosts in capacitor.config.json.
// Store builds always use https://keepwise.uk. Test builds may use the preview site.
// --checker-live: shared messages and screenshots open the scam checker (/library/check). Only pass it once that page
// is live on the site the build points at. OFF omits both share entries and the iOS wake-up scheme.
// --plan-offline: the home's Plan tab stays a link with no connection, so the household plan the site keeps for
// offline use can open (A4). Only pass it once the site the build points at has KEEPWISE_APP_OFFLINE=1.
import { accountPathAllowed } from "../../lib/account-release.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCTION = "https://keepwise.uk";
const ALLOWED = new Set([PRODUCTION, "https://keepwise-preview.ben2harwood.workers.dev"]);

function shareEntry(xml, name, enabled) {
  const start = "<!-- " + name + " -->\n";
  const end = "<!-- /" + name + " -->";
  const from = xml.indexOf(start);
  const to = xml.indexOf(end);
  if (from < 0 || to < from) throw new Error("Missing configuration markers for " + name);
  const entry = enabled ? readFileSync(join(root, "scripts", name + ".xml"), "utf8") : "";
  return xml.slice(0, from + start.length) + entry + xml.slice(xml.lastIndexOf("\n", to) + 1);
}

// Keep the standalone CheckThis target and shared sources. Only attach its copy phase
// and build dependency to App when live. Refuse to guess if Xcode rewrites either reference.
function configureExtension(enabled) {
  const path = join(root, "ios/App/App.xcodeproj/project.pbxproj");
  let project = readFileSync(path, "utf8");
  for (const id of ["95C0BDA17FCACFEFE638BDFF", "7B8B6A47D7900FA29A85F946"]) {
    const reference = new RegExp("^([ \\t]*)(?:// )?(" + id + " /\\* .* \\*/,)$", "gm");
    if (project.match(reference)?.length !== 1) throw new Error("Expected one Xcode reference to " + id);
    project = project.replace(reference, enabled ? "$1$2" : "$1// $2");
  }
  writeFileSync(path, project);
}

export function configure(site = PRODUCTION, { checkerLive = false, planOffline = false, appleIap = false } = {}) {
  if (typeof checkerLive !== "boolean") throw new TypeError("checkerLive must be a boolean");
  if (typeof appleIap !== "boolean") throw new TypeError("appleIap must be a boolean");
  if (typeof planOffline !== "boolean") throw new TypeError("planOffline must be a boolean");
  const accounts = accountPathAllowed("/sign-in", undefined);
  const url = new URL(site);
  const origin = url.origin;
  if (!ALLOWED.has(origin)) throw new Error(`Unknown KeepWise site: ${origin}. Allowed: ${[...ALLOWED].join(", ")}`);
  const hosts = [url.host];
  configureExtension(checkerLive);
  writeFileSync(join(root, "www/site.js"), `// Written by scripts/configure.mjs. Do not edit by hand.\nwindow.KW_SITE = ${JSON.stringify(origin)};\nwindow.KW_CHECKER_LIVE = ${checkerLive};\nwindow.KW_ACCOUNTS = ${accounts};\nwindow.KW_PLAN_OFFLINE = ${planOffline};\n`);
  const configPath = join(root, "capacitor.config.json");
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  config.server.allowNavigation = hosts;
  writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n");
  // iOS only lets the web view visit "app-bound" domains listed in Info.plist.
  const plistPath = join(root, "ios/App/App/Info.plist");
  const plist = readFileSync(plistPath, "utf8");
  const bound = `<key>WKAppBoundDomains</key>\n\t<array>\n${hosts.map((h) => `\t\t<string>${h}</string>`).join("\n")}\n\t</array>`;
  const pattern = /<key>WKAppBoundDomains<\/key>\s*<array>[\s\S]*?<\/array>/;
  const next = pattern.test(plist) ? plist.replace(pattern, bound) : plist.replace(/<dict>\n/, `<dict>\n\t${bound}\n`);
  const withSite = next.replace(/(<key>KWSite<\/key>\s*<string>)[^<]*(<\/string>)/, `$1${origin}$2`);
  const live = (text) => text.replace(/(<key>KWCheckerLive<\/key>\s*)<(true|false)\/>/, `$1<${checkerLive}/>`);
  // A7-1: the StoreKit plugin is registered only in builds made with --apple-iap (off by default).
  const iap = (text) => text.replace(/(<key>KWAppleIAP<\/key>\s*)<(true|false)\/>/, `$1<${appleIap}/>`);
  writeFileSync(plistPath, shareEntry(iap(live(withSite)), "wake-scheme", checkerLive));
  // The share extension checks it too, before it reads or saves anything.
  const extPlistPath = join(root, "ios/App/CheckThis/Info.plist");
  writeFileSync(extPlistPath, live(readFileSync(extPlistPath, "utf8")));
  const manifestPath = join(root, "android/app/src/main/AndroidManifest.xml");
  writeFileSync(manifestPath, shareEntry(readFileSync(manifestPath, "utf8"), "send-alias", checkerLive));
  // Android reads the site for shared text from a string resource.
  const stringsPath = join(root, "android/app/src/main/res/values/strings.xml");
  const strings = readFileSync(stringsPath, "utf8");
  writeFileSync(stringsPath, strings
    .replace(/(<string name="keepwise_site">)[^<]*(<\/string>)/, `$1${origin}$2`)
    .replace(/(<string name="keepwise_checker_live"[^>]*>)[^<]*(<\/string>)/, `$1${checkerLive}$2`));
  return { origin, hosts, checkerLive, planOffline, appleIap };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const result = configure(args.find((a) => !a.startsWith("--")),
    { checkerLive: args.includes("--checker-live"), planOffline: args.includes("--plan-offline"), appleIap: args.includes("--apple-iap") });
  console.log(`KeepWise app now points at ${result.origin}; checker ${result.checkerLive ? "live" : "not live yet"}`);
}
