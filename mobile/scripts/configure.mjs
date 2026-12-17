#!/usr/bin/env node
// Points the app at one KeepWise site before `cap sync`.
// Usage: node scripts/configure.mjs [https://keepwise.uk] [--checker-live]
// Writes www/site.js (read by the home screen) and the allowed hosts in capacitor.config.json.
// Store builds always use https://keepwise.uk. Test builds may use the preview site.
// --checker-live: shared messages and screenshots open the scam checker (/library/check). Only pass it once that page
// is live on the site the build points at; without it, a share shows "checking opens soon" on the home screen.
import { accountPathAllowed } from "../../lib/account-release.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCTION = "https://keepwise.uk";
const ALLOWED = new Set([PRODUCTION, "https://keepwise-preview.ben2harwood.workers.dev"]);

export function configure(site = PRODUCTION, { checkerLive = false } = {}) {
  const accounts = accountPathAllowed("/sign-in", undefined);
  const url = new URL(site);
  const origin = url.origin;
  if (!ALLOWED.has(origin)) throw new Error(`Unknown KeepWise site: ${origin}. Allowed: ${[...ALLOWED].join(", ")}`);
  const hosts = origin === PRODUCTION ? ["keepwise.uk", "www.keepwise.uk"] : [url.host];
  writeFileSync(join(root, "www/site.js"), `// Written by scripts/configure.mjs. Do not edit by hand.\nwindow.KW_SITE = ${JSON.stringify(origin)};\nwindow.KW_CHECKER_LIVE = ${checkerLive};\nwindow.KW_ACCOUNTS = ${accounts};\n`);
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
  writeFileSync(plistPath, live(withSite));
  // The share extension checks it too, before it reads or saves anything.
  const extPlistPath = join(root, "ios/App/CheckThis/Info.plist");
  writeFileSync(extPlistPath, live(readFileSync(extPlistPath, "utf8")));
  // Android reads the site for shared text from a string resource.
  const stringsPath = join(root, "android/app/src/main/res/values/strings.xml");
  const strings = readFileSync(stringsPath, "utf8");
  writeFileSync(stringsPath, strings
    .replace(/(<string name="keepwise_site">)[^<]*(<\/string>)/, `$1${origin}$2`)
    .replace(/(<string name="keepwise_checker_live"[^>]*>)[^<]*(<\/string>)/, `$1${checkerLive}$2`));
  return { origin, hosts, checkerLive };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const result = configure(args.find((a) => !a.startsWith("--")), { checkerLive: args.includes("--checker-live") });
  console.log(`KeepWise app now points at ${result.origin}; checker ${result.checkerLive ? "live" : "not live yet"}`);
}
