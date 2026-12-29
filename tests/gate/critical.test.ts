import { numbersAsWords } from "../helpers/phone-numbers";
import { COURSE_OPEN } from "../helpers/switch-state";
import { academyOpens } from "../../lib/academy/open.mjs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { checkCritical } from "../../scripts/gate/critical.mjs";
import { memberServerEnv } from "../../scripts/gate/member.mjs";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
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

it("keeps the signed-out R1 privacy notice free of the member stack's seller settings", async ({ onTestFinished }) => {
  onTestFinished(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const keys = { SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service" };
  const env = memberServerEnv({
    ...keys, BILLING_MODE: "off", LOCAL_BILLING: "1", NEXT_PUBLIC_SUPPORT_EMAIL: "help@example.test",
  }, "https://127.0.0.1:3102", "fixture.pem");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("SUPPORT_EMAIL", undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", undefined);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, String(value));
  vi.resetModules();
  const { default: Privacy } = await import("../../app/privacy/page");
  const copy = numbersAsWords(renderToStaticMarkup(await Privacy())).replace(/<[^>]+>/g, " ");
  expect(checkRenderedClaims("/privacy", copy, claims)).toEqual([]);
  expect(env).toEqual({ ...keys, BILLING_MODE: "off", SUPABASE_URL: "https://127.0.0.1:3102", NODE_EXTRA_CA_CERTS: "fixture.pem" });
});

it.each(["r0", "r0m", "r1"])("walks the %s sitemap and checks the right exclusions", release => {
  const { open, closed } = releaseWalk(release, { ...flags, KEEPWISE_RELEASE: release }, manifest);
  expect(open).toEqual(expect.arrayContaining([...sitemapPaths(release === "r1"), "/plan"]));
  expect(closed).toContain("/family-pact");
  // Each is closed until its own switch opens it, and always closed on the free site.
  expect(closed.includes("/course")).toBe(release === "r0" || !COURSE_OPEN);
  expect(closed.includes("/library/academy")).toBe(release === "r0" || !academyOpens("/library/academy"));
  expect(open.includes("/course")).toBe(release !== "r0" && COURSE_OPEN);
  expect(open.filter(path => closed.includes(path))).toEqual([]);
  expect(release === "r1" ? open : closed).toEqual(expect.arrayContaining(["/pricing", "/checkout/system"]));
  expect(release === "r0" ? closed : open).toContain("/gift"); // For a gift already bought. It sells nothing in r0m.
  expect(release === "r0" ? closed : open).toEqual(expect.arrayContaining(["/sign-in"]));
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
