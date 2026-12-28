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

test("iPad: at the largest text sizes the tab bar sits at the page's end, and nothing is ever left under it", () => {
  const block = wide.match(/@container \(max-width: (\d+)em\) \{([^}]*\}[^}]*\}[^}]*\})\s*\}/);
  assert.ok(block, "a large-text tab bar rule inside the wide-screen block");
  const limit = Number(block[1]);
  assert.match(block[2], /\.tabs \{ position: static;/);
  assert.match(block[2], /\.foot:has\(\+ \.tabs\) \{ padding: 8px 0 12px; \}/);
  // Only the tab bar changes there: no other selector, and nothing reordered.
  const selectors = [...block[2].matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
  assert.deepEqual(selectors, [".tabs", ".tabs a", ".foot:has(+ .tabs)"]);
  assert.doesNotMatch(block[2], /\border\s*:|row-reverse|column-reverse/);
  // The phone rules are as before, outside the wide-screen block.
  const phone = css.slice(css.indexOf("@container (max-width: 14em)"));
  assert.match(phone, /^@container \(max-width: 14em\) \{\n  \.tabs \{ position: static; margin-top: 16px; flex-wrap: wrap; border-radius: 24px; \}/);
  assert.match(css, /\.foot:has\(\+ \.tabs\) \{ padding: 8px 0 6rem; \}/);
  assert.match(wide, /\.foot:has\(\+ \.tabs\) \{ padding-bottom: max\(6rem, 56px\); \}/);
  assert.match(css, /\.tabs \{\n  background: var\(--dock\);\n  position: fixed; bottom: max\(18px, env\(safe-area-inset-bottom\)\);/);

  for (const screen of [760, 1024, 1366]) {
    for (let rem = 8; rem <= 80; rem += 0.25) {
      const column = Math.min(52 * rem, screen) - 32; // body's content box: 16px either side
      const atEnd = column / rem <= limit;
      if (rem >= 53) assert.ok(atEnd, `the largest size (${rem}px) at ${screen}px puts the tab bar at the page's end`);
      if (!atEnd) {
        // Still floating: 6px padding either side, a 50px-high tab (or icon plus a .75rem label at line height 1.5),
        // 18px off the bottom. The page's end keeps 6rem (at least 56px) plus its own 24px clear of that.
        const bar = 12 + Math.max(50, 20 + 0.75 * rem * 1.5) + 18;
        assert.ok(bar <= Math.max(6 * rem, 56) + 24, `last link stays above the floating tab bar at ${screen}px, ${rem}px text`);
      }
    }
  }
});
