import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const css = read("www/app.css");
const help = read("www/emergency.html");

test("pressed urgent button keeps at least 4.5:1 against white even in dark mode", () => {
  const [, hex] = css.match(/\.button--urgent:active\s*\{\s*background: #([a-f0-9]{6}); color: #fff;/) || [];
  assert.ok(hex);
  const [r,g,b] = hex.match(/../g).map(pair => parseInt(pair,16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  assert.ok(1.05 / (0.2126*r + 0.7152*g + 0.0722*b + 0.05) >= 4.5);
});

test("bundled text scales and reflows, with roomy footer and emergency targets", () => {
  assert.doesNotMatch(css, /(?:font(?:-size)?|line-height): [\d.]+px/);
  assert.match(css, /font: -apple-system-body/);
  assert.match(css, /font: [\d.]+rem\//);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, [\d.]+rem\)/);
  assert.match(css, /\.foot a, \.card p a, \.band a\s*\{[^}]*min-height: 48px;[^}]*min-width: 48px/);
});

test("the whole top instruction calls 999 and every number has a service name", () => {
  assert.match(help, /class="band"><a href="tel:999"[^>]*>If a child is in immediate danger, call 999 now\.<\/a>/);
  const names = { 999: "emergency services", 101: "police", "03001232040": "Report Fraud",
    "08001111": "Childline", 85258: "Shout", 116123: "Samaritans", "08088005000": "NSPCC" };
  const contact = /<a href="(?:tel|sms):(\d+)[^"]*"([^>]*)>([^<]+)<\/a>/g;
  // Count each service once per incident, then check every action including both renewed calls.
  const links = help.split('<section class="card">').flatMap(section =>
    [...new Set([...section.matchAll(contact)].map(match => match[1]))]);
  assert.equal(links.length, 14);
  const actions = [...help.matchAll(contact)];
  assert.deepEqual(actions.map(match => match[1]), [
    "999", "999", "999", "101", "999", "101", "03001232040", "101",
    "999", "999", "08001111", "85258", "116123", "999", "101", "08088005000",
  ]);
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
