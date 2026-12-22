import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("account page", () => {
  it("links to the email choices page (Team 12, /library/emails)", () => {
    expect(readFileSync("app/account/page.tsx", "utf8")).toContain('<Link prefetch={false} href="/library/emails">Choose your emails</Link>');
  });
});
