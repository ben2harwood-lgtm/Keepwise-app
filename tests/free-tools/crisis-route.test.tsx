import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../../app/page";
import StartPage from "../../app/start/page";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/**
 * Red-team 18 Dec 2026, findings L2, K1 and F2 ("Crisis route"). A parent whose child is being threatened or
 * blackmailed must find the child route above the fold, get tap-to-call numbers and the official reporting
 * and removal links in the right order, and read the under-18 image condition before any screenshot advice.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/start" }));
afterEach(() => vi.unstubAllEnvs());

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const CHILD_ROUTE = "/emergency#child-threatened";

function dialsDisplayedNumber(link: Node) {
  const numbers = text(link).match(/\d+(?: \d+)*/g) ?? [];
  return numbers.length === 1 && link.getAttribute("href") === "tel:" + numbers[0].replace(/ /g, "");
}

describe("approved wording", () => {
  it("shows the three lines Ben approved on 22 December 2026", () => {
    const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")).claims;
    const approved = register.filter((c: { id: string }) => ["CLM-2100", "CLM-2101", "CLM-2112"].includes(c.id));
    expect(approved.map((c: { status: string }) => c.status)).toEqual(["approved", "approved", "approved"]);
    const words = text(parsePage([HomePage, StartPage, EmergencyPage, FirstHourPage].map((P) => renderToStaticMarkup(P())).join(" ")));
    for (const c of approved) expect(words).toContain(c.wording);
  });
});

describe("home: 'Something has happened' offers a clear choice", () => {
  it.each(["", "r0", "r1"])("puts the child route and the adult scam route side by side (release %s)", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const home = parsePage(renderToStaticMarkup(HomePage()));
    const urgent = home.querySelector(".kw-home-hero .kw-home-urgent");
    expect(text(urgent)).toMatch(/^Something has happened/);
    const links = urgent.querySelectorAll("a");
    expect(links.map((a: Node) => a.getAttribute("href"))).toEqual([CHILD_ROUTE, "/first-hour"]);
    expect(text(links[0])).toMatch(/child.*threatened.*blackmail/i);
    expect(text(links[1])).toMatch(/scammed/i);
  });

  it("puts the urgent choice before the everyday choices", () => {
    const hero = parsePage(renderToStaticMarkup(HomePage())).querySelector(".kw-home-hero").toString();
    expect(hero.indexOf(CHILD_ROUTE)).toBeGreaterThan(-1);
    expect(hero.indexOf(CHILD_ROUTE)).toBeLessThan(hero.indexOf("kw-home-doors"));
    // First on the page, before the title and the example, so nobody in trouble has to scroll on a phone.
    expect(hero.indexOf(CHILD_ROUTE)).toBeLessThan(hero.indexOf('id="kw-home-title"'));
  });
});

describe("/start: the child route sits above the questions", () => {
  it("links to the blackmail help before the first-phone questions", () => {
    const html = renderToStaticMarkup(StartPage());
    const page = parsePage(html);
    const link = page.querySelector(`.page-hero a[href="${CHILD_ROUTE}"]`);
    expect(link).toBeTruthy();
    expect(text(link)).toMatch(/child.*threatened.*blackmail/i);
    expect(html.indexOf(CHILD_ROUTE)).toBeLessThan(html.indexOf("fp-section"));
  });
});

