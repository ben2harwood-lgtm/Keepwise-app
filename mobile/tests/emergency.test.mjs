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
