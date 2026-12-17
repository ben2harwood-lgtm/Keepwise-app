import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL(`../www/${file}`, import.meta.url), "utf8");
const home = read("index.html");

test("home and help work from the bundle before any script runs", () => {
  assert.match(home, /<a [^>]*href="emergency.html">Who to contact<\/a>/);
  assert.match(home, /<form id="check-form"[^>]* hidden/);
  assert.match(home, /<p id="check-intro" hidden/);
  for (const [tag] of home.matchAll(/<a [^>]*data-site=[^>]*>/g)) assert.doesNotMatch(tag, /href=/);
  assert.match(read("app.css"), /\[data-site\]:not\(\[href\]\)\s*\{\s*display: none/);
  const help = read("emergency.html");
  assert.match(help, /href="index.html"/);
  assert.match(help, /href="tel:999"/);
  assert.doesNotMatch(help, /<script|<form|(?:src|href)="https?:[^"]+"[^>]*rel="stylesheet"/i);
  assert.doesNotMatch(help, /\bsrc=|<link\b(?![^>]*href="app\.css")/i);
  assert.doesNotMatch(read("app.css"), /@import|url\(/i);
});

test("account deletion opens local information only, with no form or external destination", () => {
  assert.match(home, /<a href="account-deletion.html">Account deletion<\/a>/);
  const info = read("account-deletion.html");
  assert.match(info, /No deletion request has been sent/);
  assert.match(info, /connect-src 'none'/);
  assert.match(info, /form-action 'none'/);
  assert.doesNotMatch(info, /<script|<form|<input|<iframe|http-equiv="refresh"|src=|data-site/i);
  assert.deepEqual([...info.matchAll(/href="([^"]+)"/g)].map(m => m[1]), ["app.css", "index.html"]);
});

test("web links disappear offline or when connectivity is unknown and recover on reconnect", () => {
  const listeners = {};
  const elements = {};
  const links = [...home.matchAll(/data-site="([^"]+)"/g)].map(([, path]) => ({
    path, getAttribute: () => path, addEventListener() {},
    setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
  }));
  assert.ok(links.length > 0);
  const context = vm.createContext({
    navigator: { onLine: false }, location: { hash: "" }, localStorage: { getItem: () => null },
    addEventListener(name, fn) { listeners[name] = fn; },
    document: {
      getElementById(id) { return elements[id] ??= { addEventListener() {} }; },
      querySelectorAll(selector) { return selector === "[data-site]" ? links : []; },
    },
  });
  context.window = context;
  for (const file of ["site.js", "logic.js", "app.js"]) vm.runInContext(read(file), context);
  assert.equal(elements["offline-note"].hidden, false);
  for (const link of links) assert.equal(link.href, undefined);
  for (const state of [false, true, undefined, true, false]) {
    context.navigator.onLine = state;
    listeners[state ? "online" : "offline"]();
    assert.equal(elements["offline-note"].hidden, state === true);
    for (const link of links) assert.equal(link.href, state ? "https://keepwise.uk" + link.path : undefined);
    assert.equal(elements["check-form"].hidden, true);
    assert.equal(elements["check-card"].hidden, true);
  }
  context.navigator.onLine = true;
  listeners.pageshow();
  for (const link of links) assert.equal(link.href, "https://keepwise.uk" + link.path);
});

test("offline contacts and reminders lead the home, with no visible checker prompt in OFF", () => {
  const visible = home.replace(/<section [^>]* hidden>[\s\S]*?<\/section>/g, "");
  assert.doesNotMatch(visible, /check-title|check-form|check-intro|checker-off-note|Not sure about a message/);
  assert.match(visible, /<h1 [^>]*>Something happening now\?<\/h1>[\s\S]*href="emergency.html"[\s\S]*Family check-in reminder[\s\S]*<nav/);
});
