import { academyOpens } from "../../../lib/academy/open.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { getCapabilities } from "../../../features/_shell";
import { planActionCard } from "../../../features/first-session/action-card";
import { getAvailability } from "../../../features/ultimate-demo/availability";
import { manifest } from "../../../features/ultimate-demo/manifest";
import { DEMO_EVENTS } from "../../../features/ultimate-demo/sample";
import { Availability } from "../../../features/ultimate-demo/ui";
import SamplePage from "../../../app/sample/page";
import { MemberFrame } from "../../../lib/member/ui";
import { servedPath } from "../../../lib/release";

afterEach(() => vi.unstubAllEnvs());

it.each(["r0", "r1"])("matches the %s sample and catalogue to the routes actually served", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const entries = getAvailability(getCapabilities());
  const html = renderToStaticMarkup(<MemberFrame title="Example"><Availability entries={entries} /></MemberFrame>);
  expect(html).toContain('href="/sample"');
  expect(html.includes('href="/library/household"')).toBe(release === "r1");
  // The old link row, closed once the side menu opens, has the academy only while it is served (lib/academy/open.mjs), and never on r0.
  expect(html.includes('href="/library/academy"')).toBe(release === "r1" && academyOpens("/library/academy") && html.includes('aria-label="Member library"'));
  expect(html.includes("Member route")).toBe(release === "r1");
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) expect(servedPath(href)).toBe(href);
  expect(html).not.toContain("/library/x/ultimate-demo");
  const sample = renderToStaticMarkup(<SamplePage />);
  expect(sample).toContain("Fictional example");
  expect(sample).toContain('href="/start"');
  expect(sample.includes('href="/pricing"')).toBe(release === "r1");
});

it("keeps member capability links closed on R0 even with an open route fixture", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  const entries = getAvailability([{ ...manifest, reviewStatus: "published", release: "enabled" }],
    { launchPath: () => true, preview: true });
  expect(entries.capabilities[0]).toMatchObject({ state: "Awaiting an open launch route", href: undefined });
});

it("keeps the fictional scenarios usable for a first action without opening the dark demo", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(servedPath("/library/x/ultimate-demo")).toBeUndefined();
  for (const [event, situation] of Object.entries(DEMO_EVENTS)) {
    const card = planActionCard(event, "adult", "2026-12-16");
    expect(card).toMatchObject({ situation, owner: "An adult", date: "2026-12-16" });
    expect(servedPath(card!.href)).toBe(card!.href);
  }
});
