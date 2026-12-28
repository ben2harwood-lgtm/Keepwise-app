import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../www/app.css", import.meta.url), "utf8");
const wide = css.slice(css.indexOf("@media (min-width: 760px) {"), css.indexOf("@container (max-width: 14em)"));

test("iPad: the bundled pages use the width, in rem so they grow with Dynamic Type; iPhones are untouched", () => {
  assert.ok(wide.startsWith("@media (min-width: 760px) {"), "the wide-screen block comes before the largest-text rules");
  assert.match(wide, /body \{ max-width: 52rem; \}/);
  assert.match(wide, /\.tabs \{ max-width: 40rem; \}/);
  assert.match(wide, /\.lock-screen \{ max-width: 34rem; \}/);
  // The phone column is unchanged outside it.
  assert.match(css, /body \{\s*margin: 0 auto;\s*max-width: 640px;/);
  // Layout only: nothing is reordered on a wide screen.
  assert.doesNotMatch(wide, /\border\s*:|grid-row|grid-area|row-reverse|column-reverse|content\s*:/);
});

test("iPad: the emergency page keeps 999 and its routes in place at every text size", () => {
  const rule = wide.match(/body:has\(\.band\) \{ max-width: max\(640px, min\(52rem, calc\(1028px - 8\.5rem\)\)\); \}/);
  assert.ok(rule, "the emergency page's width rule");
  // The band's large-text arrangement (999 on its own line) switches below 14em of column width. For every text
  // size, the new column is on the same side of that line as the old 640px column, so nothing moves.
  for (let rem = 8; rem <= 80; rem += 0.25) {
    const width = Math.max(640, Math.min(52 * rem, 1028 - 8.5 * rem));
    assert.equal(width / rem <= 14, 640 / rem <= 14, `text size ${rem}px`);
    assert.ok(width >= 640, `never narrower than before at ${rem}px`);
  }
});
