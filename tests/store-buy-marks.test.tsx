import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import HowItWorksPage from "../app/how-it-works/page";
import { priceLine } from "../lib/notices/schedule";

afterEach(() => { vi.unstubAllEnvs(); });

const esc = (s: string) => renderToStaticMarkup(<>{s}</>);

/**
 * Team 7 / Team 13: the store apps hide everything marked data-kw-buy (Apple bans UK in-app links to web payment).
 * Every price line on Team 7 pages must sit inside a data-kw-buy element (no closing tag between the mark and the price).
 */
describe("store apps: price marked data-kw-buy", () => {
  for (const [name, Page] of [["home", HomePage], ["what-you-get", WhatYouGetPage], ["how-it-works", HowItWorksPage]] as const) {
    it(`${name}: every price line is inside a data-kw-buy element`, () => {
      vi.stubEnv("KEEPWISE_RELEASE", "");
      vi.stubEnv("LAUNCH_ALL", "1");
      const html = renderToStaticMarkup(Page());
      const price = esc(priceLine());
      let at = html.indexOf(price);
      while (at !== -1) {
        const mark = html.lastIndexOf("data-kw-buy", at);
        expect(mark, `${name}: unmarked price`).toBeGreaterThan(-1);
        expect(html.slice(mark, at)).not.toMatch(/<\/(section|div)>/);
        at = html.indexOf(price, at + 1);
      }
    });
  }
});
