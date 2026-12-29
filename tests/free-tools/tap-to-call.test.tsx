import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import { helpPagesHeld } from "../../lib/safety/help-pages";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

const pages = {
  "/emergency": parsePage(renderToStaticMarkup(<EmergencyPage />)),
  "/first-hour": parsePage(renderToStaticMarkup(<FirstHourPage />)),
};
type Node = (typeof pages)["/emergency"];
/** The page without its links to sources and "last checked" dates. */
const advice = (page: Node) => {
  const main = parsePage(page.toString());
  for (const node of main.querySelectorAll('footer, [aria-labelledby="sources"]') as Node[]) node.remove();
  return main;
};
const text = (node: Node) => node.text.replace(/\s+/g, " ").trim();

/** Every number the two pages may dial, checked against each service's own page. A new one needs the same check. */
const CALL = ["999", "101", "111", "159", "116 123", "0300 123 2040", "0345 6000 459", "0800 1111", "0808 800 5000", "0808 808 8000",
  // The abuse at home card, held in lib/safety/home-abuse-help.ts.
  "0808 2000 247", "0808 168 9111", "0800 027 1234", "0808 80 10 800", "0808 802 1414", "0808 801 0327",
  // The corrections held in lib/safety/help-page-lines.ts: 101 in Northern Ireland from two networks, and social work there at night.
  "028 9065 0222", "0800 197 9995",
  // Police Scotland from the rest of the UK: scotland.police.uk/contact-us/non-emergencies, checked 27 December 2026.
  "0300 426 0101",
  // The Forced Marriage Unit, in and out of office hours, on the rebuilt page: gov.uk/stop-forced-marriage, checked 28 December 2026.
  "020 7008 0151", "020 7008 5000"];

/** Which service owns which number, and the pages that must show them side by side. */
const SERVICES = [
  ["Samaritans", "116 123", ["/emergency", "/first-hour"]],
  // The rebuilt /first-hour gives it too, beside the warning about a checked device.
  ["Childline", "0800 1111", helpPagesHeld() ? ["/emergency"] : ["/emergency", "/first-hour"]],
  ["NSPCC Helpline", "0808 800 5000", ["/emergency"]],
  ["Lifeline", "0808 808 8000", ["/emergency"]],
  ["Shout", "85258", ["/emergency"]],
  ["Revenge Porn Helpline", "0345 6000 459", ["/emergency", "/first-hour"]],
  ["Report Fraud", "0300 123 2040", ["/emergency", "/first-hour"]],
  ["Police Scotland", "101", ["/emergency", "/first-hour"]],
] as const;

describe("Shout", () => {
  it("can be texted from /emergency", () => {
    expect(pages["/emergency"].querySelectorAll('a[href="sms:85258"]').length).toBe(1);
  });
});

describe.each(Object.entries(pages))("%s phone numbers", (route, page) => {
  const links = page.querySelectorAll('a[href^="tel:"]') as Node[];

  it("dials exactly the number shown, and only numbers that take calls", () => {
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(CALL).toContain(text(link));
      expect(link.getAttribute("href")).toBe(`tel:${text(link).replace(/ /g, "")}`);
    }
  });

  it("puts each service's own number beside its name", () => {
    const words = text(advice(page));
    // Only phone numbers count, so ages, opening times and dates near a name are skipped.
    const anyNumber = `(?<!\\d)(?:${[...CALL, "85258"].join("|")})(?!\\d)`;
    for (const [service, number, routes] of SERVICES) {
      const beside = [...words.matchAll(new RegExp(`${service}.{0,45}?(${anyNumber})`, "g"))].map((match) => match[1]);
      expect([...new Set(beside)], service).toEqual((routes as readonly string[]).includes(route) ? [number] : []);
    }
  });

  it("opens a text, never a call, for a number that takes texts", () => {
    for (const link of page.querySelectorAll("a") as Node[]) {
      if (/\b(85258|7726)\b/.test(text(link))) expect(link.getAttribute("href")).toBe("sms:85258");
    }
  });

  it("leaves no call number as plain text", () => {
    const main = advice(page);
    for (const node of main.querySelectorAll("a") as Node[]) node.remove();
    // One line on the abuse at home card is for people who can't make a voice call, so its numbers aren't links on purpose.
    for (const node of main.querySelectorAll("#more-help p") as Node[]) if (/^(Deaf,|If you've set up Relay UK|Only text 999|Registering to text 999)/.test(text(node))) node.remove();
    // 159 is plain text on purpose: see app/first-hour/numbers.tsx.
    expect(page.querySelector('a[href="tel:159"]')).toBeFalsy();
    // On the rebuilt pages these are plain words on purpose: 101 where another number replaces it or the reader enters it in the Relay UK app, the textphone number, and 999
    // where the reader texts it or taps it in another app. A call link there would start a call they can't make.
    const words = helpPagesHeld() ? text(main) : text(main).replace(/(?:instead of |18001 |app, enter )101\b|\b(?:text |Tap )999\b|\b999 BSL\b/g, "");
    const left = words.match(/\b(999|101|111|116 123|0[38]\d\d(?: \d{3,4}){1,2})\b/g) ?? [];
    expect(left).toEqual([]);
  });
});
