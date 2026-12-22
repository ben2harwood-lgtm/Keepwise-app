import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const pages = ["account", "account/delete", "account/receipt", "plan", "pricing", "checkout/[tier]", "gift"];

it.each(pages)("uses shared glass on /%s", route => {
  const page = readFileSync(`app/${route}/page.tsx`, "utf8");
  expect(page).toMatch(/\bkw-glass\b/);
});

it.each([...pages.map(route => `app/${route}/page.tsx`), "app/account/BrowserPrivacy.tsx", "app/member.module.css"])(
  "keeps raw hex colours out of %s", file => {
    expect(readFileSync(file, "utf8")).not.toMatch(/#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})\b/i);
  },
);

it("keeps the tinted card dark behind its light text", () => {
  // layout.tsx loads glass.css after tokens.css, so its plain .kw-glass must not be the last word on the background.
  const css = readFileSync("app/glass.css", "utf8");
  expect(css.indexOf("\n.kw-glass--tinted {")).toBeGreaterThan(css.indexOf("\n.kw-glass {"));
  expect(css).toMatch(/\.kw-glass--tinted \{\s*background: var\(--kw-glass-tinted-bg\);\s*color: var\(--kw-glass-tinted-text\);/);
});
