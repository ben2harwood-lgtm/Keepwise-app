import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const course = createRequire(import.meta.url)("../www/course.js");
const PREVIEW = "https://preview.example";

test("the bundled session list matches the course, in order", () => {
  const ids = [...read("../lib/course/sessions.ts").matchAll(/number: (\d+), id: "([^"]+)"/g)];
  assert.deepEqual(ids.map(m => Number(m[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(course.SESSIONS, ids.map(m => m[2]));
});

test("the card's wording is registered and stays off store builds until Ben approves it", () => {
  const { claims } = JSON.parse(read("../content/claims/register.json"));
  const entries = ["CLM-9611", "CLM-9612"].map(id => claims.find(c => c.id === id));
  assert.deepEqual(entries.map(c => c?.wording), ["Continue where you left off", "Session N of 10"]);
  for (const c of entries) assert.ok(c.sources.includes("mobile/www/index.html") || c.sources.includes("mobile/www/course.js"));
  assert.equal(course.APPROVED, entries.every(c => c.status === "approved"), "flip APPROVED only with both claims approved");
  assert.equal(course.allowed("https://keepwise.uk"), course.APPROVED);
  assert.equal(course.allowed(PREVIEW), true);
  assert.deepEqual(course.resumeCard(3), { path: "/course/a-source-can-exist", label: "Session 3 of 10" });
  for (const saved of [null, undefined, 0, 11, -1, 3.5, "3", "/course/x"]) assert.equal(course.resumeCard(saved), null, String(saved));
});

async function home(saved, { site = PREVIEW, online = true, rules = true } = {}) {
  const link = { attributes: {}, setAttribute(k, v) { this.attributes[k] = v; } };
  const small = {};
  const template = {
    content: { cloneNode: () => ({ querySelector: (s) => (s === "small" ? small : link) }) },
    replaced: false, replaceWith() { this.replaced = true; },
  };
  const asked = [];
  const context = vm.createContext({
    KW_SITE: site, navigator: { onLine: online }, Promise,
    KWLogic: { siteUrl: (base, path) => base + path },
    Capacitor: { Plugins: { StoreRules: rules ? { courseResume: async () => { asked.push(1); return { course: saved }; } } : {} } },
    document: { getElementById: id => (id === "course-template" ? template : null) },
  });
  vm.runInContext(read("www/course.js"), context);
  await new Promise(resolve => setImmediate(resolve));
  return { link, small, template, asked };
}

test("the home asks the app for the saved number and links to that session", async () => {
  const app = await home(3);
  assert.equal(app.template.replaced, true);
  assert.equal(app.link.attributes["data-site"], "/course/a-source-can-exist");
  assert.equal(app.link.attributes.href, PREVIEW + "/course/a-source-can-exist");
  assert.equal(app.small.textContent, "Session 3 of 10");

  const offline = await home(3, { online: false });
  assert.equal(offline.link.attributes.href, undefined);
  assert.equal(offline.link.attributes["data-site"], "/course/a-source-can-exist");

  const none = await home(0);
  assert.equal(none.link.attributes["data-site"], "", "no destination, so the card stays hidden");
  assert.equal(none.link.attributes.href, undefined);

  const older = await home(3, { rules: false });
  assert.equal(older.template.replaced, false);

  const live = await home(4, { site: "https://keepwise.uk" });
  assert.equal(live.template.replaced, course.APPROVED);
  assert.equal(live.asked.length, course.APPROVED ? 1 : 0);
});

test("the card and Learn tab are website links, so they disappear offline like the others", () => {
  const index = read("www/index.html");
  assert.match(index, /<template id="course-template">\s*<a class="tile" data-site="\/app\/learn">/);
  assert.match(index, /<a data-site="\/app\/learn">\s*<svg[^>]*>.*<\/svg>Learn\s*<\/a>/);
  assert.doesNotMatch(index, /<nav class="tabs"[\s\S]*data-site="\/guides"[\s\S]*<\/nav>/);
  const scripts = [...index.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.indexOf("course.js") >= 0 && scripts.indexOf("course.js") < scripts.indexOf("app.js"));
});

test("native code keeps only a checked session number, clears it on request, and keeps the site's cookie without extending it", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(swift, /func openHome[\s\S]*?call\.getInt\("course"\), \(0\.\.\.10\)\.contains\(course\) \{ CourseResume\.save\(course\) \}/);
  assert.match(swift, /static func save\(_ value: Int\) \{\s*if value >= 1 && value <= 10 \{ UserDefaults\.standard\.set\(value, forKey: key\) \}\s*else \{ UserDefaults\.standard\.removeObject\(forKey: key\) \}/);
  assert.match(swift, /func forgetCourse[\s\S]*?CourseResume\.save\(0\)/);
  assert.match(swift, /func openEmergency[\s\S]*?appStartServerURL\.appendingPathComponent\("emergency\.html"\)/);
  for (const name of ["openEmergency", "courseResume", "forgetCourse"]) assert.match(swift, new RegExp(`CAPPluginMethod\\(name: "${name}"`));
  assert.match(swift, /override func webViewConfiguration[\s\S]*?configuration\.websiteDataStore = \.default\(\)/);
  assert.doesNotMatch(swift, /nonPersistent|HTTPCookie|expiresDate|setCookie/);
  const plugin = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  // J01-3: on Android, Help opens the bundled contacts in their own screen (EmergencyActivity).
  assert.match(plugin, /public void openEmergency\(PluginCall call\) \{[\s\S]*?\(\(MainActivity\) getActivity\(\)\)\.openEmergencyScreen\(\);/);
  assert.match(plugin, /Integer course = call\.getInt\("course"\);\s*(\/\/[^\n]*\n\s*)?if \(course != null && course >= 0 && course <= 10 && mainFrameOnlyBridge\(\)\) saveCourse\(course\);/);
  assert.match(plugin, /if \(course >= 1 && course <= 10\) prefs\(\)\.edit\(\)\.putInt\(COURSE, course\)\.apply\(\);\s*else prefs\(\)\.edit\(\)\.remove\(COURSE\)\.apply\(\);/);
  assert.match(plugin, /public void forgetCourse\(PluginCall call\) \{\s*if \(!mainFrameOnlyBridge\(\)\) \{ call\.reject\("unavailable"\); return; \}\s*saveCourse\(0\);/);
  const activity = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(activity, /public void onPause\(\) \{\s*if \(rules != null\) rules\.cover\(\);\s*super\.onPause\(\);\s*CookieManager\.getInstance\(\)\.flush\(\);\s*\}/);
  assert.doesNotMatch(activity + plugin, /setCookie|removeAllCookies|Max-Age|Expires=/);
});
