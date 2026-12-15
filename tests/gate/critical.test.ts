import { resolve } from "node:path";
import { expect, it } from "vitest";
import { checkCritical } from "../../scripts/gate/critical.mjs";
import { sitemapPaths } from "../../app/sitemap";
import { releaseWalk } from "../../scripts/gate/release";

const path = "tests/account-export.test.ts";
const report = (status: string) => ({
  success: true,
  testResults: [{
    name: resolve(path), status: "passed",
    assertionResults: [{ fullName: "first", status: "passed" }, { fullName: "receipt", status }],
  }],
});

it("requires every assertion in a critical file, even if Vitest reports success", () => {
  expect(checkCritical(report("passed"), [path])).toBe(2);
  for (const state of ["skipped", "pending", "todo", "failed", "unknown"]) {
    expect(() => checkCritical(report(state), [path])).toThrow(/account-export.*receipt/);
  }
});

it("rejects missing, empty and unsuccessful critical runs", () => {
  expect(() => checkCritical(report("passed"), [])).toThrow();
  expect(() => checkCritical(report("passed"), [path, "tests/release-links.test.tsx"])).toThrow(/release-links/);
  const empty = report("passed");
  empty.testResults[0].assertionResults = [];
  expect(() => checkCritical(empty, [path])).toThrow(/account-export/);
  expect(() => checkCritical({ ...report("passed"), success: false }, [path])).toThrow();
});

const manifest = Object.fromEntries(sitemapPaths(true).map(route => [route, {}]));
const flags = { KEEPWISE_RELEASE: "r0", KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "" };

it.each(["r0", "r1"])("walks the %s sitemap and checks the right exclusions", release => {
  const { open, closed } = releaseWalk(release, { ...flags, KEEPWISE_RELEASE: release }, manifest);
  expect(open).toEqual(expect.arrayContaining([...sitemapPaths(release === "r1"), "/plan"]));
  expect(closed).toEqual(expect.arrayContaining(["/course", "/library/academy", "/family-pact"]));
  expect(open.filter(path => closed.includes(path))).toEqual([]);
  expect(release === "r0" ? closed : open).toEqual(expect.arrayContaining(["/pricing", "/checkout/system", "/sign-in"]));
  expect(open).not.toContain("/request-check");
});

it("refuses an unspecified, wrong, widened or incomplete build before browsing", () => {
  expect(() => releaseWalk("", { ...flags, KEEPWISE_RELEASE: "" }, manifest)).toThrow();
  expect(() => releaseWalk("r1", flags, manifest)).toThrow();
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) {
    expect(() => releaseWalk("r0", { ...flags, [key]: "1" }, manifest)).toThrow();
  }
  expect(() => releaseWalk("r0", flags, {})).toThrow(/Missing/);
});
