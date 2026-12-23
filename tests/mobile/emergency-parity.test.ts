import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

const web = parsePage(renderToStaticMarkup(EmergencyPage()));
const offline = parsePage(readFileSync("mobile/www/emergency.html", "utf8"));
type Element = typeof web;
const text = (node: Element): string => node.text.replace(/\s+/g, " ").trim();
const heading = (card: Element) => text(card.querySelector("h2, h3"));
const contacts = (card: Element) => card.querySelectorAll('a[href^="https:"]')
  .map((link: Element) => [text(link), link.getAttribute("href")]);
const articles = web.querySelectorAll("article.emergency-card");
const cards = offline.querySelectorAll("main section.card");

it("keeps every incident in web order, including the image route above harmful content", () => {
  expect(articles).toHaveLength(8);
  expect(cards.map(heading)).toEqual(articles.map(heading));
});

for (const article of articles) {
  const title = heading(article);
  it(`keeps all instructions and service links together offline for ${title}`, () => {
    const card = cards.find((item: Element) => heading(item) === title);
    expect(card).toBeDefined();
    // The website's internal first-hour page isn't bundled. Keep every other paragraph.
    const instructions: string[] = article.querySelectorAll("p")
      .filter((p: Element) => !p.querySelector('a[href="/first-hour"]')).map(text);
    if (title === "Sextortion or blackmail in progress") {
      // Each condition gets its own tap-to-call action, both before 101.
      instructions[1] = instructions[1].replace(
        "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
        "If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now.",
      );
      expect(card.querySelectorAll('a[href^="tel:"]').map(text)).toEqual(["999", "999", "999", "116 123", "101", "0800 1111", "0345 6000 459"]);
    }
    if (title === "A scam, fraud, or money lost") {
      // Disconnect, then the bank (money sent or received), then the fraud report.
      const order = ["Disconnect that device", "Hang up", "Call your bank", "Don't send it", "Report Fraud"].map(s => instructions.findIndex(p => p.includes(s)));
      expect(order).toEqual([0, 1, 2, 3, 4]);
    }
    expect(card.querySelectorAll("p").map(text)).toEqual(instructions);
    expect(contacts(card)).toEqual(contacts(article));
  });
}
