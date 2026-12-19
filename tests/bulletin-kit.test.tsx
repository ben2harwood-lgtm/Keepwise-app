import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import robots from "../app/robots";
import { sitemapPaths } from "../app/sitemap";
import { claims } from "../content/claims/register.json";
import { getGuide } from "../lib/guides";
import { shouldServe } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";
import { parsePage } from "../scripts/content/free-launch-link-audit.mjs";

const base = "/for-schools/kit";
const pages = import.meta.glob<() => React.ReactElement>("../app/for-schools/kit/**/page.tsx", {
  eager: true, import: "default",
});
const bulletins = [
  ["upper-primary", "screen-time-agreement", "www.gov.uk"],
  ["secondary-transition", "school-devices", "www.gov.uk"],
  ["local-parents", "hi-mum-texts", "www.psni.police.uk"],
  ["january", "screen-time-agreement", "www.gov.uk"],
];
const slugs = [...bulletins.map(([slug]) => slug), "two-phones", "first-phone"];
function render(slug = "") {
  const path = slug ? base + "/" + slug : base;
  const page = pages["../app" + path + "/page.tsx"];
  return parsePage(renderToStaticMarkup(page()));
}

afterEach(() => vi.unstubAllEnvs());

it("keeps the whole kit off by default, outside both releases and search", async () => {
  vi.stubEnv("KEEPWISE_BULLETIN_KIT", undefined);
  expect(Object.keys(pages)).toHaveLength(7);
  for (const slug of ["", ...slugs]) {
    const path = slug ? base + "/" + slug : base;
    expect(() => render(slug)).toThrow(/404/);
    expect(shouldServe(path, undefined, true, true)).toBe(false);
    expect(isFreeSitePath(path)).toBe(false);
    expect(sitemapPaths()).not.toContain(path);
  }
  expect([robots().rules].flat().flatMap(rule => rule.allow ?? [])).toEqual([]);
  const { metadata } = await import("../app/for-schools/kit/layout");
  expect(metadata.robots).toEqual({ index: false, follow: false });
});

it("links every item from the gated index and keeps the pages free of forms and tracking", () => {
  vi.stubEnv("KEEPWISE_BULLETIN_KIT", "1");
  const links = render().querySelectorAll("main a").map((a: Element) => a.getAttribute("href"));
  expect(links.sort()).toEqual(slugs.map(slug => base + "/" + slug).sort());
  for (const slug of ["", ...slugs]) {
    const page = render(slug);
    expect(page.querySelectorAll("h1")).toHaveLength(1);
    expect(page.querySelector("form, input, script, iframe, img, video, audio")).toBeNull();
    expect(page.querySelector("footer")).toBeNull();
    // The first-phone sheet must name three real settings screens: Apple's Family group, Choose Family, and Google's Family Link.
    const withoutSettingNames = page.text.replace(/Apple Family group|Choose Family|Family Link/g, "");
    expect(withoutSettingNames).not.toMatch(/\b(safe|protected|guarantee|detects|beats|stops|family|sign up|subscribe)\b/i);
  }
});

it.each(bulletins)("%s offers plain text with the right dated source and pending wording", (slug, guide, host) => {
  vi.stubEnv("KEEPWISE_BULLETIN_KIT", "1");
  const page = render(slug);
  const copy = page.querySelector("textarea[readonly]")!.text.trim();
  const words = copy.split(/\s+/).length;
  expect(words).toBeGreaterThanOrEqual(60);
  expect(words).toBeLessThanOrEqual(120);
  expect(copy).not.toMatch(/<|>|\*\*|\]\(/);
  if (slug === "january") {
    expect(copy).toMatch(/January/);
    expect(copy).not.toMatch(/christmas|festive|stocking|boxing day/i);
  }
  const source = getGuide(guide)!.sourceLinks.find(s => s.consultedOn && new URL(s.url).hostname === host)!;
  expect(page.querySelector("main a")!.getAttribute("href")).toBe(source.url);
  expect(page.querySelector("time")!.getAttribute("datetime")).toBe(source.consultedOn);
  expect(claims.find(c => c.wording === copy && c.surfaces.includes(base + "/" + slug))?.status).toBe("pending-ben");
});

it("captions both phones and prints a sheet covering both phone types", () => {
  vi.stubEnv("KEEPWISE_BULLETIN_KIT", "1");
  const demo = render("two-phones");
  expect(demo.querySelectorAll("figure figcaption")).toHaveLength(2);
  expect(demo.text).toMatch(/saved number/i);
  expect(demo.text).toMatch(/reconstruction/i);
  const sheet = render("first-phone");
  expect(sheet.querySelector("button")!.text).toMatch(/Print/);
  expect(sheet.text).toMatch(/iPhone/);
  expect(sheet.text).toMatch(/Android/);
  expect(sheet.querySelectorAll("time")).toHaveLength(2);
});
