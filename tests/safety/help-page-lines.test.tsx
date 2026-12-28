import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These tests describe the page before the rebuilt help. tests/safety/help-pages.test.tsx checks the page that replaces it, so this one stays pinned until the old page is deleted. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
/** The real switch. Once it is off, only the rebuilt pages show, and help-pages.test.tsx wants an approval for every line on them. */
const rebuilt = async () => !(await vi.importActual<typeof import("../../lib/safety/help-pages-held")>("../../lib/safety/help-pages-held")).helpPagesHeld();

type Node = ReturnType<typeof parsePage>;
const CARDS = [["missing-child-help", "missingChildHelpHeld"], ["picture-help", "pictureHelpHeld"], ["home-abuse-help", "homeAbuseHelpHeld"]];
/** Both help pages with the corrections held or on. The other held cards go with them, as they will on the day. */
const load = async (held: boolean) => {
  vi.resetModules();
  for (const [file, hold] of [["help-page-lines", "helpPageLinesHeld"], ...CARDS]) {
    vi.doMock(`../../lib/safety/${file}`, async (original) => ({ ...(await original<object>()), [hold]: () => held }));
  }
  const { default: Emergency } = await import("../../app/emergency/page");
  const { default: FirstHour } = await import("../../app/first-hour/page");
  return { emergency: parsePage(renderToStaticMarkup(<Emergency />)), firstHour: parsePage(renderToStaticMarkup(<FirstHour />)) };
};
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
/** Every line is there, in the order given. */
const inOrder = (words: string, lines: readonly string[]) => {
  const at = lines.map((line) => words.indexOf(line));
  expect(at, lines.join(" / ")).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
};
afterEach(() => {
  for (const file of ["help-page-lines", ...CARDS.map(([name]) => name)]) vi.doUnmock(`../../lib/safety/${file}`);
  vi.resetModules();
});

