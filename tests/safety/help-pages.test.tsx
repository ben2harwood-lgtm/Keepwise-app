import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { HOLDS, offlineEmergencyDestination, offlineEmergencyFile, offlineEmergencyPage } from "../../scripts/build-offline-emergency.mjs";
import { EMERGENCY_CARDS, EMERGENCY_PAGE, FIRST_HOUR_PAGE, HELP, HELP_PAGES_KEPT_LINES, HELP_PAGES_LINES, helpPagesHeld, NO_VOICE_HELP, ONLINE_HARMS_PAGE, SPECIALIST_LINES, plain } from "../../lib/safety/help-pages";
import { urgentLine } from "../../lib/safety/line-fixes";

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const hrefs = (node: Node): [string, string][] => node.querySelectorAll("a").map((a: Node) => [text(a), a.getAttribute("href")]);
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => held }));
  const { default: Emergency } = await import("../../app/emergency/page");
  const { default: FirstHour } = await import("../../app/first-hour/page");
  const { default: OnlineHarms } = await import("../../app/topics/online-harms/page");
  const read = (page: React.ReactElement) => parsePage(renderToStaticMarkup(page));
  return { emergency: read(<Emergency />), firstHour: read(<FirstHour />), harms: read(<OnlineHarms />) };
};
afterEach(() => { vi.doUnmock("../../lib/safety/help-pages-held"); vi.resetModules(); });
/** Every line is there, in the order given. */
const inOrder = (words: string, lines: readonly string[]) => {
  let from = 0;
  for (const line of lines) {
    const at = words.indexOf(line, from);
    expect(at, line).toBeGreaterThan(-1);
    from = at + line.length;
  }
};

