import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "../app/page";
import FirstPhone, { metadata } from "../app/first-phone/page";
import robots from "../app/robots";
import { sitemapPaths } from "../app/sitemap";
import * as release from "../lib/release";
import { parsePage } from "../scripts/content/free-launch-link-audit.mjs";

const phone = "Giving your child their first phone?";
const help = "Worried about a call or text?";

beforeEach(() => {
  for (const key of ["KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY", "KEEPWISE_HOME_ENTRIES"]) {
    vi.stubEnv(key, "");
  }
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// Rehearse just this destination without opening unrelated routes.
function serveFirstPhone() {
  const served = release.servedPath;
  vi.spyOn(release, "servedPath").mockImplementation((path, sales) =>
    path === "/first-phone" ? path : served(path, sales));
}

it("puts both choices immediately after the AI-age lead when enabled and served", () => {
  serveFirstPhone();
  vi.stubEnv("KEEPWISE_HOME_ENTRIES", "1");
  const home = parsePage(renderToStaticMarkup(HomePage()));
  const lead = home.querySelector(".kw-home-hero__copy .kw-home-lede");
  expect(lead.text).toContain("Would everyone in your family know what to check, and who to call back?");
  const entries = lead.nextElementSibling;
  expect(entries.text).toContain(phone);
  expect(entries.text).toContain(help);
  expect(entries.querySelector('a[href="/first-phone#iphone"]')?.text).toBe("iPhone");
  expect(entries.querySelector('a[href="/first-phone#android"]')?.text).toBe("Android");
  expect(entries.querySelector('a[href="/first-hour"]')?.text).toMatch(/free help/i);
  expect(entries.querySelectorAll("a")).toHaveLength(3);
});

function expectEntriesHidden() {
  const html = renderToStaticMarkup(HomePage());
  expect(html).not.toContain(phone);
  expect(html).not.toContain(help);
  expect(html).not.toContain('href="/first-phone');
  expect(() => FirstPhone()).toThrow(/404/);
}

it.each(["r0", "r1"])("keeps both entries hidden on %s while the route is closed", releaseName => {
  vi.stubEnv("KEEPWISE_RELEASE", releaseName);
  vi.stubEnv("KEEPWISE_HOME_ENTRIES", "1");
  expect(release.servedPath("/first-phone")).toBeUndefined();
  expectEntriesHidden();
  serveFirstPhone();
  for (const flag of ["", "true"]) {
    vi.stubEnv("KEEPWISE_HOME_ENTRIES", flag);
    expectEntriesHidden();
  }
});

it("links each fragment to its device guide and keeps the page out of search", () => {
  serveFirstPhone();
  vi.stubEnv("KEEPWISE_HOME_ENTRIES", "1");
  expect(metadata.robots).toEqual({ index: false, follow: false });
  expect(sitemapPaths()).not.toContain("/first-phone");
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  const page = parsePage(renderToStaticMarkup(FirstPhone()));
  for (const device of ["iphone", "android"]) {
    const target = page.querySelector(`#${device}`);
    expect(target.getAttribute("href")).toBe(`/guides/first-${device}`);
    expect(target.text.toLowerCase()).toContain(device);
  }
});
