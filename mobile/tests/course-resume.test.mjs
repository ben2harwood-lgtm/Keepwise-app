import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const course = createRequire(import.meta.url)("../www/course.js");
const PREVIEW = "https://keepwise-preview.ben2harwood.workers.dev";

test("the bundled session list matches the course, in order", () => {
  const ids = [...read("../lib/course/sessions.ts").matchAll(/number: (\d+), id: "([^"]+)"/g)];
  assert.deepEqual(ids.map(m => Number(m[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(course.SESSIONS, ids.map(m => m[2]));
});

test("only a #course= number from 0 to 10 is read", () => {
  for (const [hash, number] of [["#course=0", 0], ["#course=3", 3], ["#course=10", 10]]) assert.equal(course.fromHash(hash), number);
  for (const hash of ["", "#course=11", "#course=-1", "#course=3&x=1", "#course=https://a.test", "#course=", "#share-failed", "#course=003"]) {
    assert.equal(course.fromHash(hash), null, hash);
  }
});

test("the card's wording is registered and stays off store builds until Ben approves it", () => {
  const { claims } = JSON.parse(read("../content/claims/register.json"));
  const entries = ["CLM-9611", "CLM-9612"].map(id => claims.find(c => c.id === id));
  assert.deepEqual(entries.map(c => c?.wording), ["Continue where you left off", "Session N of 10"]);
  for (const c of entries) assert.ok(c.sources.includes("mobile/www/index.html") || c.sources.includes("mobile/www/course.js"));
  assert.equal(course.APPROVED, entries.every(c => c.status === "approved"), "flip APPROVED only with both claims approved");
  if (!course.APPROVED) assert.equal(course.resumeCard("3", "https://keepwise.uk"), null);
  assert.deepEqual(course.resumeCard("3", PREVIEW), { path: "/course/a-source-can-exist", label: "Session 3 of 10" });
  for (const saved of [null, "", "0", "11", "x", "3.5"]) assert.equal(course.resumeCard(saved, PREVIEW), null, String(saved));
});

function home(hash, saved, site = PREVIEW) {
  const store = new Map(saved === undefined ? [] : [["kw.course", saved]]);
  const link = { attributes: {}, setAttribute(k, v) { this.attributes[k] = v; } };
  const small = {};
  const template = {
    content: { cloneNode: () => ({ querySelector: (s) => (s === "small" ? small : link) }) },
    replaced: false, replaceWith() { this.replaced = true; },
  };
  const replaced = [];
  const context = vm.createContext({
    KW_SITE: site,
    location: { hash, pathname: "/index.html" },
    history: { replaceState: (...args) => replaced.push(args) },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    document: { getElementById: id => (id === "course-template" ? template : null) },
  });
  vm.runInContext(read("www/course.js"), context);
  return { store, link, small, template, replaced };
}

test("the home keeps the number from the website, clears the fragment and links to that session", () => {
  const app = home("#course=3");
  assert.equal(app.store.get("kw.course"), "3");
  assert.deepEqual(app.replaced, [[null, "", "/index.html"]]);
  assert.equal(app.template.replaced, true);
  assert.equal(app.link.attributes["data-site"], "/course/a-source-can-exist");
  assert.equal(app.small.textContent, "Session 3 of 10");

  const reopened = home("", "3");
  assert.equal(reopened.link.attributes["data-site"], "/course/a-source-can-exist");
  assert.deepEqual(reopened.replaced, []);

  const finished = home("#course=0", "3");
  assert.equal(finished.store.has("kw.course"), false);
  assert.equal(finished.template.replaced, false);

  const live = home("#course=4", undefined, "https://keepwise.uk");
  assert.equal(live.template.replaced, course.APPROVED);
});

test("the card and Learn tab are website links, so they disappear offline like the others", () => {
  const index = read("www/index.html");
  assert.match(index, /<template id="course-template">\s*<a class="tile" data-site="\/app\/learn">/);
  assert.match(index, /<a data-site="\/app\/learn">\s*<svg[^>]*>.*<\/svg>Learn\s*<\/a>/);
  assert.doesNotMatch(index, /<nav class="tabs"[\s\S]*data-site="\/guides"[\s\S]*<\/nav>/);
  const scripts = [...index.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.indexOf("course.js") >= 0 && scripts.indexOf("course.js") < scripts.indexOf("app.js"));
});

test("native code passes only a checked session number home, and keeps the site's cookie without extending it", () => {
  const swift = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(swift, /func openHome[\s\S]*?call\.getInt\("course"\), \(0\.\.\.10\)\.contains\(course\) \{ home\?\.fragment = "course=\\\(course\)" \}/);
  assert.match(swift, /override func webViewConfiguration[\s\S]*?configuration\.websiteDataStore = \.default\(\)/);
  assert.doesNotMatch(swift, /nonPersistent|HTTPCookie|expiresDate|setCookie/);
  const plugin = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java");
  assert.match(plugin, /Integer course = call\.getInt\("course"\);\s*String fragment = course != null && course >= 0 && course <= 10 \? "#course=" \+ course : "";/);
  assert.match(plugin, /getLocalUrl\(\) \+ "\/index.html" \+ fragment/);
  const activity = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  assert.match(activity, /public void onPause\(\) \{\s*super\.onPause\(\);\s*CookieManager\.getInstance\(\)\.flush\(\);\s*\}/);
  assert.doesNotMatch(activity + plugin, /setCookie|removeAllCookies|Max-Age|Expires=/);
});
