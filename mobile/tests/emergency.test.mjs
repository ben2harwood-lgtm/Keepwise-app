import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const offline = readFileSync(new URL("../www/emergency.html", import.meta.url), "utf8");
const site = readFileSync(new URL("../../app/emergency/page.tsx", import.meta.url), "utf8");
const digits = (s) => s.replace(/\D/g, "");
const siteDigits = digits(site);

test("every phone number in the offline page is on the website's emergency page", () => {
  const numbers = [...offline.matchAll(/href="(?:tel|sms):([0-9]+)/g)].map((m) => m[1]);
  assert.ok(numbers.length >= 8);
  for (const n of numbers) assert.ok(siteDigits.includes(n), `${n} is not on app/emergency/page.tsx`);
});

test("every web link in the offline page is on the website's emergency page", () => {
  const links = [...offline.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length >= 6);
  for (const link of links) assert.ok(site.includes(link), `${link} is not on app/emergency/page.tsx`);
});

test("nothing to sell on the offline emergency page", () => {
  assert.doesNotMatch(offline, /£|price|member|buy|subscribe|pricing|checkout/i);
});

test("999 comes first wherever a card gives both 999 and a slower route", () => {
  const cards = [...offline.matchAll(/<section class="card">([\s\S]*?)<\/section>/g)].map((m) => m[1]);
  for (const card of cards) {
    const first999 = card.indexOf('href="tel:999"');
    if (first999 < 0) continue;
    for (const slower of ['href="tel:101"', 'href="tel:08001111"', 'href="tel:116123"', 'href="https://www.ceop.police.uk/']) {
      const at = card.indexOf(slower);
      if (at >= 0) assert.ok(first999 < at, `999 should come before ${slower} in: ${card.slice(0, 80)}`);
    }
  }
  assert.doesNotMatch(offline, /999<\/a> or <a href="tel:101">101<\/a>|999\/101/);
});

test("the NSPCC email hours are stated (email outside 11am to 4pm isn't received)", () => {
  assert.match(offline, /help@nspcc\.org\.uk from 11am to 4pm every day/);
  assert.doesNotMatch(offline, /help@nspcc\.org\.uk \(any time\)/);
});

test("on a school concern, the police come before the school", () => {
  const school = offline.slice(offline.indexOf("A concern connected to school"));
  assert.ok(school.indexOf("police") < school.indexOf("safeguarding or child-protection lead"));
});

test("the blackmail card's 999 threshold covers anyone, not only children", () => {
  const raw = offline.slice(offline.indexOf("Sextortion or blackmail in progress"));
  assert.ok(raw.slice(0, 600).includes('If anyone is in immediate danger, call <a href="tel:999" aria-label="999 emergency services">999</a> now'));
  // Check the original instruction independently of the newly required accessible name.
  const card = raw.replace(' aria-label="999 emergency services"', "");
  assert.match(card.slice(0, 600), /If anyone is in immediate danger, call <a href="tel:999">999<\/a> now/);
});

test("release blocker: while the Shout card (CLM-8502) waits for Ben's re-approval, RELEASE.md holds the release", () => {
  // The mobile tests have no release mode; like the other named holds, the gate is the HOLD line in RELEASE.md, which
  // must stay until Ben has re-approved the card's changed link himself.
  const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url), "utf8"));
  const card = claims.find(c => c.id === "CLM-8502");
  assert.ok(card, "CLM-8502 is in the register");
  const release = readFileSync(new URL("../../docs/mobile/RELEASE.md", import.meta.url), "utf8");
  const held = /\*\*HOLD CLM-8502 \(release blocker\):\*\*[\s\S]{0,600}node scripts\/approved-wording\.mjs CLM-8502/.test(release);
  if (card.status !== "approved") assert.ok(held, "CLM-8502 is not approved: keep its release blocker in docs/mobile/RELEASE.md");
});

test("every bundled contact card has its exact wording in the claims register", () => {
  const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url), "utf8"));
  const entries = claims.filter(c => c.sources.includes("mobile/www/emergency.html") && c.status !== "withdrawn");
  const cards = [...offline.matchAll(/<section class="card">([\s\S]*?)<\/section>/g)];
  assert.equal(cards.length, 8);
  for (const [, card] of cards) {
    assert.ok(entries.some(c => c.wording === card.trim()), card.trim().split("\n")[0]);
  }
});

test("the same-day step and renewed emergency call precede the listening services", () => {
  const raw = offline.split("<h2>Your child is distressed, or at risk of self-harm</h2>")[1].split("</section>")[0];
  assert.ok(raw.includes('If you become unsure you can keep them from harm, call <a href="tel:999" aria-label="999 emergency services">999</a>.'));
  const distress = raw.replaceAll(' aria-label="999 emergency services"', "");
  assert.match(distress, /life is at risk[\s\S]*stay with them and seek urgent advice today[\s\S]*If you become unsure you can keep them from harm, call <a href="tel:999">999<\/a>\./);
  for (const contact of ["tel:08001111", "sms:85258", "tel:116123"]) {
    assert.ok(distress.indexOf(contact) > distress.lastIndexOf('href="tel:999"'), contact);
  }
});

test("the offline chip and 999 stay outside all eight script-free disclosures", () => {
  assert.match(offline, /Works offline[\s\S]*href="tel:999"[\s\S]*<details>/);
  const cards = [...offline.matchAll(/<details>\s*<summary>([^<]+)<\/summary>\s*<section class="card">\s*<h2>([^<]+)<\/h2>[\s\S]*?<\/section>\s*<\/details>/g)];
  assert.equal(cards.length, 8);
  for (const [, label, heading] of cards) assert.equal(label, heading);
});

test("Q03 J01-1: the Shout link opens a blank message to 85258, with the visible words unchanged", () => {
  const shout = offline.match(/<p>Shout \(24\/7 text\): <strong>text SHOUT to <a href="([^"]+)" aria-label="85258 Shout">85258<\/a><\/strong><\/p>/);
  assert.ok(shout, "the Shout line keeps its exact words");
  assert.equal(shout[1], "sms:85258");
  assert.doesNotMatch(offline, /sms:[^"]*\?body=|sms:[^"]*&body=/);
});

test("the 999 band comes before the toolbar in the page source, so screen readers reach it first", () => {
  const band = offline.indexOf('<p class="band">');
  const toolbar = offline.indexOf('<div class="toolbar">');
  assert.ok(band >= 0 && toolbar >= 0);
  assert.ok(band < toolbar, "the 999 band must come before the toolbar");
  assert.ok(offline.slice(band, toolbar).includes('href="tel:999"'));
});