describe("corrections to /emergency and /first-hour after Astra's answers of 26 December", () => {
  it("come off hold only once Ben has approved every line", async () => {
    const { helpPageLinesHeld, HELP_PAGE_LINES } = await import("../../lib/safety/help-page-lines");
    if (helpPageLinesHeld() || await rebuilt()) return;
    expect(unapproved(HELP_PAGE_LINES)).toEqual([]);
  });

  it("show nothing new while they are held", async () => {
    const { emergency, firstHour } = await load(true);
    const { HELP_PAGE_LINES } = await import("../../lib/safety/help-page-lines");
    // One line joins two that the page already shows, with only their order changed.
    const shown = HELP_PAGE_LINES.filter((line) => `${text(emergency)} ${text(firstHour)}`.includes(line));
    expect(shown).toEqual(["From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost."]);
    expect(emergency.querySelector("#hurt")).toBeFalsy();
  });

  it("all reach their own page once they are on", async () => {
    const { emergency, firstHour } = await load(false);
    const { EMERGENCY_LINES, HURT_CHILD_HELP, FIRST_HOUR_LINES } = await import("../../lib/safety/help-page-lines");
    for (const line of [...Object.values(EMERGENCY_LINES), ...Object.values(HURT_CHILD_HELP)]) expect(text(emergency)).toContain(line);
    for (const line of Object.values(FIRST_HOUR_LINES)) expect(text(firstHour)).toContain(line);
    // The lines they replace are gone.
    for (const old of ["Before you block them", "If anyone has harmed themselves or might", "Your email can reset everything else"]) {
      expect(`${text(emergency)} ${text(firstHour)}`).not.toContain(old);
    }
  });

  it("put the first thing to do first", async () => {
    const { emergency, firstHour } = await load(false);
    const { EMERGENCY_LINES: E, HURT_CHILD_HELP: H, FIRST_HOUR_LINES: F } = await import("../../lib/safety/help-page-lines");
    const { urgentLine } = await import("../../lib/safety/line-fixes");
    expect(text(emergency.querySelector(".emergency-band"))).toBe(urgentLine());
    inOrder(text(emergency.querySelector("#sextortion")), [E.WHO, urgentLine(), E.SUPPORT, E.STOP, E.PAID, E.PROOF, "police on 101 now", E.IMG_WARNING, E.TELL_ADULT, E.OWN_COPY]);
    inOrder(text(emergency.querySelector("#grooming")), [E.GROOMING_NOW, E.ARE_YOU_THE_CHILD, E.GROOMING_POLICE, "report to CEOP"]);
    inOrder(text(emergency.querySelector("#scam")), [E.STILL_HAPPENING, E.SCAM_STOP, E.WATCHED, E.ABUSE_LINES, E.SCAM_SCREEN, "wait at least 10 to 15 minutes", "Call your bank", "Report Fraud", E.NI_POLICE]);
    inOrder(text(emergency.querySelector("#platform")), [E.HARM_FIRST, E.HARM_OTHER]);
    inOrder(text(emergency.querySelector("#worried")), [E.NIGHT, "0808 800 5000", "Email sent outside those hours will not be received."]);
    inOrder(text(emergency.querySelector("#hurt")), [H.EMERGENCY, E.ARE_YOU_THE_CHILD, H.OTHERWISE, H.CHILD]);
    // Whoever may be involved comes before telling the school.
    inOrder(text(emergency.querySelector("#school")), [E.SCHOOL_POLICE, "If someone who works at the school may be involved", "telling the school's safeguarding"]);
    inOrder(text(emergency.querySelector("#image-shared")), ["If someone who works at the school may be involved", "telling the school's safeguarding"]);
    // A bank's number, or 159, never comes before the warning about the landline, in the page or its easy-read version.
    inOrder(text(firstHour.querySelector("#stop")), [F.STILL_HAPPENING, "Hang up", F.WATCHED, F.ABUSE_LINES, F.SCREEN]);
    inOrder(text(firstHour.querySelector("#bank")), ["wait at least 10 to 15 minutes", "Call your bank on the number"]);
    inOrder(text(firstHour.querySelector("#easy-read")), [F.EASY_COLLECT, F.EASY_WATCHED, F.ABUSE_LINES, F.EASY_DISCONNECT, "wait at least 10 to 15 minutes", "Call your bank on the number", "remove it", F.EASY_NI, F.EASY_7726, F.EASY_LOW, "Samaritans"]);
    inOrder(text(firstHour.querySelector("#secure")), [F.WATCHED, "If you gave away a password", F.EMAIL_FIRST]);
    // A missing phone may belong to someone whose partner is watching it: the question comes before locking it or calling the bank.
    expect(text(firstHour)).toContain(`${F.THEFT}${F.WATCHED}${F.LOCK} ${F.PHONE_BANK}`);
    expect(text(firstHour.querySelector("#family-title"))).toBe(`Step 7: ${F.TELL_TITLE}`);
    inOrder(text(firstHour), [F.HACKED_WATCHED, F.HACKED, F.THEFT, F.LOCK, F.PHONE_BANK, F.PHONE_CODES, F.SIM, F.THEFT_REPORT]);
  });

  it("dial the number shown, and lead every card link to a card", async () => {
    const { emergency, firstHour } = await load(false);
    for (const page of [emergency, firstHour]) {
      for (const link of page.querySelectorAll('a[href^="tel:"]')) expect(link.getAttribute("href")).toBe(`tel:${text(link).replace(/ /g, "")}`);
      expect(page.querySelector('a[href="tel:159"]')).toBeFalsy();
      for (const link of page.querySelectorAll('main a[href^="#"]')) expect(page.querySelector(link.getAttribute("href")), link.toString()).toBeTruthy();
    }
    for (const id of ["bullying", "platform"]) expect(emergency.querySelector(`#grooming a[href="#${id}"]`)).toBeTruthy();
    // tests/free-tools/crisis-route.test.tsx keeps this word off the blackmail card. The same goes for the lines added to it.
    expect(text(emergency.querySelector("#sextortion"))).not.toMatch(/\bsafe\b/i);
  });

  it("are the words in the shared list of corrections", () => {
    // One source: the pages may not carry their own copy of a corrected line.
    const pages = readFileSync("app/emergency/page.tsx", "utf8") + readFileSync("app/first-hour/page.tsx", "utf8");
    expect(pages).not.toContain("028 9065 0222 instead");
  });

  /** Astra failed this shape again and again: it sent threats, and a crime happening now, to 101. */
  it("never gives 999 for immediate danger alone, with 101 for everything else", async () => {
    const { HELP_PAGE_LINES } = await import("../../lib/safety/help-page-lines");
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    for (const line of [...HELP_PAGE_LINES, ...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES]) {
      if (!/immediate danger/.test(line) || !/\b101\b/.test(line)) continue;
      expect(line).toContain("Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.");
    }
  });
});
