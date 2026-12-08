import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const listing = readFileSync(new URL("../../docs/mobile/LISTING.md", import.meta.url), "utf8");
const { NEVER } = await import("../../scripts/gate/claims-lint.mjs");
// Only the text that goes into the stores: the quoted description and the bolded fields, not the notes about rules.
const storeText = [...listing.matchAll(/^> ?(.*)$/gm), ...listing.matchAll(/^- \*\*[^*]+:\*\* (.*)$/gm)].map((m) => m[1]).join("\n");

test("store copy makes none of the never-claims", () => {
  for (const rule of NEVER) {
    rule.re.lastIndex = 0;
    assert.doesNotMatch(storeText, rule.re, rule.label);
  }
});

test("store copy names no price, membership or purchase (App Store rule 3.1.3)", () => {
  assert.doesNotMatch(storeText, /£|\bprice|member|subscri|buy|purchase|pricing|free trial/i);
});

test("field limits", () => {
  const field = (name) => listing.match(new RegExp(`\\*\\*${name}[^:]*:\\*\\* (.*)`))[1];
  assert.ok(field("Subtitle").length <= 30);
  assert.ok(field("Promotional text").length <= 170);
  assert.ok(field("Keywords").length <= 100);
  assert.ok(field("Short description").length <= 80);
  const description = [...listing.matchAll(/^> ?(.*)$/gm)].map((m) => m[1]).join("\n");
  assert.ok(description.length <= 4000);
});
