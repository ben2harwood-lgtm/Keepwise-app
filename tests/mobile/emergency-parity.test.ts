import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import { pictureHelpHeld } from "../../lib/safety/picture-help";
import { helpPageLinesHeld } from "../../lib/safety/help-page-lines";
import { missingChildHelpHeld } from "../../lib/safety/missing-child-help";
import { watchedDeviceHeld } from "../../lib/safety/watched-device";
import { EMERGENCY_CARDS, EMERGENCY_PAGE, HELP, helpPagesHeld, REPORT } from "../../lib/safety/help-pages";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** The website's page with the picture and bullying help, the missing child help, the corrections and the watched device warning, held or on. */
async function website(held: boolean, missingHeld: boolean, linesHeld: boolean, warningHeld: boolean) {
  vi.resetModules();
  vi.doMock("../../lib/safety/watched-device", async (original) => ({
    ...(await original<typeof import("../../lib/safety/watched-device")>()), watchedDeviceHeld: () => warningHeld,
  }));
  vi.doMock("../../lib/safety/help-page-lines", async (original) => ({
    ...(await original<typeof import("../../lib/safety/help-page-lines")>()), helpPageLinesHeld: () => linesHeld,
  }));
  vi.doMock("../../lib/safety/picture-help", async (original) => ({
    ...(await original<typeof import("../../lib/safety/picture-help")>()), pictureHelpHeld: () => held,
  }));
  vi.doMock("../../lib/safety/missing-child-help", async (original) => ({
    ...(await original<typeof import("../../lib/safety/missing-child-help")>()), missingChildHelpHeld: () => missingHeld,
  }));
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(EmergencyPage()));
}
afterAll(() => { vi.doUnmock("../../lib/safety/watched-device"); vi.doUnmock("../../lib/safety/help-page-lines"); vi.doUnmock("../../lib/safety/picture-help"); vi.doUnmock("../../lib/safety/missing-child-help"); vi.resetModules(); });

/** The website's real page, whichever that is: the hold isn't mocked here. */
const rebuilt = !helpPagesHeld();
const shipped = "mobile/www/emergency.html";
const versions = [
  { name: "the page in the apps", file: shipped, web: await website(pictureHelpHeld(), missingChildHelpHeld(), helpPageLinesHeld(), watchedDeviceHeld()), count: rebuilt ? EMERGENCY_CARDS().length : 8 + Number(!helpPageLinesHeld()) + Number(!pictureHelpHeld()) + Number(!missingChildHelpHeld()) },
];
// The held page is built from the website's own words, and tests/safety/help-pages.test.tsx checks it. The change that takes
// helpPagesHeld() off puts that page in the apps, and this file then checks it.

type Element = (typeof versions)[number]["web"];
const text = (node: Element): string => node.text.replace(/\s+/g, " ").trim();
const heading = (card: Element) => text(card.querySelector("h2, h3"));
const hrefs = (card: Element, selector: string) => card.querySelectorAll(selector)
  .map((link: Element) => [text(link), link.getAttribute("href")]);

for (const { name, file, web, count } of versions) describe(name, () => {
  const offline = parsePage(readFileSync(file, "utf8"));
  const articles = web.querySelectorAll("article.emergency-card")
    // The abuse at home card is only on the website: its button needs scripts, and the offline page has none.
    .filter((card: Element) => card.getAttribute("id") !== "more-help");
  const cards = offline.querySelectorAll("main section.card");

  it("keeps every incident in web order, including the image route above harmful content", () => {
    expect(articles).toHaveLength(count);
    expect(cards.map(heading)).toEqual(articles.map(heading));
  });

  it("leads each jump link to a card that is always open, because older phones can't open one from a link", () => {
    for (const link of offline.querySelectorAll('a[href^="#"]')) {
      const card = offline.querySelector(link.getAttribute("href"));
      // A few links on the rebuilt page go to one paragraph inside a card.
      if (rebuilt) expect(card?.closest("section.card"), link.toString()).toBeTruthy();
      else expect(card?.tagName).toBe("SECTION");
      expect(card?.closest("details")).toBeNull();
    }
  });

  for (const article of articles) {
    const title = heading(article);
    it(`keeps all instructions and service links together offline for ${title}`, () => {
      const card = cards.find((item: Element) => heading(item) === title);
      expect(card).toBeDefined();
      // The website's other pages aren't bundled. Keep every other paragraph.
      const instructions: string[] = article.querySelectorAll("p")
        .filter((p: Element) => !p.querySelector('a[href="/first-hour"], a[href="/guides/cyberbullying"]')).map(text);
      if (title === "Sextortion or blackmail in progress") {
        // Each condition gets its own tap-to-call action, both before 101.
        instructions[1] = instructions[1].replace(
          "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
          "If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now.",
        );
        const warned = instructions[2].includes("Someone who checks this device");
        expect(card.querySelectorAll('a[href^="tel:"]').map(text)).toEqual(["999", "999", ...(warned ? ["999", "0800 1111"] : []), "999", "116 123", "101", "0800 1111", "0345 6000 459"]);
      } else {
        expect(hrefs(card, 'a[href^="tel:"]')).toEqual(hrefs(article, 'a[href^="tel:"]'));
      }
      if (title === "A scam, fraud, or money lost" && rebuilt) {
        const order = [HELP.COLLECTOR, HELP.PRIVATE, HELP.HANG_UP, HELP.SCREEN, HELP.LANDLINE, EMERGENCY_PAGE.BANK, HELP.MULE, REPORT.OTHERWISE].map((line) => instructions.indexOf(line));
        expect(order).not.toContain(-1);
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(order[0]).toBe(0);
      } else if (title === "A scam, fraud, or money lost") {
        // With the corrections on, 999 and the question about a controlling partner come before anything on the device.
        // Disconnect, then the bank (money sent or received), then the fraud report.
        const corrected = instructions.some((p) => p.includes("Could someone who hurts or controls you"));
        const order = [...(!corrected ? [] : ["hang up on any scam call. Use a different phone line if you can. Call 999 now", "Could someone who hurts"]), "Disconnect that device", corrected ? "On a call with them?" : "use a different phone for your bank", "Call your bank", "Don't send it", "Report Fraud"].map(s => instructions.findIndex(p => p.includes(s)));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(order).not.toContain(-1);
        expect(order[0]).toBe(0);
      }
      expect(card.querySelectorAll("p").map(text)).toEqual(instructions);
      // The older offline page opens a whole card. The website can go straight to the domestic abuse numbers on that card.
      const links = (selector: string) => hrefs(article, selector).map(([words, to]: string[]) => [words, to === "#support-options" && !rebuilt ? "#scam" : to]);
      for (const selector of ['a[href^="https:"]', 'a[href^="#"]']) expect(hrefs(card, selector)).toEqual(links(selector));
    });
  }
});
