import { academyOpens } from "../../../lib/academy/open.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { getCapabilities, getCapability } from "../../../features/_shell";
import { planActionCard } from "../../../features/first-session/action-card";
import { getAvailability } from "../../../features/ultimate-demo/availability";
import { manifest } from "../../../features/ultimate-demo/manifest";
import { DEMO_EVENTS } from "../../../features/ultimate-demo/sample";
import { Availability } from "../../../features/ultimate-demo/ui";
import SamplePage from "../../../app/sample/page";
import { MemberFrame } from "../../../lib/member/ui";
import { servedPath } from "../../../lib/release";
import { approved } from "../../../lib/household/copy";
import { OPEN_GROUPS } from "../../helpers/switch-state";
import { memberMenu } from "../../../lib/member/menu";

afterEach(() => vi.unstubAllEnvs());

it.each(["r0", "r1"])("matches the %s sample and catalogue to the routes actually served", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  // As the build sets it (next.config.mjs, from dashboardApprovals()): the wording groups the register opens.
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", OPEN_GROUPS.join(","));
  const entries = getAvailability(getCapabilities());
  const html = renderToStaticMarkup(<MemberFrame title="Example"><Availability entries={entries} /></MemberFrame>);
  expect(html).toContain('href="/sample"');
  // The household plan is linked on r1 only: from the old link row while it shows, from the side menu once it opens.
  const menuOpen = approved("menu");
  expect(menuOpen).toBe(OPEN_GROUPS.includes("menu"));
  expect(html.includes('href="/library/household"')).toBe(release === "r1" && !menuOpen);
  if (menuOpen) {
    const menu = memberMenu({ served: (href) => !!servedPath(href), approved, featureOpen: (slug) => !!getCapability(slug, false) });
    const hrefs = [...menu.top, ...(menu.today ? [menu.today] : []), ...menu.sections.flatMap((section) => section.items)].map((item) => item.href);
    expect(hrefs.some((href) => href === "/library/household" || href.startsWith("/library/household#"))).toBe(release === "r1");
    expect(hrefs.filter((href) => href === "/library/academy")).toHaveLength(release === "r1" && academyOpens("/library/academy") ? 1 : 0);
    for (const href of hrefs) expect(servedPath(href.split("#")[0]), href).toBe(href.split("#")[0]);
  }
  // The old link row goes once the side menu opens (the "menu" wording group, as the build sets it from the register).
  // While it shows, it has the academy only while it is served (lib/academy/open.mjs), and never on r0.
  expect(html.includes('aria-label="Member library"')).toBe(!menuOpen);
  expect(html.match(/href="\/library\/academy"/g)?.length ?? 0).toBe(release === "r1" && academyOpens("/library/academy") && !menuOpen ? 1 : 0);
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
