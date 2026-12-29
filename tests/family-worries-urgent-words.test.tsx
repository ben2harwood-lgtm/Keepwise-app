import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// What is worrying your family? (/library/tools/family-worries): the urgent answers rewritten after the outside check of
// 26 December, in one closed group. Closed, only lines that passed show.
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));
vi.mock("../lib/guard", () => ({ requireLibraryAccess: async () => undefined }));
vi.mock("../features/_shell", () => ({ getCapability: () => undefined }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

async function load(groups: string) {
  vi.resetModules();
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
  const { journeys } = await import("../app/library/tools/family-worries/journeys");
  const { WORDS, HELPLINES } = await import("../app/library/tools/family-worries/words");
  const Page = (await import("../app/library/tools/family-worries/page")).default;
  const html = renderToStaticMarkup(await Page()).replace(/&#x27;/g, "'");
  return { journeys, WORDS, HELPLINES, html };
}
/** The text a reader sees: tags removed, with a line break at each paragraph or list item. */
const visible = (html: string) => html.replace(/<\/?(?:p|li|div|h[1-6]|summary|section|details|ul|ol)\b[^>]*>/g, "\n").replace(/<[^>]+>/g, "");
/** A line as the page marks it up: each full UK number (not 999, 101 or 159) a link that dials it. */
const dialling = (line: string) => line.replace(/\b(0\d{2,3}(?: \d{2,4}){1,3}|116 123)\b/g, (n) => `<a href="tel:${n.replace(/ /g, "")}">${n}</a>`);
const choice = (journeys: Awaited<ReturnType<typeof load>>["journeys"], id: number, label: string) =>
  journeys.find((j) => j.id === id)!.choices.find((c) => c.label === label)!;
/** Signed by Ben for other pages, so they show while the group is closed. */
const SIGNED = ["violence", "screen", "landline"];
/** Each of these comes after the one before it. */
const inOrder = (text: string, lines: string[]) => {
  const at = lines.map((line) => text.indexOf(line));
  expect(at.every((n) => n >= 0), JSON.stringify(at)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

describe("closed", () => {
  it("shows none of the new words", async () => {
    const { WORDS, html } = await load("dashboard");
    for (const [key, line] of Object.entries(WORDS)) if (!SIGNED.includes(key)) expect(html).not.toContain(line);
  });
  it("shows none of the words that failed the outside check", async () => {
    for (const groups of ["", "worries-help"]) {
      const { html } = await load(groups);
      for (const failed of ["ages 13 and over", "If under 13", "UK police 101", "Was someone hurt or threatened",
        "For distress, use official support", "If money has gone, or someone", "report it to the police on 101", "never use a link from a message",
        "Leave unknown fees open", "Leave an uncertain opportunity open", "needs a pause and official guidance", "Report it to the platform first", "report controls first"])
        expect(html, failed).not.toContain(failed);
    }
  });
  it("still gives every urgent answer a link to help", async () => {
    const { journeys, WORDS } = await load("");
    expect(choice(journeys, 8, "I already acted").href).toBe("/emergency");
    for (const label of ["Lost phone or tablet", "Locked account or unfamiliar activity"])
      expect(choice(journeys, 17, label).href).toBe("/guides/hacked-account-or-lost-phone");
    // Every one starts with the 999 line Ben signed.
    for (const [id, label] of [[8, "I already acted"], [17, "Lost phone or tablet"], [17, "Locked account or unfamiliar activity"], [20, "I passed on a bullying post"], [20, "It may involve an intimate image"]] as const)
      expect(choice(journeys, id, label).action.startsWith(WORDS.violence), label).toBe(true);
  });
});

describe("open", () => {
  it("shows every new line", async () => {
    const { WORDS, HELPLINES, html } = await load("worries-help");
    for (const line of [...Object.entries(WORDS).filter(([key]) => key !== "screen").map(([, line]) => line), ...HELPLINES.split("\n")]) {
      // Word for word as the reader sees it (each full phone number dials, components/safety/Dial.tsx), and in the
      // markup with every full number as its own tel: link to that number.
      expect(visible(html), line).toContain(line);
      expect(html, line).toContain(dialling(line));
    }
    // The Northern Ireland line in full, with 028 9065 0222 dialling that number.
    expect(html).toContain('In Northern Ireland, Tesco Mobile and giffgaff customers should call <a href="tel:02890650222">028 9065 0222</a> instead of 101.');
  });
  it("puts 999 first wherever a crime or danger may be happening", async () => {
    const { journeys, WORDS } = await load("worries-help");
    expect(choice(journeys, 17, "Lost phone or tablet").action.startsWith(WORDS.theft)).toBe(true);
    for (const [id, label] of [[17, "Locked account or unfamiliar activity"], [20, "I passed on a bullying post"], [20, "It may involve an intimate image"]] as const)
      expect(choice(journeys, id, label).action.startsWith(WORDS.violence), label).toBe(true);
    expect(journeys.find((j) => j.id === 4)!.review.startsWith("Worried about your child? Call 999 now")).toBe(true);
  });
  it("calls the bank before the network for a lost phone", async () => {
    const { journeys, WORDS } = await load("worries-help");
    inOrder(choice(journeys, 17, "Lost phone or tablet").action, [WORDS.missing, WORDS.abuse, "mark the device as lost", WORDS.phoneBank, WORDS.sim, WORDS.secure, WORDS.theftReport, WORDS.map]);
  });
  it("warns about a partner or ex, with helplines, before the bank or any account change", async () => {
    const { journeys, WORDS, HELPLINES } = await load("worries-help");
    inOrder(choice(journeys, 17, "Locked account or unfamiliar activity").action, [WORDS.watched, HELPLINES, WORDS.accountBank, WORDS.recover]);
  });
  it("warns about the landline before the bank number and 159, and links to the scam card", async () => {
    const { journeys, WORDS, HELPLINES } = await load("worries-help");
    const scam = choice(journeys, 8, "I already acted");
    inOrder(scam.action, [WORDS.violence, WORDS.collector, WORDS.handOver, WORDS.alert, WORDS.afraid, HELPLINES, WORDS.hangUp, WORDS.landline, WORDS.scamBank, WORDS.scam101, WORDS.ni101, WORDS.scamNi]);
    expect(scam.href).toBe("/emergency#scam");
    expect(readFileSync("app/emergency/page.tsx", "utf8")).toContain('id="scam"');
  });
  it("tells a teenager not to pay for a job or move money, and to call the bank now if they have (B14 E14.138 to 142)", async () => {
    const { journeys, WORDS, HELPLINES } = await load("worries-help");
    expect(choice(journeys, 16, "First job").action).toBe(WORDS.job);
    expect(choice(journeys, 16, "Marketplace or sponsorship").action.startsWith(WORDS.mule)).toBe(true);
    const sent = choice(journeys, 16, "Details or money already sent");
    inOrder(sent.action, [WORDS.violence, WORDS.collector, WORDS.handOver, WORDS.alert, WORDS.afraid, HELPLINES, WORDS.hangUp, WORDS.landline, WORDS.scamBank, WORDS.password, WORDS.scam101, WORDS.ni101, WORDS.scamNi]);
    expect(sent.href).toBe("/emergency#scam");
    const closed = await load("");
    expect(choice(closed.journeys, 16, "Details or money already sent").action).toContain("Call your bank or card provider now");
    expect(choice(closed.journeys, 16, "Marketplace or sponsorship").action).toContain("Don’t send it. Tell your bank now.");
  });
  it("says it isn't for practice before any step, in each urgent answer", async () => {
    const { WORDS, html } = await load("worries-help");
    expect(html.split(WORDS.practising).length - 1).toBe(4);
    inOrder(html, [WORDS.practising, WORDS.hangUp]);
    inOrder(html.slice(html.indexOf('id="worry-17"')), [WORDS.practising, WORDS.theft]);
  });
});

describe("Someone threatens to share an intimate image (A18 F12)", () => {
  it("both answers lead to the emergency page's blackmail help, under its approved link words", async () => {
    const { journeys } = await load("");
    for (const label of ["It happened to me", "I want help for someone else"]) {
      const answer = choice(journeys, 19, label);
      expect(answer.href).toBe("/emergency#child-threatened");
      expect(answer.next).toBe("Go straight to help with threats and blackmail.");
    }
    // The blackmail card carries the anchor, and still lists CEOP.
    const card = readFileSync("app/emergency/page.tsx", "utf8").split('id="child-threatened"')[1].split("</article>")[0];
    expect(card).toContain("https://www.ceop.police.uk/ceop-reporting/");
    expect(card).toContain("101");
    expect(card).toContain("report-remove");
  });
});
