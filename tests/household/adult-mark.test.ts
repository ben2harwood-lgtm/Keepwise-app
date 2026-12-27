import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// A page that shows something about the signed-in adult carries their mark, so the browser check can refuse it to
// another adult (components/household/AdultPage.tsx, R73 J01-1).
const root = join(__dirname, "../..");
/** These read the sign-in only to open or close something. Nothing on them says whose it is. */
const NOTHING_PERSONAL = ["app/library/household/sharing/page.tsx"];
/** No browser check on these yet: they save nothing here and are built fresh on each visit. */
const NO_GATE = ["app/gift/page.tsx", "app/founding/page.tsx", "app/ask/page.tsx", "app/circle/page.tsx", "app/pricing/page.tsx"];
const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? pages(join(dir, e.name)) : e.name === "page.tsx" ? [join(dir, e.name)] : []);

describe("pages about the signed-in adult", () => {
  it("say whose they are", () => {
    const unmarked = pages(join(root, "app")).filter((file) => {
      const text = readFileSync(file, "utf8");
      return /\b(getAdultSession|getCurrentUser)\(/.test(text) && !text.includes("<AdultPage ");
    }).map((file) => relative(root, file));
    expect(unmarked.sort()).toEqual([...NOTHING_PERSONAL, ...NO_GATE].sort());
  });
});
