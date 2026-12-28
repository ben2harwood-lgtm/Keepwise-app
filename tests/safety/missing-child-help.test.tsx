import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These tests describe the page before the rebuilt help. tests/safety/help-pages.test.tsx checks the page that replaces it, so this one stays pinned until the old page is deleted. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
/** The real switch. Once it is off, only the rebuilt pages show, and help-pages.test.tsx wants an approval for every line on them. */
const rebuilt = async () => !(await vi.importActual<typeof import("../../lib/safety/help-pages-held")>("../../lib/safety/help-pages-held")).helpPagesHeld();

type Help = typeof import("../../lib/safety/missing-child-help");
type Link = { getAttribute(name: string): string };
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/missing-child-help", async (original) => ({ ...(await original<Help>()), missingChildHelpHeld: () => held }));
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<EmergencyPage />));
};
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
afterEach(() => { vi.doUnmock("../../lib/safety/missing-child-help"); vi.resetModules(); });

describe("help for a missing child", () => {
  it("comes off hold only once Ben has approved every line", async () => {
    const { missingChildHelpHeld, MISSING_CHILD_HELP_LINES } = await import("../../lib/safety/missing-child-help");
    if (missingChildHelpHeld() || await rebuilt()) return;
    expect(unapproved(MISSING_CHILD_HELP_LINES)).toEqual([]);
  });

  it("keeps the words sent for the outside check", async () => {
    const { MISSING_CHILD_HELP_LINES } = await import("../../lib/safety/missing-child-help");
    expect(MISSING_CHILD_HELP_LINES).toMatchInlineSnapshot(`
      [
        "You think your child is missing",
        "Call 999 now if they're a young child, may be in danger, might hurt themselves, could easily come to harm, or may be with someone they only know online. If you're not sure whether they're in danger, call 999.",
        "For a young child, call 999 first. Then check small spaces nearby.",
        "If you're sure none of that applies, quickly try calling your child, check messages, and contact friends and family. If they're still missing, call the police on 101 now. Don't wait until you've finished searching. If you become worried that they're in danger, call 999 straight away.",
        "You don't have to wait 24 hours to report a child missing.",
      ]
    `);
  });

  it("shows nothing while it is held", async () => {
    const { MISSING_CHILD_HELP_LINES } = await import("../../lib/safety/missing-child-help");
    const held = await load(true);
    expect(held.querySelector("#missing")).toBeFalsy();
    for (const line of MISSING_CHILD_HELP_LINES) expect(text(held)).not.toContain(line);
  });

  it("comes first in the list and the cards, with 999 before anything else", async () => {
    const page = await load(false);
    const { MISSING_CHILD_HELP: H, MISSING_CHILD_HELP_LINES } = await import("../../lib/safety/missing-child-help");
    const card = page.querySelector("#missing");
    expect([H.TITLE, ...card.querySelectorAll("p").map(text)]).toEqual(MISSING_CHILD_HELP_LINES);
    expect(card.querySelectorAll("a").map((a: Link) => a.getAttribute("href"))).toEqual(["tel:999", "tel:999", "tel:999", "tel:101", "tel:999"]);
    expect(page.querySelector("nav[aria-labelledby=situations-title] a").getAttribute("href")).toBe("#missing");
    expect(text(page.querySelector('nav a[href="#missing"]'))).toBe(H.TITLE);
    expect(page.querySelectorAll(".two-card-grid article")[0].getAttribute("id")).toBe("missing");
    // The top of the page leads to it, whether or not the longer line there is approved yet.
    expect(page.querySelector('.page-hero a[href="#missing"]')).toBeTruthy();
  });
});
