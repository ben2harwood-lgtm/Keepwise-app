import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Dry run 28 Dec: the lock screen drew a Face ID face on every device, Touch ID iPhones and iPads included. The mark
// now follows the device (iOS LockGlyph, Android StoreRules.lockGlyph), with a plain lock when there's none. Glyph
// only: no words change.
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("www/lock.html");
const start = html.match(/<path id="lock-glyph" d="([^"]+)"/)?.[1];

async function drawn(plugin) {
  const nodes = {};
  const node = id => nodes[id] ??= { hidden: true, setAttribute(key, value) { this[key] = value; }, addEventListener() {}, focus() {} };
  const context = vm.createContext({
    Capacitor: { Plugins: { StoreRules: plugin } }, location: { hash: "" }, navigator: { onLine: false },
    addEventListener() {}, document: { getElementById: node, addEventListener() {} },
  });
  context.window = context;
  vm.runInContext(read("www/lock.js"), context);
  await new Promise(resolve => setTimeout(resolve, 0));
  return nodes["lock-glyph"]?.d;
}

// Review of 84b978eef: it starts as the plain lock, so a Touch ID or Android device never flashes a face.
test("the lock screen's mark starts as the plain lock, with an id to change it", () => {
  assert.equal(start, "M8 11V7a4 4 0 0 1 8 0v4m-8 0h8q3 0 3 3v4q0 3-3 3H8q-3 0-3-3v-4q0-3 3-3");
});

test("each kind of unlock draws its own mark, and no biometry draws a plain lock", async () => {
  const marks = {};
  for (const glyph of ["face", "touch", "optic", "fingerprint", "lock"]) {
    marks[glyph] = await drawn({ lockGlyph: async () => ({ glyph }) });
    assert.match(marks[glyph], /^M[\d .,A-Za-z-]+$/, glyph);
  }
  assert.equal(marks.face, "M4 8V6q0-2 2-2h2m8 0h2q2 0 2 2v2m0 8v2q0 2-2 2h-2m-8 0H6q-2 0-2-2v-2M9 10v1m6-1v1m-3-1v3h-1m-1.5 3q2.5 2 5 0");
  assert.equal(marks.lock, start);
  assert.equal(marks.fingerprint, marks.touch);
  assert.equal(new Set([marks.face, marks.touch, marks.optic, marks.lock]).size, 4);
  assert.equal(await drawn({ lockGlyph: async () => ({ glyph: "something new" }) }), marks.lock);
  assert.equal(await drawn({ lockGlyph: async () => { throw new Error("Lock screen only"); } }), undefined);
  assert.equal(await drawn({}), undefined);
});

test("both apps say which, and only to the lock screen; the words are unchanged", () => {
  const ios = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(ios, /CAPPluginMethod\(name: "lockGlyph"/);
  assert.match(ios, /@objc func lockGlyph\([\s\S]*?bundled\(self\.bridge\?\.webView\?\.url, "lock\.html"\)[\s\S]*?LockGlyph\.kind\(context\.biometryType/);
  const android = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  assert.match(android, /@PluginMethod public void lockGlyph\([\s\S]*?local\("lock\.html"\)[\s\S]*?StoreRules\.lockGlyph\(/);
  const words = page => page.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  assert.equal(words(html), words(html.replace(/ id="lock-glyph"/, "")));
  const plist = read("ios/App/App/Info.plist");
  const register = JSON.parse(read("../content/claims/register.json")).claims.find(claim => claim.id === "CLM-414-003");
  assert.match(plist, new RegExp("<key>NSFaceIDUsageDescription</key>\\s*<string>" + register.wording.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "</string>"));
  // Approved by Ben on 28 Dec 2026 (the words are unchanged).
  assert.equal(register.status, "approved");
});
