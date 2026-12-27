import React from "react";
import ts from "typescript";
import { NextRequest } from "next/server";
import { shouldServe } from "../../../lib/launch";
import { middleware } from "../../../middleware";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, existsSync } from "node:fs";
import { it, expect, vi, beforeEach } from "vitest";
import { journeys, choiceDestination, agreementRoute } from "../../../app/library/tools/family-worries/journeys";
import { capabilityVisible, createCatalogue } from "../../../features/_shell/catalogue";
import { manifest as companion } from "../../../features/ai-companion-boundaries/manifest";
import { schoolRule } from "../../../features/ai-at-home/guidance";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));

const mocks = vi.hoisted(() => ({ guard: vi.fn(), capability: vi.fn() }));
vi.mock("../../../lib/guard", () => ({ requireLibraryAccess: mocks.guard }));
vi.mock("../../../features/_shell", () => ({ getCapability: mocks.capability }));
import FamilyWorriesPage from "../../../app/library/tools/family-worries/page";
import ToolsPage from "../../../app/library/tools/page";

beforeEach(() => { vi.unstubAllEnvs(); vi.stubEnv("LAUNCH_ALL", "0"); vi.clearAllMocks(); mocks.guard.mockResolvedValue(undefined); mocks.capability.mockReturnValue(undefined); });

it("keeps the ordinary tools entrance and new route behind the existing guard", async () => {
  const hub = renderToStaticMarkup(await ToolsPage());
  expect(hub).toContain('href="/library/tools/family-worries"');
  expect(hub).toContain('href="/library/tools/screen-routine"');
  expect(mocks.guard).toHaveBeenCalledTimes(1);
  mocks.guard.mockRejectedValueOnce(new Error("access denied"));
  await expect(FamilyWorriesPage()).rejects.toThrow("access denied");
  expect(mocks.capability).not.toHaveBeenCalled();
});

it("renders every numbered concern, fixed keyboard-operable choices, return links and next actions", async () => {
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  expect(journeys.map((row) => row.id)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
  for (const row of journeys) {
    expect(html).toContain(`href="#worry-${row.id}"`);
    expect(html).toContain(`aria-labelledby="title-${row.id}"`);
    expect(row.choices.length).toBeGreaterThanOrEqual(2);
    for (const choice of row.choices) {
      expect(html).toContain(choiceDestination(choice, false).next);
      expect(choice.href).toMatch(/^(\/(library|emergency|guides\/hacked-account-or-lost-phone)|https:\/\/)/);
    }
  }
  expect(html).toContain('id="top"');
  expect(html.match(/<summary/g)?.length).toBeGreaterThanOrEqual(journeys.reduce((n, row) => n + row.choices.length, 0));
  expect(html).not.toMatch(/<(input|textarea|form|iframe|script)\b/);
  expect(html).toContain("browser may retain history");
});

it("uses actual registered availability and a usable fallback for every unavailable tool", async () => {
  const unavailable = renderToStaticMarkup(await FamilyWorriesPage());
  expect(unavailable).not.toContain('href="/library/x/');
  expect(unavailable).not.toContain("extra practice tool is unavailable");
  for (const row of journeys.filter((row) => row.capability)) {
    expect(mocks.capability).toHaveBeenCalledWith(row.capability!.slug, false);
    expect(row.choices.some((choice) => choice.href === "/emergency" || choice.action.length > 0)).toBe(true);
  }
  vi.stubEnv("LAUNCH_ALL", "1");
  mocks.capability.mockImplementation((slug) => slug === "ai-companion-boundaries" ? { manifest: {}, Screen: () => null } : undefined);
  const preview = renderToStaticMarkup(await FamilyWorriesPage());
  expect(preview).toContain('href="/library/x/ai-companion-boundaries"');
  expect(preview).not.toContain('href="/library/x/situation-help"');
  expect(mocks.capability).toHaveBeenCalledWith("ai-companion-boundaries", true);
});

it("never links Help by situation, even with every capability open: its worries go to pages with the steps", async () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  mocks.capability.mockReturnValue({ manifest: {}, Screen: () => null });
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  expect(html).not.toContain("situation-help");
  expect(journeys.some((row) => row.capability?.slug === "situation-help")).toBe(false);
  // Worry 8 goes to Find official help; worry 17 to the free lost phone and hacked account guide (worry answers).
  for (const [id, href] of [[8, "/emergency"], [17, "/guides/hacked-account-or-lost-phone"]] as const) {
    const section = html.slice(html.indexOf(`id="worry-${id}"`), html.indexOf(`id="worry-${id + 1}"`));
    expect(section).toContain(`href="${href}"`);
    expect(section).not.toContain("extra practice tool is unavailable");
  }
});