describe("/emergency: the blackmail help the home and start pages link to", () => {
  let html: string, page: Node, box: Node;
  beforeEach(() => {
    html = renderToStaticMarkup(EmergencyPage());
    page = parsePage(html);
    box = page.querySelector("#child-threatened");
  });

  it("comes before the incident cards", () => {
    expect(box).toBeTruthy();
    const cards = page.querySelectorAll("article.emergency-card");
    expect(text(cards[0].querySelector("h3"))).toBe("Sextortion or blackmail in progress");
    expect(box.querySelectorAll("article.emergency-card")).toEqual([cards[0]]);
  });

  it("gives tap-to-call links that dial the number shown", () => {
    const tel = box.querySelectorAll('a[href^="tel:"]');
    expect(tel.map((a: Node) => a.getAttribute("href"))).toEqual(
      expect.arrayContaining(["tel:999", "tel:116123", "tel:101", "tel:08001111", "tel:03456000459"]),
    );
    for (const link of page.querySelectorAll('a[href^="tel:"]')) expect(dialsDisplayedNumber(link), link.toString()).toBe(true);
  });

  it("makes every number on the page tap-to-call", () => {
    for (const card of page.querySelectorAll("article.emergency-card")) {
      const dialled = card.querySelectorAll('a[href^="tel:"]').map(text).join(" ");
      for (const n of text(card).match(/\b(?:999|101|0800 1111|0808 800 5000|116 123|0300 123 2040|0345 6000 459)\b/g) ?? []) {
        expect(dialled, `${text(card.querySelector("h3"))}: ${n}`).toContain(n);
      }
    }
  });

  it("links the official reporting, removal and support routes for both ages", () => {
    expect(box.querySelectorAll('a[href^="https:"]').map((a: Node) => a.getAttribute("href"))).toEqual([
      "https://www.childline.org.uk/",
      "https://www.ceop.police.uk/ceop-reporting/",
      "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/",
      "https://takeitdown.ncmec.org/",
      "https://revengepornhelpline.org.uk/",
      "https://stopncii.org/",
      "https://takeitdown.ncmec.org/",
    ]);
  });

  it("keeps the checked NSPCC phone hours exactly", () => {
    expect(text(page)).toContain("0808 800 5000 (phone Mon–Fri 10am–4pm)");
    expect(text(page)).not.toMatch(/8am|10pm|9am–6pm/);
  });

  it("never calls anything safe and sells nothing", () => {
    const words = text(box);
    expect(words).not.toMatch(/\bsafe\b|£|price|buy|checkout/i);
  });
});

describe("/emergency: the blackmail card's child and adult routes", () => {
  const card = () => parsePage(renderToStaticMarkup(EmergencyPage())).querySelector("#sextortion");

  it("gives everyone 999, crisis support, 'don't pay', the details to keep and 101 before either age heading", () => {
    const words = text(card());
    const order = ["call 999 now", "116 123", "Stop replying. Don't pay, and don't send any more images or videos.", "Before you block them", "Then block them.", "police on 101 now", "If you're under 18, or anyone pictured was under 18 when it was taken", "Report Remove", "If you're 18 or over, and everyone pictured was 18 or over when it was taken"].map((s) => words.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("says what to do with an under-18 image already held, inside the under-18 part", () => {
    const words = text(card());
    const held = words.indexOf("If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to.");
    expect(held).toBeGreaterThan(words.indexOf("If you're under 18, or anyone pictured was under 18 when it was taken"));
    expect(held).toBeLessThan(words.indexOf("If you're 18 or over, and everyone pictured was 18 or over when it was taken"));
  });

  it("links the adult services to their own sites", () => {
    const links = card().querySelectorAll("a").map((a: Node) => a.getAttribute("href"));
    expect(links).toEqual(expect.arrayContaining(["tel:03456000459", "tel:116123", "https://revengepornhelpline.org.uk/", "https://stopncii.org/", "https://takeitdown.ncmec.org/"]));
  });
});

describe("/first-hour step 4 (F2)", () => {
  let page: Node;
  beforeEach(() => { page = parsePage(renderToStaticMarkup(FirstHourPage())); });
  it("starts the screenshot advice with the image condition", () => {
    const items = page.querySelector("#evidence").querySelectorAll("li").map(text);
    const advice = items.find((li: string) => /screenshot the messages/i.test(li))!;
    expect(advice).toMatch(/^Only if no image or video is visible, and never an image or video of anyone under 18:/);
  });
  it("keeps the approved 159 wording untouched", () => {
    const bank = text(page.querySelector("#bank"));
    expect(bank).toContain("Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.");
    expect(bank).toContain("159 will never call you.");
  });
});

describe("changed pages", () => {
  const pages = {
    "/": () => renderToStaticMarkup(HomePage()),
    "/start": () => renderToStaticMarkup(StartPage()),
    "/emergency": () => renderToStaticMarkup(EmergencyPage()),
    "/first-hour": () => renderToStaticMarkup(FirstHourPage()),
  };
  it.each(Object.entries(pages))("%s has no old support address and no image without alt text", (_, render) => {
    const html = render();
    expect(html).not.toContain("support@keepwise.uk");
    for (const img of parsePage(html).querySelectorAll("img")) expect(img.getAttribute("alt"), img.toString()).not.toBeUndefined();
  });
  it("leaves the scam checker closed", () => {
    expect(readFileSync("content/guides/scam-texts.ts", "utf8")).toMatch(/const CHECKER_OPEN = false;/);
  });
});
