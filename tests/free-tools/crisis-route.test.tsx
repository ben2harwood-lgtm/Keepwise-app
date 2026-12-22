import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../../app/page";
import StartPage from "../../app/start/page";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { crisisRouteEnabled } from "../../lib/crisis-route";

/**
 * Red-team 18 Dec 2026, findings L2, K1 and F2 ("Crisis route"). A parent whose child is being threatened or
 * blackmailed must find the child route above the fold, get tap-to-call numbers and the official reporting
 * and removal links in the right order, and read the under-18 image condition before any screenshot advice.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/start" }));
// The crisis route is dark until its pending claims are approved (lib/crisis-route.ts). These tests switch it on.
beforeEach(() => vi.stubEnv("CRISIS_ROUTE_PREVIEW", "1"));
afterEach(() => vi.unstubAllEnvs());

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const CHILD_ROUTE = "/emergency#child-threatened";

function dialsDisplayedNumber(link: Node) {
  const numbers = text(link).match(/\d+(?: \d+)*/g) ?? [];
  return numbers.length === 1 && link.getAttribute("href") === "tel:" + numbers[0].replace(/ /g, "");
}

describe("dark by default: pending claims never render", () => {
  it("is on only with CRISIS_ROUTE_PREVIEW=1 on a development or test server", () => {
    expect(crisisRouteEnabled({ NODE_ENV: "test", CRISIS_ROUTE_PREVIEW: "1" })).toBe(true);
    expect(crisisRouteEnabled({ NODE_ENV: "development", CRISIS_ROUTE_PREVIEW: "1" })).toBe(true);
    expect(crisisRouteEnabled({ NODE_ENV: "production", CRISIS_ROUTE_PREVIEW: "1" })).toBe(false);
    expect(crisisRouteEnabled({ CRISIS_ROUTE_PREVIEW: "1" })).toBe(false);
    expect(crisisRouteEnabled({ NODE_ENV: "test" })).toBe(false);
  });

  it("shows none of the pending wording when off, and keeps the current home, /start and /first-hour copy", () => {
    vi.stubEnv("CRISIS_ROUTE_PREVIEW", "");
    const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")).claims;
    const pending = register.filter((c: { id: string }) => ["CLM-2100", "CLM-2101", "CLM-2103", "CLM-2112"].includes(c.id));
    expect(pending.map((c: { status: string }) => c.status)).toEqual(["pending-ben", "pending-ben", "pending-ben", "pending-ben"]);
    const html = [HomePage, StartPage, EmergencyPage, FirstHourPage].map((P) => renderToStaticMarkup(P())).join(" ");
    const words = text(parsePage(html));
    for (const c of pending) expect(words).not.toContain(c.wording);
    expect(html).not.toContain(CHILD_ROUTE);
    expect(html).not.toContain('id="child-threatened"');
    expect(words).toContain("Only if no image is visible: Screenshot the messages");
    const home = parsePage(renderToStaticMarkup(HomePage()));
    expect(home.querySelector(".kw-home-urgent").getAttribute("href")).toBe("/first-hour");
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
    const hero = parsePage(renderToStaticMarkup(HomePage())).querySelector(".kw-home-hero section").toString();
    expect(hero.indexOf(CHILD_ROUTE)).toBeGreaterThan(-1);
    expect(hero.indexOf(CHILD_ROUTE)).toBeLessThan(hero.indexOf("kw-home-doors"));
  });
});

describe("/start: the child route sits above the questions", () => {
  it("links to the child steps before the first-phone questions", () => {
    const html = renderToStaticMarkup(StartPage());
    const page = parsePage(html);
    const link = page.querySelector(`.page-hero a[href="${CHILD_ROUTE}"]`);
    expect(link).toBeTruthy();
    expect(text(link)).toMatch(/child.*threatened.*blackmail/i);
    expect(html.indexOf(CHILD_ROUTE)).toBeLessThan(html.indexOf("fp-section"));
  });
});

describe("/emergency: the child threatened or blackmailed steps", () => {
  let html: string, page: Node, box: Node;
  beforeEach(() => {
    html = renderToStaticMarkup(EmergencyPage());
    page = parsePage(html);
    box = page.querySelector("#child-threatened");
  });

  it("comes before the incident cards", () => {
    expect(box).toBeTruthy();
    expect(html.indexOf('id="child-threatened"')).toBeLessThan(html.indexOf("emergency-card"));
    expect(text(box.querySelector("h2"))).toMatch(/child.*threatened.*blackmail/i);
  });

  it("numbers the steps in the right order: 999, 101, stop contact, no images, report, removal, talk", () => {
    const steps: string[] = box.querySelectorAll("ol > li").map(text);
    expect(steps.length).toBeGreaterThanOrEqual(6);
    const at = (pattern: RegExp) => steps.findIndex((s) => pattern.test(s));
    const order = [/\b999\b/, /\b101\b/, /Stop all contact/, /Do not save, screenshot/, /CEOP/, /Report Remove/, /Childline.*\(under-19s\)/];
    const positions = order.map(at);
    for (const p of positions) expect(p).toBeGreaterThanOrEqual(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(steps[0]).toMatch(/^If anyone is in immediate danger/);
  });

  it("uses the approved 21 Dec image and removal wording (pictures or videos)", () => {
    const steps: string[] = box.querySelectorAll("ol > li").map(text);
    const removal = steps.find((s) => /Report Remove/.test(s))!;
    expect(removal).toContain("(Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online.");
    expect(removal).toContain("can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they're worried will be shared.");
    expect(removal).not.toMatch(/pre-emptively/);
  });

  it("gives tap-to-call links that dial the number shown", () => {
    const tel = box.querySelectorAll('a[href^="tel:"]');
    expect(tel.map((a: Node) => a.getAttribute("href"))).toEqual(
      expect.arrayContaining(["tel:999", "tel:101", "tel:08001111", "tel:08088005000"]),
    );
    for (const link of page.querySelectorAll('a[href^="tel:"]')) expect(dialsDisplayedNumber(link), link.toString()).toBe(true);
  });

  it("makes every number on the page tap-to-call", () => {
    for (const card of page.querySelectorAll("article.emergency-card")) {
      const dialled = card.querySelectorAll('a[href^="tel:"]').map(text).join(" ");
      for (const n of text(card).match(/\b(?:999|101|0800 1111|0808 800 5000|116 123|0300 123 2040)\b/g) ?? []) {
        expect(dialled, `${text(card.querySelector("h3"))}: ${n}`).toContain(n);
      }
    }
  });

  it("links the official reporting and removal routes, opened safely with visible new-tab text", () => {
    const external = box.querySelectorAll('a[href^="https:"]');
    expect(external.map((a: Node) => a.getAttribute("href"))).toEqual([
      "https://www.ceop.police.uk/ceop-reporting/",
      "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/",
      "https://takeitdown.ncmec.org/",
      "https://www.childline.org.uk/",
    ]);
    for (const a of external) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toMatch(/\bnoopener\b/);
      expect(text(a)).toMatch(/opens in a new tab/);
    }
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
