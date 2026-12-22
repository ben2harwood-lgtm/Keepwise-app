import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../app/page";
import EmergencyPage from "../app/emergency/page";
import { getGuide } from "../lib/guides";
import { shouldServe } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";
import { parsePage } from "../scripts/content/free-launch-link-audit.mjs";

afterEach(() => { vi.unstubAllEnvs(); });

const links = (html: string) => [...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);

it("links straight from the emergency scam card to free first-hour help", () => {
  const html = renderToStaticMarkup(EmergencyPage());
  const card = html.split("</article>").find((part) => part.includes("A scam, fraud, or money lost")) ?? "";
  expect(card).toMatch(/href="\/first-hour"[^>]*>What to do in the first hour after a scam<\/a>/);
  expect(links(card)).toEqual(["/first-hour"]);
  expect(isFreeSitePath("/first-hour")).toBe(true);
});

/** Team 7: the homepage never links to a page this deployment would 404. */
describe("home links", () => {
  it.each(["r0", "r1"])("takes each device straight to its first action on %s", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const home = parsePage(renderToStaticMarkup(HomePage()));
    const hero = home.querySelector(".kw-home-hero");
    expect(hero.querySelector('a[href="/start"]').text).not.toMatch(/tablet|windows/i);
    expect(hero.querySelector('a[href="/first-hour"]').text).not.toMatch(/lost phone|hacked account/i);

    for (const [slug, label, action] of [
      ["tablets", /iPad.*Fire tablet/i, /Apple Account on an iPad.*child profile on a Fire/],
      ["windows-pc", /Windows.*PC/i, /own sign-in.*personal Microsoft account/],
      ["hacked-account-or-lost-phone", /lost phone/i, /lock the phone.*Find My.*Find Hub/],
    ] as const) {
      const link = hero.querySelector(`a[href="/guides/${slug}"]`);
      expect(link?.text, slug).toMatch(label);
      const firstStep = getGuide(slug)?.body.match(/^1\. .+$/m)?.[0];
      expect(firstStep, slug).toMatch(action);
    }
  });

  it.each(["r0", "r1"])("keeps homework on the schoolwork guide while the pact is held on %s", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const home = parsePage(renderToStaticMarkup(HomePage()));
    expect(home.querySelector('.kw-home-hero a[href="/guides/ai-and-schoolwork"]').text).toMatch(/homework/i);
    expect(home.querySelector('a[href="/family-pact"]')).toBeNull();
  });

  it("links only to served pages at launch", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    vi.stubEnv("LAUNCH_ALL", "");
    for (const href of links(renderToStaticMarkup(HomePage()))) expect(shouldServe(href, undefined), href).toBe(true);
  });

  it("links only to free pages on the R0 site", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const href of links(renderToStaticMarkup(HomePage()))) expect(isFreeSitePath(href), href).toBe(true);
  });

  it.each(["", "r0"])("replaces the area grid with one A to Z link in main (release %s)", (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("LAUNCH_ALL", "1");
    const html = renderToStaticMarkup(HomePage());
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    expect(links(main).filter((href) => href === "/everything-we-cover")).toHaveLength(1);
    expect(main).not.toContain("kw-home-areas");
    expect(main).toContain('href="/guides"');
  });

  it("keeps the three choices, urgent help, example, why now and offer", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    const html = renderToStaticMarkup(HomePage());
    const hero = html.match(/<main\b[\s\S]*?<\/section>/)?.[0] ?? "";
    // Red-team 18 Dec (L2): the urgent card offers the child route first, then the adult scam route.
    expect(links(hero)).toEqual(["/emergency", "/first-hour", "/guides/hacked-account-or-lost-phone", "/guides/tablets", "/guides/windows-pc", "/start", "/guides/ai-and-schoolwork", "/code-word"]);
    expect(hero).toContain("Something has happened");
    expect(html).toContain("Fictional example.");
    expect(html).toContain("Why now");
    expect(html).toContain("Free for every family");
    expect(html).toContain("One household membership adds");
    expect(html).not.toMatch(/expert[- ]reviewed/i);
  });
});
