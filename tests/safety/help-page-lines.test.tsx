import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { helpPageLinesHeld, HELP_PAGE_LINES } from "../../lib/safety/help-page-lines";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

describe("corrected help lines after Astra's answers of 26 December", () => {
  it("come off hold only once Ben has approved every line", () => {
    if (!helpPageLinesHeld()) expect(unapproved(HELP_PAGE_LINES)).toEqual([]);
  });

  it("never show on the old pages, whichever way their own switch is set", async () => {
    for (const held of [true, false]) {
      vi.resetModules();
      vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
      vi.doMock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => held }));
      const pages = await Promise.all([import("../../app/emergency/page"), import("../../app/first-hour/page")]);
      const words = pages.map(({ default: Page }) => parsePage(renderToStaticMarkup(<Page />)).text.replace(/\s+/g, " ")).join(" ");
      // Two sentences the old page already shows, held here for Something's happened.
      const shown = HELP_PAGE_LINES.filter((line) => words.includes(line));
      expect(shown).toEqual(["From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost."]);
    }
    vi.doUnmock("../../lib/safety/help-pages-held"); vi.doUnmock("../../lib/safety/help-page-lines"); vi.resetModules();
  });

  /** Astra failed this shape again and again: it sent threats, and a crime happening now, to 101. */
  it("never gives 999 for immediate danger alone, with 101 for everything else", async () => {
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    for (const line of [...HELP_PAGE_LINES, ...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES]) {
      if (!/immediate danger/.test(line) || !/\b101\b/.test(line)) continue;
      expect(line).toContain("Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.");
    }
  });
});
