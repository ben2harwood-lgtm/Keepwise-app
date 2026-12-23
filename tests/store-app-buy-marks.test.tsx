import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyBox } from "../components/BuyBox";
import { LibraryLockedView } from "../components/LibraryLocked";
import { salesShown } from "../lib/release";

/** Store apps hide everything marked data-kw-buy (Apple bars UK in-app links to web payment; docs/mobile). */
describe("store app buy marks", () => {
  it("the buy button carries data-kw-buy and the boundary line does not", () => {
    const html = renderToStaticMarkup(<BuyBox sales />);
    expect(html).toMatch(/<a[^>]*data-kw-buy[^>]*>/);
    expect(html).toMatch(/<p class="fine" data-boundary="true">/);
  });

  it("the locked library offers store-app visitors sign-in only", () => {
    const html = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} />);
    expect(html).toContain("data-kw-store-only");
    expect(html).toContain("Sign in to your membership");
    const ended = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="a@example.test" standing="ended" />);
    expect(ended).toMatch(/<p data-kw-buy="true"><a[^>]*>Renew the membership/);
  });

  it("every checkout or pricing link and price in the Team 2 files is marked", () => {
    for (const file of ["app/pricing/page.tsx", "app/checkout/[tier]/page.tsx", "app/account/page.tsx", "app/library/page.tsx"]) {
      const src = readFileSync(file, "utf8");
      for (const line of src.split("\n").filter(l => /href=("\/checkout|"\/pricing|\{RENEWAL_PATH\})|action=\{local|config\.price\}|data-offer/.test(l))) {
        expect(line, `${file}: ${line.trim()}`).toContain("data-kw-buy");
      }
    }
  });

  it("the stylesheet hides marked items only inside the store apps", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toContain(".kw-store-app [data-kw-buy] { display: none !important; }");
    expect(css).toContain("[data-kw-store-only] { display: none; }");
  });
});
