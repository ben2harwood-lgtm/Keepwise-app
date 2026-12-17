import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PrintTwoPhoneTest } from "../../components/guides/PrintTwoPhoneTest";
import { GuidePage } from "../../components/guides/GuidePage";
import { getGuide } from "../../lib/guides";
import { claims } from "../../content/claims/register.json";

vi.mock("../../components/Mdx", () => ({ Mdx: () => <p>Guide body</p> }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function render(slug: string) {
  return renderToStaticMarkup(<GuidePage guide={getGuide(slug)!} />);
}

it.each([undefined, "0", "true"])("omits the test and print control with flag %s", value => {
  vi.stubEnv("KEEPWISE_TWO_PHONE_TEST", value);
  for (const slug of ["first-iphone", "first-android"]) {
    expect(render(slug)).not.toMatch(/two-phone-test|Test it|Print this test|105055|7039872/);
  }
});

it("keeps the test out of other guides even when enabled", () => {
  vi.stubEnv("KEEPWISE_TWO_PHONE_TEST", "1");
  expect(render("tablets")).not.toContain("two-phone-test");
});

it.each([
  ["first-iphone", /Require Purchase Approval.*free App Store app.*Messages/, ["108380", "105055", "dq4vly6fq1je"]],
  ["first-android", /Purchases &amp; download approvals.*All content.*free Google Play app.*message.*Notifications/, ["7039872", "7103028"]],
] as const)("shows the sourced, printable approval check for %s only", (slug, actions, sources) => {
  vi.stubEnv("KEEPWISE_TWO_PHONE_TEST", "1");
  const section = render(slug).match(/<section id="two-phone-test"[^>]*>(.*?)<\/section>/s)?.[1]!;
  expect(section).toBeDefined();
  expect(section).toMatch(/Test it.*Which adult.*request/);
  expect(section).toMatch(actions);
  expect(section).toContain("Print this test");
  expect(section).toContain('dateTime="2026-11-11"');
  for (const source of sources) expect(section).toContain(source);
  if (slug === "first-iphone") {
    expect(section).toMatch(/iOS 27.*We haven’t confirmed the menu path on older versions/);
    const older = section.match(/<p[^>]*>([^<]*We haven’t confirmed the menu path on older versions.*?)<\/p>/s)?.[1];
    expect(older).toBeDefined();
    expect(older).not.toMatch(/checked on|<time|2026/);
    expect(section).not.toContain("Family Link");
  } else {
    expect(section).toContain("Google Play");
    expect(section).not.toContain("Ask to Buy");
  }

  const facts = readFileSync("docs/launch/research/first-phone-facts-2026-11-11.md", "utf8");
  for (const [, url] of section.matchAll(/href="([^"]+)"/g)) {
    expect(facts).toContain(url.replace(/&amp;/g, "&"));
  }
  const registered = claims.filter(c => c.surfaces.includes("/guides/" + slug)
    && c.sources.some(path => path.endsWith("TwoPhoneTest.tsx")));
  expect(registered.length).toBeGreaterThan(0);
  const shared = { "CLM-263": "pending-ben", "CLM-264": "pending-ben", "CLM-265": "approved" };
  expect(Object.fromEntries(registered.map(c => [c.id, c.status]))).toEqual(slug === "first-iphone" ? {
    ...shared,
    "CLM-189": "pending-ben", "CLM-190": "pending-ben", "CLM-197": "approved",
    "CLM-266": "approved", "CLM-267": "approved", "CLM-268": "pending-ben",
    "CLM-269": "pending-ben", "CLM-270": "pending-ben",
  } : {
    ...shared,
    "CLM-191": "pending-ben", "CLM-192": "approved", "CLM-193": "pending-ben",
    "CLM-194": "pending-ben", "CLM-196": "pending-ben", "CLM-271": "pending-ben",
  });
  const copy = section.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
  for (const claim of registered) expect(copy).toContain(claim.wording);
  const remaining = registered.reduce((text, claim) => text.replace(claim.wording, ""), copy);
  expect(remaining.trim()).toBe("");
});

it("limits printing to the test only for the button-initiated print job", () => {
  const button = { dataset: {} };
  const print = vi.fn(() => expect(button.dataset).toEqual({ printTest: "true" }));
  const browser = Object.assign(new EventTarget(), { print });
  vi.stubGlobal("window", browser);
  PrintTwoPhoneTest().props.onClick({ currentTarget: button });
  expect(print).toHaveBeenCalledOnce();
  browser.dispatchEvent(new Event("afterprint"));
  expect(button.dataset).toEqual({});
});
