import { expect, it } from "vitest";
import robots from "../app/robots";
import { disallowsEverything, skipAuditsFor } from "../scripts/gate/crawl.mjs";

const txt = (r: ReturnType<typeof robots>) => {
  const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
  return `User-Agent: ${rule.userAgent}\nDisallow: ${rule.disallow}\n`;
};

it("skips only the crawlability audit while the site disallows crawling", () => {
  expect(disallowsEverything(txt(robots()))).toBe(true);
  expect(skipAuditsFor({ robotsTxt: txt(robots()) })).toEqual(["is-crawlable"]);
});

it("skips only the crawlability audit for a page that is noindex", () => {
  expect(skipAuditsFor({ noindex: true, robotsTxt: "User-agent: *\nAllow: /\n" })).toEqual(["is-crawlable"]);
});

it("keeps the audit when the site may be crawled and the page is indexable", () => {
  for (const body of ["", "User-agent: *\nAllow: /\n", "User-agent: *\nDisallow: /private\n", "User-agent: bot\nDisallow: /\nUser-agent: *\nAllow: /\n"]) {
    expect(disallowsEverything(body), body).toBe(false);
    expect(skipAuditsFor({ robotsTxt: body }), body).toEqual([]);
  }
});

it("never skips a category or any audit other than is-crawlable", () => {
  for (const o of [{ noindex: true }, { robotsTxt: "User-agent: *\nDisallow: /\n" }, {}]) {
    expect(skipAuditsFor(o).filter((a: string) => a !== "is-crawlable")).toEqual([]);
  }
});

it("the gate gives a stuck Lighthouse run a time limit and one retry", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync("scripts/gate/browser.mjs", "utf8");
  expect(source).toMatch(/LIGHTHOUSE_TIMEOUT_MS = 240_000/);
  expect(source).toMatch(/Promise\.race\(\[stuck, lighthouse\(/);
  expect(source).toMatch(/AbortSignal\.timeout\(15_000\)/);
  expect(source).toMatch(/\/stalled\/\.test/);
});
