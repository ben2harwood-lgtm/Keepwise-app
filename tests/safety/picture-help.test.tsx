import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { HELP_ROWS, OFFICIAL_HELP_LINE } from "../../lib/household/help-rows";
import { getGuide } from "../../lib/guides";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Help = typeof import("../../lib/safety/picture-help");
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/picture-help", async (original) => {
    const real = await original<Help>();
    return { ...real, pictureHelpHeld: () => held };
  });
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<EmergencyPage />));
};
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
afterEach(() => { vi.doUnmock("../../lib/safety/picture-help"); vi.resetModules(); });

describe("help for a shared picture, and for bullying", () => {
  it("comes off hold only once Ben has approved every line", async () => {
    const { pictureHelpHeld, PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    if (pictureHelpHeld()) return;
    const approved = claims.filter((c) => c.status === "approved" && c.approvedBy === "Ben").map((c) => c.wording);
    expect([...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES].filter((line) => !approved.includes(line))).toEqual([]);
  });

  it("shows nothing new while it is held", async () => {
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    const held = await load(true);
    const page = text(held);
    expect(held.querySelector("#bullying")).toBeFalsy();
    for (const line of [...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES]) expect(page).not.toContain(line);
  });

  it("says who to tell, on the image card, once it is on", async () => {
    const card = (await load(false)).querySelector("#image-shared");
    const { PICTURE_HELP_LINES } = await import("../../lib/safety/picture-help");
    const words = text(card);
    for (const line of PICTURE_HELP_LINES) expect(words).toContain(line);
    // Threats, an adult or an under-13 mean the police now, so that comes before the school.
    expect(words.indexOf("Call the police on 101 now")).toBeLessThan(words.indexOf("If other children are sharing it"));
    // The warning stays ahead of everything new, and Report Remove is introduced before its limits.
    expect(words.indexOf("Do not save, screenshot")).toBeLessThan(words.indexOf("Call the police on 101 now"));
    expect(words.indexOf("can help under-18s remove")).toBeLessThan(words.indexOf("Report Remove can't delete"));
    expect(card.querySelectorAll('a[href^="tel:"]').map((a: { getAttribute(name: string): string }) => a.getAttribute("href")))
      .toEqual(["tel:101", "tel:999", "tel:08001111"]);
    expect(card.querySelector('a[href="/guides/cyberbullying"]')).toBeTruthy();
    expect(getGuide("cyberbullying")).toBeTruthy();
  });

  it("gives bullying its own card, with danger and the police before anything else", async () => {
    const page = await load(false);
    const { BULLYING_HELP: B, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    const all = text(page);
    for (const line of BULLYING_HELP_LINES) expect(all).toContain(line);

    const card = page.querySelector("#bullying");
    const words = text(card);
    const order = [B.DANGER, B.SELF_HARM.ask, B.POLICE.lead, B.BLACKMAIL.ask, B.ADULT, B.CHILD, B.SEXUAL.ask, B.RECORD, B.SCHOOL].map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const hrefs = card.querySelectorAll("a").map((a: { getAttribute(name: string): string }) => a.getAttribute("href"));
    expect(hrefs).toEqual(["tel:999", "#distress", "tel:101", "#child-threatened", "tel:101", "#image-shared", "tel:08001111", "tel:08088005000", "/guides/cyberbullying"]);
    for (const href of hrefs.filter((h: string) => h.startsWith("#"))) expect(page.querySelector(href)).toBeTruthy();
    expect(getGuide("cyberbullying")!.title).toBe(B.GUIDE);

    // The list opens both cards, and no other card still sends bullying to the wrong place.
    expect(page.querySelector('nav a[href="#bullying"]')).toBeTruthy();
    expect(text(page.querySelector('nav a[href="#image-shared"]'))).toBe(B.PICTURE_ENTRY);
    expect(all).not.toContain("Bullying, fake accounts, or harmful material.");
    expect(all).not.toContain("For those, use the harmful content card below.");
    expect(all).not.toContain("image-sharing among classmates, bullying.");
  });

  it("sends each dashboard row to a real place, and names only the claim that holds its words", async () => {
    expect((await load(false)).querySelector("#image-shared")).toBeTruthy();
    expect(HELP_ROWS.map((row) => row.href)).toEqual(["/emergency#image-shared", "/guides/cyberbullying"]);
    expect(getGuide("cyberbullying")!.title).toBe(HELP_ROWS[1].title);
    for (const { claimId, words } of [...HELP_ROWS.map((row) => ({ claimId: row.claimId, words: row.title })), { claimId: OFFICIAL_HELP_LINE.claimId, words: OFFICIAL_HELP_LINE.text }]) {
      if (claimId) expect(claims.find((c) => c.id === claimId)).toMatchObject({ wording: words, status: "approved", approvedBy: "Ben" });
    }
  });
});
