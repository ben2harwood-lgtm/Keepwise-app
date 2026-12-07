import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const www = readdirSync(new URL("../www", import.meta.url)).filter((f) => /\.(html|js)$/.test(f));

test("the app shows no prices and no way to buy (App Store rule 3.1.1, UK steering rules)", () => {
  for (const file of www) {
    const text = read(`www/${file}`);
    assert.doesNotMatch(text, /£|\bprice|pricing|checkout|subscribe|founding|\/plan\b|\/start\b/i, file);
  }
});

test("copy avoids promises the content rules forbid", () => {
  for (const file of www) {
    const text = read(`www/${file}`).replace(/<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(text, /\bsafe\b|\bprotected\b|guarantee|detects? (fakes|scams)/i, file);
  }
});

test("store builds point only at keepwise.uk", () => {
  const config = JSON.parse(read("capacitor.config.json"));
  assert.deepEqual(config.server.allowNavigation, ["keepwise.uk", "www.keepwise.uk"]);
  assert.equal(config.server.url, undefined, "the home screen must come from the app bundle so it works offline");
  assert.match(read("www/site.js"), /"https:\/\/keepwise\.uk"/);
  assert.match(read("ios/App/App/Info.plist"), /<key>KWSite<\/key>\s*<string>https:\/\/keepwise\.uk<\/string>/);
  assert.match(read("android/app/src/main/res/values/strings.xml"), /name="keepwise_site">https:\/\/keepwise\.uk</);
  assert.equal(config.android.webContentsDebuggingEnabled, false);
});

test("Android keeps sign-in cookies out of backups and doesn't ask for exact alarms", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /SCHEDULE_EXACT_ALARM" tools:node="remove"/);
  assert.match(manifest, /android\.intent\.action\.SEND[\s\S]*text\/plain/);
});

test("iOS and Android build the same checker link as the home screen", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  const java = read("android/app/src/main/java/uk/keepwise/app/ShareLink.java");
  for (const native of [swift, java]) {
    assert.match(native, /\/library\/check#share=/);
    assert.match(native, /4000/);
  }
});

test("both apps block the buying paths and hide [data-kw-buy] the same way", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  const java = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  for (const path of ["/checkout", "/pricing", "/api/billing"]) {
    assert.ok(swift.includes(`"${path}"`), `iOS misses ${path}`);
    assert.ok(java.includes(`"${path}"`), `Android misses ${path}`);
  }
  for (const native of [swift, java]) assert.match(native, /\[data-kw-buy\]\{display:none!important\}/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/MainActivity.java"), /registerPlugin\(StoreRulesPlugin\.class\);\s*super\.onCreate/);
});
