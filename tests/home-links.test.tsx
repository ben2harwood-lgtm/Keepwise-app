import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../app/page";
import { shouldServe } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";

afterEach(() => { vi.unstubAllEnvs(); });

const links = (html: string) => [...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);

/** Team 7: the homepage never links to a page this deployment would 404. */
describe("home links", () => {
  it("links only to served pages at launch", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    vi.stubEnv("LAUNCH_ALL", "");
    for (const href of links(renderToStaticMarkup(HomePage()))) expect(shouldServe(href, undefined), href).toBe(true);
  });

  it("links only to free pages on the R0 site", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const href of links(renderToStaticMarkup(HomePage()))) expect(isFreeSitePath(href), href).toBe(true);
  });

  it("opens the nine /topics pages and the A to Z when everything is served", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    vi.stubEnv("LAUNCH_ALL", "1");
    const html = renderToStaticMarkup(HomePage());
    expect(new Set(links(html).filter((h) => h.startsWith("/topics/"))).size).toBe(9);
    expect(html).toContain('href="/everything-we-cover"');
    expect(html).toContain('href="/guides"');
  });
});

describe("home course wording", () => {
  it("labels the flagship course as planned for February, with no review or outcome claims", () => {
    const html = renderToStaticMarkup(HomePage());
    expect(html).toContain("Course planned for February");
    expect(html).not.toMatch(/expert[- ]reviewed/i);
  });
});