describe("the help pages after the joined safeguarding check", () => {
  it("come off hold only once Ben has approved every line", () => {
    if (!helpPagesHeld()) expect(unapproved([...HELP_PAGES_LINES, ...HELP_PAGES_KEPT_LINES()])).toEqual([]);
  });

  it("need an approval for every line of every card, wherever its words are written", () => {
    const checked = new Set([...HELP_PAGES_LINES, ...HELP_PAGES_KEPT_LINES()]);
    for (const { title, blocks } of EMERGENCY_CARDS()) for (const line of [title, ...blocks.map(plain)]) expect(checked).toContain(line);
    for (const service of ["0808 808 8000", "0808 800 5000", "0345 6000 459", "help@nspcc.org.uk"]) expect([...checked].some((line) => line.includes(service)), service).toBe(true);
  });

  it("reach the apps only when all five switches are off, and stop at any mixture", () => {
    for (let mix = 0; mix < 2 ** HOLDS.length; mix++) {
      const held = HOLDS.map((_, i) => Boolean(mix & (1 << i)));
      if (mix === 0) expect(offlineEmergencyDestination(held)).toBe("mobile/www/emergency.html");
      else if (held.every(Boolean)) expect(offlineEmergencyDestination(held)).toBe("mobile/held/emergency.html");
      else expect(() => offlineEmergencyDestination(held), String(held)).toThrow();
    }
    expect(HOLDS).toHaveLength(5);
  });

  it("say in the register that the owner, not a specialist, reviews the lines Astra wanted a specialist for", () => {
    for (const line of Object.values(SPECIALIST_LINES)) {
      const claim = claims.find((one) => one.wording === line);
      expect(claim?.evidence, line).toContain("never as an independent or professional one");
    }
  });

  it("show nothing new while they are held", async () => {
    const pages = await load(true);
    const live = Object.values(pages).map(text).join(" ");
    // Words the pages already show, kept as they are.
    const reused = [EMERGENCY_PAGE.NOT_FAULT, EMERGENCY_PAGE.PLATFORM_KINDS, EMERGENCY_PAGE.SCHOOL_KINDS, EMERGENCY_PAGE.SAMARITANS, FIRST_HOUR_PAGE.ASK];
    // A heading or link of a few words can be inside an older sentence.
    expect(HELP_PAGES_LINES.filter((line) => line.length > 45 && live.includes(line) && !reused.includes(line as never))).toEqual([]);
    expect(pages.emergency.querySelector("#no-voice")).toBeFalsy();
  });

  it("show every line once they are on", async () => {
    const pages = await load(false);
    const shown = Object.values(pages).map(text).join(" ");
    // The short steps' first sentence is their heading, so it's apart from the rest.
    expect(HELP_PAGES_LINES.filter((line) => line !== FIRST_HOUR_PAGE.SHORT && !shown.includes(line))).toEqual([]);
    inOrder(text(pages.firstHour.querySelector("#easy-read")), FIRST_HOUR_PAGE.SHORT.split(/(?<=scam\.) /));
  });

  it("list every situation before the first card, blackmail first", async () => {
    const { emergency } = await load(false);
    expect(text(emergency.querySelector(".emergency-band"))).toBe(HELP.THRESHOLD);
    const cards = emergency.querySelectorAll("article.emergency-card").map((card: Node) => card.getAttribute("id"));
    expect(cards.slice(0, 2)).toEqual(["no-voice", "child-threatened"]);
    expect(emergency.querySelectorAll('nav[aria-labelledby="situations-title"] a').map((a: Node) => a.getAttribute("href").slice(1))).toEqual(cards.slice(1));
    inOrder(text(emergency), [HELP.THRESHOLD, "Can't speak or hear?", EMERGENCY_PAGE.TITLE, EMERGENCY_PAGE.SITUATIONS, NO_VOICE_HELP.TITLE]);
  });

  it("put 999, then the way to call without speaking, before anything else in each card", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain);
      if (id === "no-voice") continue;
      const first = words.findIndex((line) => /\b999\b/.test(line));
      expect(first, id).toBeLessThanOrEqual(id === "platform" ? 1 : 0);
      expect(words[first + 1], id).toBe(HELP.NO_VOICE);
      const slower = words.findIndex((line) => /\b(101|111|116 123|0800 1111)\b/.test(line) && !/\b999\b/.test(line));
      if (slower > -1) expect(slower, id).toBeGreaterThan(first);
    }
  });

  it("give the picture rule before any question about a picture, a report or a removal service", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain);
      const about = words.findIndex((line) => [EMERGENCY_PAGE.UNSURE, EMERGENCY_PAGE.ORDINARY, EMERGENCY_PAGE.REMOVAL, EMERGENCY_PAGE.IWF, HELP.PICTURE, HELP.OTHER_BULLYING].includes(line as never));
      if (about > -1) expect(words.indexOf(HELP.PICTURE_RULE), id).toBeGreaterThan(-1);
      if (about > -1) expect(words.indexOf(HELP.PICTURE_RULE), id).toBeLessThan(about);
    }
  });

  it("give the Northern Ireland number for networks that can't reach 101 in every card that says to call it", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain).join(" ");
      if (/(?<!18001 )\b101\b/.test(words)) expect(words, id).toContain("028 9065 0222");
    }
  });

  it("say what the private help numbers are for, because every warning about a feared person leads there", () => {
    const card = EMERGENCY_CARDS().find(({ id }) => id === "support-options")!.blocks.map(plain);
    expect(card.slice(0, 3)).toEqual([HELP.THRESHOLD, HELP.NO_VOICE, EMERGENCY_PAGE.AFRAID]);
    expect(card[3]).toContain("0808 2000 247");
  });

  it("never ask anyone to keep a picture, a chat or a screenshot as evidence", async () => {
    for (const page of Object.values(await load(false))) {
      expect(text(page)).not.toMatch(/screenshot the|keep (?:the|your|any) (?:chat|messages|emails|evidence)|delete the chat|before you block/i);
    }
  });

  it("ask about the school's own staff, and someone feared at home, before telling either", async () => {
    const { emergency } = await load(false);
    inOrder(text(emergency.querySelector("#image-shared")), [EMERGENCY_PAGE.HOME, HELP.PICTURE_RULE, HELP.STAFF, EMERGENCY_PAGE.ORDINARY, EMERGENCY_PAGE.PICTURE_POLICE, EMERGENCY_PAGE.PUPILS]);
    inOrder(text(emergency.querySelector("#bullying")), [HELP.STAFF, EMERGENCY_PAGE.BULLYING_TEACHER]);
    inOrder(text(emergency.querySelector("#school")), [EMERGENCY_PAGE.SCHOOL_POLICE, EMERGENCY_PAGE.SCHOOL_STAFF, EMERGENCY_PAGE.SCHOOL_HEAD, EMERGENCY_PAGE.SCHOOL_PUPILS]);
  });

  it("ask about someone feared before the platform card says to call or report", () => {
    const words = EMERGENCY_CARDS().find(({ id }) => id === "platform")!.blocks.map(plain);
    const fear = words.indexOf(EMERGENCY_PAGE.PLATFORM_FEAR);
    expect(fear).toBeGreaterThan(words.indexOf(HELP.THRESHOLD));
    for (const later of [EMERGENCY_PAGE.PLATFORM_POLICE, HELP.POLICE_101, EMERGENCY_PAGE.IWF, EMERGENCY_PAGE.PLATFORM_OTHER]) expect(words.indexOf(later), later).toBeGreaterThan(fear);
  });

  it("warn about a collector, then someone feared, then the screen and the landline, before the bank", async () => {
    const { emergency, firstHour } = await load(false);
    const order = [HELP.COLLECTOR, HELP.PRIVATE, HELP.HANG_UP, HELP.SCREEN, HELP.LANDLINE];
    inOrder(text(emergency.querySelector("#scam")), [...order, EMERGENCY_PAGE.BANK]);
    inOrder(text(firstHour.querySelector("main")), [...order, FIRST_HOUR_PAGE.CALL]);
    inOrder(text(firstHour.querySelector("#easy-read")), [...order, FIRST_HOUR_PAGE.CALL]);
    for (const id of ["stop", "bank", "secure"]) expect(text(firstHour.querySelector(`#${id}`)), id).toContain(HELP.PRIVATE);
  });

  it("send every link somewhere that exists, and dial only numbers that should be dialled", async () => {
    const { emergency, firstHour, harms } = await load(false);
    for (const page of [emergency, firstHour, harms]) for (const [words, to] of hrefs(page)) {
      expect(to, words).toBeTruthy();
      const id = to.startsWith("#") ? to.slice(1) : null;
      if (id) expect(page.querySelector(`[id="${id}"]`), `${words}: ${to}`).toBeTruthy();
      if (to.startsWith("/emergency#")) expect(emergency.querySelector(`[id="${to.split("#")[1]}"]`), `${words}: ${to}`).toBeTruthy();
      if (to.startsWith("/first-hour#")) expect(firstHour.querySelector(`[id="${to.split("#")[1]}"]`), `${words}: ${to}`).toBeTruthy();
      if (/^(?:tel|sms):/.test(to)) expect(to.slice(4), words).toBe(words.replace(/ /g, ""));
      expect(to).not.toMatch(/^tel:(?:159|55|7726|1800[01].*)$/);
    }
    // Someone who can't make a voice call is never sent to one.
    const quiet = emergency.querySelector("#no-voice");
    const dials = quiet.querySelectorAll("p").filter((p: Node) => /BSL|Tap 999|text 999/.test(text(p))).flatMap((p: Node) => hrefs(p).map(([, to]) => to));
    expect(dials).toEqual(["https://999bsl.co.uk/"]);
  });

  it("tell a child on the online harms page who to go to, straight after the picture rule", async () => {
    const { harms } = await load(false);
    inOrder(text(harms.querySelector("main section")), [urgentLine(), HELP.NO_VOICE, HELP.CHECKED, HELP.PICTURE_RULE, ONLINE_HARMS_PAGE.TELL]);
    expect(hrefs(harms.querySelector("main section")).slice(-2)).toEqual([["Get help now", "/emergency"], ["Grooming, secret chats or pressure to meet", "/emergency#grooming"]]);
  });

  it("keep the apps' offline copy built from the same words", async () => {
    const file = readFileSync(await offlineEmergencyFile(), "utf8");
    expect(file, "Run node scripts/build-offline-emergency.mjs").toBe(await offlineEmergencyPage());
    const offline = parsePage(file);
    const cards = offline.querySelectorAll("section.card");
    expect(cards.map((card: Node) => text(card.querySelector("h2")))).toEqual(EMERGENCY_CARDS().map((card) => card.title));
    // Only a paragraph that opens another page of the website is missing, because the apps don't hold those pages.
    const missing = EMERGENCY_CARDS().flatMap((card, i) => card.blocks.map(plain).filter((line) => !text(cards[i]).includes(line)));
    expect(missing).toEqual(["Cyberbullying: what to do first", "What to do in the first hour after a scam"]);
  });
});
