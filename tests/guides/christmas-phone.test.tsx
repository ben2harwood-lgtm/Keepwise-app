import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { connection } from "next/server";
import GuideRoute, { generateMetadata, generateStaticParams } from "../../app/guides/[slug]/page";
import { sitemapPaths } from "../../app/sitemap";
import robots from "../../app/robots";
import { claims } from "../../content/claims/register.json";
import { publicFacts } from "../../lib/first-phone/plan";
import { formatDay } from "../../lib/first-phone/assemble";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

vi.mock("next/server", async original => ({
  ...await original<typeof import("next/server")>(), connection: vi.fn(),
}));

const slug = "christmas-phone";
const path = "/guides/" + slug;
const props = { params: Promise.resolve({ slug }) };
const title = "A first phone on 25 December? Three checks to do together after set-up";
const seasonal = claims.filter(c => c.surfaces.includes(path));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubEnv("KEEPWISE_CHRISTMAS_PHONE", "");
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-25T08:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps the draft out of the build and search, even if someone sets the flag before sign-off", async () => {
  expect(generateStaticParams()).not.toContainEqual({ slug });
  await expect(GuideRoute(props)).rejects.toThrow(/404/);
  vi.stubEnv("KEEPWISE_CHRISTMAS_PHONE", "1");
  expect(generateStaticParams()).not.toContainEqual({ slug });
  await expect(GuideRoute(props)).rejects.toThrow(/404/);
  expect(sitemapPaths()).not.toContain(path);
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  expect(seasonal.map(c => c.wording)).toEqual(expect.arrayContaining([title, "Share or copy the checklist link"]));
  expect(Object.fromEntries(seasonal.map(c => [c.id, c.status]))).toEqual({
    "CLM-181": "approved",
    "CLM-182": "pending-ben",
    "CLM-183": "pending-ben",
    "CLM-184": "approved",
    "CLM-185": "pending-ben",
    "CLM-231": "pending-ben",
  });
});

function simulateSignOff() {
  for (const claim of seasonal) vi.spyOn(claim, "status", "get").mockReturnValue("approved");
}

it("requires the switch and closes at midnight UK time after 15 January without rebuilding", async () => {
  simulateSignOff();
  await expect(GuideRoute(props)).rejects.toThrow(/404/);
  vi.stubEnv("KEEPWISE_CHRISTMAS_PHONE", "1");
  vi.setSystemTime(new Date("2027-01-15T23:59:59Z"));
  expect(generateStaticParams()).toContainEqual({ slug });
  expect(await generateMetadata(props)).toMatchObject({ title, robots: { index: false, follow: false } });
  vi.mocked(connection).mockClear();
  await GuideRoute(props);
  expect(connection).toHaveBeenCalled();
  vi.setSystemTime(new Date("2027-01-16T00:00:00Z"));
  await expect(GuideRoute(props)).rejects.toThrow(/404/);
  expect((await generateMetadata(props)).title).toBeUndefined();
  expect(generateStaticParams()).not.toContainEqual({ slug });
});

it("prints the same generic checklist for both phones with a dated maker link per step", async () => {
  simulateSignOff();
  vi.stubEnv("KEEPWISE_CHRISTMAS_PHONE", "1");
  const page = parsePage(renderToStaticMarkup(await GuideRoute(props)));
  const main = page.querySelector("main");
  expect(main.querySelector("h1").text).toBe(title);
  expect(main.querySelector("form, input, textarea, select")).toBeNull();
  expect(main.querySelector('a[href="/checklist"]')).toBeTruthy();
  expect(main.text).toContain("Practise one ordinary trip or contact.");
  const items = main.querySelectorAll(".fp-step");
  expect(items).toHaveLength(3);
  for (const phone of ["iphone", "android"] as const) {
    let minutes = 0;
    for (const [i, key] of ["approvals", "apps-together", "contacts"].entries()) {
      const step = publicFacts.steps[phone].find(s => s.id === phone + "-" + key)!;
      minutes += step.minutes;
      const item = items[i];
      expect(item.text).toContain(step.title);
      expect(item.text).toContain(step.checkQuestion);
      expect(item.text).toContain(step.minutes + " minutes");
      const source = item.querySelectorAll("a").find((a: HTMLElement) => a.getAttribute("href")?.replace(/&amp;/g, "&") === step.source);
      expect(source).toBeTruthy();
      expect(source.parentNode.text).toContain(formatDay(step.lastChecked));
    }
    expect(minutes).toBe(20);
  }
  expect(main.querySelector(".no-print").text).toContain("Share or copy the checklist link");
  expect(main.querySelector(".no-print").text).toContain("Print this page");
});

it("shares only fixed text and a clean generic link, with the same text available for manual copying", async () => {
  const { sharePlan } = await import("../../app/guides/SharePlan");
  const origin = "https://example.test";
  const share = vi.fn();
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("window", { location: new URL(origin + path + "?apps=discord#ageBand=11-12") });
  vi.stubGlobal("navigator", { share });
  const text = title + " " + origin + path;
  expect(await sharePlan()).toBe("");
  expect(share.mock.calls).toEqual([[{ text }]]);
  share.mockRejectedValueOnce(new DOMException("Cancelled", "AbortError"));
  expect(await sharePlan()).toBe("");
  share.mockRejectedValueOnce(new Error("Unavailable"));
  expect(await sharePlan()).toBe(text);
  vi.stubGlobal("navigator", {});
  expect(await sharePlan()).toBe(text);
  expect(fetch).not.toHaveBeenCalled();
});
