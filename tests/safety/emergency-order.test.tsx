import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These tests describe the page before the rebuilt help. tests/safety/help-pages.test.tsx checks the page that replaces it, so this one stays pinned until the old page is deleted. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
vi.mock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => true }));

type Order = typeof import("../../lib/safety/emergency-order");
type Node = ReturnType<typeof parsePage>;

/** The page with each hold set by hand. Cards are the held missing child, picture, bullying and abuse at home help. */
const render = async (linksFirst: boolean, blackmailLink: boolean, cards = false) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/emergency-order", async (original) => {
    const { EMERGENCY_ORDER } = await original<Order>();
    return { EMERGENCY_ORDER: { linksFirst: { held: !linksFirst }, blackmailLink: { ...EMERGENCY_ORDER.blackmailLink, held: !blackmailLink } } };
  });
  for (const [file, hold] of [["missing-child-help", "missingChildHelpHeld"], ["picture-help", "pictureHelpHeld"], ["home-abuse-help", "homeAbuseHelpHeld"]]) {
    vi.doMock(`../../lib/safety/${file}`, async (original) => ({ ...(await original<object>()), [hold]: () => !cards }));
  }
  const { default: Page } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<Page />));
};
afterEach(() => {
  for (const file of ["emergency-order", "missing-child-help", "picture-help", "home-abuse-help"]) vi.doUnmock(`../../lib/safety/${file}`);
  vi.resetModules();
});

const words = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const at = (page: Node, needle: string) => page.toString().indexOf(needle);
const LIST = 'aria-labelledby="situations-title"', CARD = 'id="child-threatened"', BAND = 'id="danger-now"';

describe("the order of the emergency page", () => {
  it("keeps the present order until Ben signs the new one", async () => {
    const { default: Page } = await import("../../app/emergency/page");
    const page = parsePage(renderToStaticMarkup(<Page />));
    expect(at(page, CARD)).toBeGreaterThan(0);
    expect(at(page, CARD)).toBeLessThan(at(page, LIST));
  });

  it("keeps the blackmail link off until Ben has approved the shorter title", async () => {
    const { EMERGENCY_ORDER: { blackmailLink } } = await import("../../lib/safety/emergency-order");
    expect(blackmailLink.held ? [] : unapproved([blackmailLink.title])).toEqual([]);
  });

  it.each([true, false])("moves the links up and changes nothing else (held cards on: %s)", async (cards) => {
    const before = await render(false, false, cards), after = await render(true, false, cards);
    expect(at(after, BAND)).toBeLessThan(at(after, LIST));
    expect(at(after, LIST)).toBeLessThan(at(after, CARD));
    const list = (page: Node) => page.querySelector(`nav[${LIST}]`).toString();
    const inside = (page: Node) => page.querySelector(`nav[${LIST}]`).innerHTML;
    expect(inside(after)).toBe(inside(before));
    const rest = (page: Node) => page.toString().replace(list(page), "").replace(/<script[^]*?<\/script>/, "");
    expect(rest(after)).toBe(rest(before));
  });

  it("adds only a link to the blackmail card, in that card's own title, when Ben picks that version", async () => {
    const plain = await render(true, false), page = await render(true, true);
    const links = page.querySelectorAll(`nav[${LIST}] a`);
    expect(links[0].getAttribute("href")).toBe("#child-threatened");
    expect(words(links[0])).toBe(words(page.querySelector("#child-threatened h3")));
    expect(links.slice(1).map(String)).toEqual(plain.querySelectorAll(`nav[${LIST}] a`).map(String));
    expect(words(page.querySelector("#situations-title"))).toBe("Find your situation");
    expect(words(page.querySelector("#child-threatened"))).toBe(words(plain.querySelector("#child-threatened")));
  });

  it("never adds the blackmail link while the links are still below its card", async () => {
    expect((await render(false, true)).toString()).toBe((await render(false, false)).toString());
  });

  it("leads every link to a card on the page", async () => {
    const page = await render(true, true, true);
    for (const link of page.querySelectorAll(`nav[${LIST}] a`)) expect(page.querySelector(link.getAttribute("href")), link.toString()).toBeTruthy();
  });
});