it("keeps Help by situation closed in every release, and sends money, lost phone and locked account worries to a page that has the steps", async () => {
  for (const release of ["r0", "r0m", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(shouldServe("/library/x/situation-help", undefined), release).toBe(false);
    expect((await middleware(new NextRequest("https://example.invalid/library/x/situation-help"))).status, release).toBe(404);
  }
  // Even where every built tool is on, this page never links to it.
  vi.stubEnv("LAUNCH_ALL", "1");
  mocks.capability.mockImplementation((slug) => ({ manifest: { slug }, Screen: () => null }));
  expect(renderToStaticMarkup(await FamilyWorriesPage())).not.toContain("situation-help");
  const routed = journeys.flatMap((row) => row.choices).filter((choice) => choice.routeGroup);
  expect(routed.map((choice) => choice.routeGroup)).toEqual(["money", "device", "account"]);
  const guide = "/guides/hacked-account-or-lost-phone";
  for (const preview of [true, false]) expect(routed.map((choice) => choiceDestination(choice, preview).href)).toEqual(["/emergency", guide, guide]);
  for (const release of ["r0", "r0m", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(shouldServe(guide, undefined), release).toBe(true);
  }
  expect(JSON.stringify(journeys)).not.toMatch(/navigator/i);
  // The card this answer names must exist on the emergency page.
  expect(routed[0].action).toContain("“A scam, fraud, or money lost”");
  expect(readFileSync("app/emergency/page.tsx", "utf8")).toContain("<h3>A scam, fraud, or money lost</h3>");
});

it("serves ordinary entitled navigation separately from preview-only features and legacy guides", async () => {
  const normal = renderToStaticMarkup(await FamilyWorriesPage());
  expect(renderToStaticMarkup(await ToolsPage())).toContain('href="/library/tools/family-worries"');
  expect(normal).toContain('id="worry-21"');
  expect(normal).not.toContain('href="/library/playbooks/');
  expect(normal).not.toContain('href="/library/x/');
  for (const row of journeys) for (const choice of row.choices) {
    const target = choiceDestination(choice, false).href;
    if (target.startsWith("/")) expect(shouldServe(new URL(target, "https://example.invalid").pathname, undefined), target).toBe(true);
  }
  mocks.capability.mockReturnValue({ Screen: () => null });
  expect(renderToStaticMarkup(await FamilyWorriesPage())).not.toContain('href="/library/x/');
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(renderToStaticMarkup(await FamilyWorriesPage())).toContain('href="/library/playbooks/');
});

it("provides existing official account, lost-device and regional money routes when tools are unavailable", async () => {
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  for (const host of ["support.google.com", "support.apple.com", "stopthinkfraud.campaign.gov.uk", "www.scotland.police.uk", "www.reportfraud.police.uk"]) expect(html).toContain(host);
  expect(html).toContain("No region is assumed here");
  expect(html).toContain("Reference dated 2026-11-27");
});

it("retains the real shell held/withdrawn boundary even in preview", () => {
  const entries = createCatalogue([{ directory: companion.slug, manifest: companion }]);
  expect(entries.get(companion.slug)?.manifest).toEqual(companion);
  expect(capabilityVisible(companion, false)).toBe(false);
  expect(capabilityVisible(companion, true)).toBe(true);
  for (const reviewStatus of ["held", "withdrawn"] as const) {
    expect(capabilityVisible({ ...companion, reviewStatus }, true)).toBe(false);
    expect(capabilityVisible({ ...companion, reviewStatus }, false)).toBe(false);
  }
});

it("resolves indexes, details and ordinary destinations without mistaking an index for a slug", () => {
  const tools = JSON.parse(readFileSync("lib/member/data/tools.json", "utf8"));
  const emergency = readFileSync("app/emergency/page.tsx", "utf8");
  function existing(href: string): boolean {
    if (href.startsWith("https:")) return emergency.includes(`href="${href}"`)
      || href === "https://www.gov.uk/contact-police" && readFileSync("68_AI_Safety_Course_Source_Recheck_Log.md", "utf8").includes("S12 | GOV.UK contact police page, `" + href + "`");
    const url = new URL(href, "https://example.invalid");
    const [, , category, slug] = url.pathname.split("/");
    if (url.pathname === "/library" || url.pathname === "/emergency" || url.pathname === "/library/platforms") return existsSync(`app${url.pathname}/page.tsx`);
    if (url.pathname.startsWith("/guides/")) return existsSync(`content${url.pathname}.mdx`);
    if (category === "playbooks" || category === "platforms") return !!slug && existsSync(`content/${category}/${slug}.mdx`);
    if (category === "tools") return tools.some((tool: { id: string }) => tool.id === slug);
    return false;
  }
  for (const row of journeys) for (const choice of row.choices) for (const preview of [false, true]) {
    const target = choiceDestination(choice, preview).href;
    expect(existing(target), target).toBe(true);
  }
  expect(existing("/library/platforms")).toBe(true);
  expect(existing("/library/platforms/no-such-platform")).toBe(false);
  expect(existing("/library/no-such-route")).toBe(false);
  for (const row of journeys.filter((row) => row.capability)) expect(existsSync(`features/${row.capability!.slug}/manifest.ts`)).toBe(true);
});

it("credits the existing exact-task school rule instead of replacing its permission logic", () => {
  expect(schoolRule("homework", "missing", "hint")).toContain("ask the teacher");
  expect(schoolRule("homework", "prohibited", "hint")).toContain("without AI");
  expect(schoolRule("homework", "bounded", "feedback")).toContain("feedback on a draft");
  const row = journeys.find((row) => row.id === 5)!;
  expect(row.capability).toBeUndefined(); // ai-at-home withdrawn in the focused release
  expect(row.choices[1].action).toContain("For this explanation task");
});

function rowMarkup(html: string, id: number) {
  return html.split(`id="worry-${id}"`)[1]?.split("</section>")[0] ?? "";
}

it("hands each bedtime choice to the sibling's exact scoped agreement route", async () => {
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  for (const id of [1, 2]) {
    const row = journeys.find((row) => row.id === id)!;
    expect(rowMarkup(html, id)).toContain(`href="${agreementRoute(id)}"`);
    expect(rowMarkup(html, id)).not.toContain('href="/library/family-agreement"');
    expect(row.review).toMatch(/seven days/);
  }
  expect(journeys[0].choices[1].href).toBe("/library?agreement=shorts");
  expect(journeys[1].choices[0].action).toContain("manually try");
});

it("makes the primary companion choice deliver eligible practice or accurately named support", async () => {
  const fallback = rowMarkup(renderToStaticMarkup(await FamilyWorriesPage()), 7);
  expect(fallback).toContain("Official human support");
  expect(fallback).not.toContain("practice unavailable");
  expect(fallback).not.toContain("Adult fictional companion practice");
  expect(fallback).toContain('href="/emergency"');
  vi.stubEnv("LAUNCH_ALL", "1");
  mocks.capability.mockImplementation((slug) => slug === "ai-companion-boundaries" ? { Screen: () => null } : undefined);
  const eligible = rowMarkup(renderToStaticMarkup(await FamilyWorriesPage()), 7).split("</details>")[0];
  expect(eligible).toContain("Adult fictional companion practice");
  expect(eligible).toContain('href="/library/x/ai-companion-boundaries"');
  expect(eligible).not.toContain("Find official human support");
});

it("keeps device, account and money routes stable when a display label is translated", async () => {
  const choices = journeys.flatMap((row) => row.choices).filter((choice) => choice.routeGroup);
  const labels = choices.map((choice) => choice.label);
  try {
    choices.forEach((choice, i) => { choice.label = `Choix ${i}`; });
    const html = renderToStaticMarkup(await FamilyWorriesPage());
    const recovery = rowMarkup(html, 17).split("</details>");
    expect(recovery[0]).toContain("Apple Find My");
    expect(recovery[0]).not.toContain("Recover sign-in access");
    expect(recovery[1]).toContain("Recover sign-in access");
    expect(rowMarkup(html, 8)).toContain("stopthinkfraud.campaign.gov.uk");
  } finally { choices.forEach((choice, i) => { choice.label = labels[i]; }); }
});

it("delivers concrete early-years, ID, toy/watch and cost decisions without collecting data", () => {
  const text = (id: number) => JSON.stringify(journeys.find((row) => row.id === id));
  expect(text(3)).toMatch(/grandparent/);
  expect(text(3)).toMatch(/credits/);
  expect(text(3)).toMatch(/profile/);
  expect(text(14)).toMatch(/documented alternative/);
  expect(text(14)).toMatch(/Unsolicited/);
  expect(text(14)).toMatch(/defer/);
  expect(text(15)).toMatch(/Before buying/);
  expect(text(15)).toMatch(/Before handing down/);
  expect(text(15)).toMatch(/server copies/);
  expect(text(11)).toContain("£6");
  expect(text(13)).toMatch(/school crest/i);
  expect(text(17)).toMatch(/No passwords or recovery codes/);
});

it("keeps sensitive rehearsal inert and gives distinct roles only existing official-help exits", async () => {
  for (const id of [18, 19, 20, 21]) {
    const row = journeys.find((row) => row.id === id)!;
    expect(row.task).toBe("");
    expect(row.review).toBe("");
    expect(row.capability).toBeUndefined();
    for (const choice of row.choices) {
      if (id === 20) expect(choice.action.length).toBeGreaterThan(0);
      else expect(choice.action).toBe("");
      expect(choice.href).toMatch(/^(https:\/\/|\/emergency|\/library\/platforms)/);
    }
  }
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  expect(html).toContain("I passed on a bullying post");
  expect(html).toContain("It may involve an intimate image");
  expect(html).not.toMatch(/SIM-(03-B|05-A|06-B|10-[ABC])|CUR-10|\/academy\/(sim|lesson)/);
  const source = readFileSync("app/library/tools/family-worries/page.tsx", "utf8") + readFileSync("app/library/tools/family-worries/journeys.ts", "utf8");
  const forbidden = new Set(["localStorage", "sessionStorage", "fetch", "navigator", "useEffect", "onSubmit"]);
  const identifiers: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node) && forbidden.has(node.text)) identifiers.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile("page.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  expect(identifiers).toEqual([]);
});

it("uses distinct existing specialist destinations with the generic official signpost as fallback", async () => {
  const emergency = readFileSync("app/emergency/page.tsx", "utf8");
  const html = renderToStaticMarkup(await FamilyWorriesPage());
  for (const id of [19, 21]) {
    const row = journeys.find((row) => row.id === id)!;
    if (id === 19) expect(row.choices.map((choice) => choice.href)).toEqual(Array(2).fill("/emergency#child-threatened"));
    else expect(row.choices[0].href).not.toBe(row.choices[1].href);
    for (const choice of row.choices) {
      // An emergency page section (A18 F12, 25 Dec): the anchor must exist there. Otherwise the same outside service.
      if (choice.href.startsWith("/emergency#")) expect(emergency).toContain(`id="${choice.href.slice("/emergency#".length)}"`);
      else expect(emergency).toContain(`href="${choice.href}"`);
      expect(rowMarkup(html, id)).toContain(`href="${choice.href}"`);
    }
    expect(rowMarkup(html, id)).toContain('href="/emergency"');
  }
  // Row 20 is a bystander, not the depicted person's removal request or an abuse diagnosis.
  const [bullying, image] = journeys[19].choices;
  expect(bullying.href).toBe("/library/platforms");
  expect(bullying.action).toContain("Report it to the platform first");
  expect(bullying.action).toContain("optional UK route for ages 13 and over");
  expect(bullying.action).toContain("non-criminal harmful content");
  expect(bullying.action).toContain("limited basis");
  expect(bullying.action).toContain("does not take sexual-image reports involving under-18s");
  expect(bullying.action).toContain("If under 13, use platform reporting and Childline (under-19s)");
  expect(bullying.action).toContain("outside the UK, use platform reporting and local official support");
  expect(image.href).toBe("https://www.gov.uk/contact-police");
  const bystanderSource = readFileSync("content/playbooks/cyberbullying.mdx", "utf8");
  const policeSource = readFileSync("68_AI_Safety_Course_Source_Recheck_Log.md", "utf8");
  expect(policeSource).toContain(image.href);
  const noCopy = "do not save, screenshot, copy, download or forward the image itself";
  expect(bystanderSource).toContain("Don't open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18");
  expect(image.action).toContain(noCopy);
  expect(image.action).toContain("If it shows another child, report it to the police");
  expect(image.action).toContain("UK non-emergency: 101");
  expect(image.action).toContain("Outside the UK, use your local police contact route");
  expect(image.action).toContain("not an image-removal service");
  expect(image.href + image.action).not.toMatch(/ceop|report-remove|contact the (child|person)|send (an|the) image/i);
  for (const choice of [bullying, image]) expect(choice.action).toContain("Immediate danger in the UK: 999");
  for (const preview of ["0", "1"]) {
    vi.stubEnv("LAUNCH_ALL", preview);
    const row = rowMarkup(renderToStaticMarkup(await FamilyWorriesPage()), 20);
    expect(row).toContain('href="/library/platforms"');
    expect(row).toContain('href="https://www.gov.uk/contact-police"');
    expect(row).toContain('href="/emergency"');
    expect(row).not.toMatch(/ceop|report-remove|\/academy\//i);
    expect(row).toContain(noCopy);
    expect(row).toContain("UK non-emergency: 101");
    expect(row).toContain("ages 13 and over");
  }
});

it("shows parents no internal or editorial note, and names a practice tool only where its link is shown", async () => {
  const notes = /editorial|remains? (held|excluded|required)|safeguarding review|before release|unavailable here|practice unavailable|(voice|secrecy) rehearsal|held pile-on/i;
  const text = (html: string) => html.replace(/<[^>]+>/g, " ");
  const closed = renderToStaticMarkup(await FamilyWorriesPage());
  expect(text(closed)).not.toMatch(notes);
  // Game coins: no "Use the cost lab" while the cost lab has no link here, and the same for the earnings practice.
  expect(rowMarkup(closed, 11)).not.toContain("cost lab");
  expect(rowMarkup(closed, 11)).toContain("Write item coins, bundles needed, pounds charged and leftover coins on paper.");
  expect(rowMarkup(closed, 16)).not.toContain("earnings practice");
  vi.stubEnv("LAUNCH_ALL", "1");
  mocks.capability.mockImplementation((slug) => ({ manifest: { slug }, Screen: () => null }));
  const open = renderToStaticMarkup(await FamilyWorriesPage());
  expect(text(open)).not.toMatch(notes);
  expect(rowMarkup(open, 11)).toContain("Use the cost lab for fictional bundles");
  expect(rowMarkup(open, 11)).toContain('href="/library/x/real-cost-lab"');
});
