import React, { type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { middleware } from "../middleware";
import { isLaunchPath } from "../lib/launch";
import { FREE_SITE_PATHS, FREE_SITE_PREFIXES, isFreeSitePath } from "../lib/release";
import { brand } from "../lib/brand";
import { byType } from "../lib/content";
import { getPlatformCatalogue } from "../lib/catalogue";
import { getConversations, getCourses, getTools } from "../lib/member/content";
import { getPlatformEntries } from "../lib/topics/platforms";
import { getEvidenceCards } from "../lib/trust/evidence";
import { MemberFrame } from "../lib/member/ui";
import LibraryLayout from "../app/library/layout";
import { Mdx } from "../components/Mdx";
import { sitemapPaths } from "../app/sitemap";
import { FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import { publicFacts } from "../lib/first-phone/plan";
import { claims } from "../content/claims/register.json";
import { checkRenderedClaims } from "../scripts/gate/rendered-claims.mjs";
import { auditPage, parsePage } from "../scripts/content/free-launch-link-audit.mjs";

// Static rendering has no mounted App Router. Keep real redirects and fail on navigation during render.
vi.mock("next/navigation", async original => ({
  ...await original<typeof import("next/navigation")>(),
  useRouter: () => ({ push: () => { throw new Error("Unexpected navigation while rendering"); } }),
}));
vi.mock("../lib/auth/session", () => ({
  authConfigured: () => false,
  getAdultSession: async () => ({ status: "authenticated", user: { id: "adult", email: "adult@example.invalid", hasPaidPurchase: true } }),
}));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/billing/account", () => ({
  accountPurchases: async () => [{ id: "test", tier: "system", amount_pence: 7900, paid_at: "2026-01-01", period_end: "2027-01-01", currency: "GBP" }],
  refundEligible: () => false,
}));
vi.mock("../lib/billing/membership-account", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/billing/membership-account")>()),
  memberSubscription: async () => null,
}));
vi.mock("../lib/billing/refund", () => ({ refundablePurchase: async () => null }));

// React 18 static rendering can't await a nested server component. Compile the real
// MDX with the wrapper's own options and components, then render it in each mode.
const compiled = new Map<string, ReactElement>();
vi.mock("next-mdx-remote/rsc", () => ({
  MDXRemote: ({ source }: { source: string }) => {
    const body = compiled.get(source);
    if (!body) throw new Error("Missing compiled MDX");
    return body;
  },
}));
const example = "[Closed](/library/playbooks/grooming?from=guide#help) [Open](/library?agreement=shorts#plan) [Official](https://example.org/)";
beforeAll(async () => {
  vi.stubGlobal("React", React);
  const { MDXRemote } = await vi.importActual<typeof import("next-mdx-remote/rsc")>("next-mdx-remote/rsc");
  for (const source of [example, ...[...byType("platform"), ...byType("guide")].map((d) => d.body)]) {
    const remote = Mdx({ source }).props.children;
    compiled.set(source, await MDXRemote(remote.props));
  }
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY"]) vi.stubEnv(key, "");
});
afterEach(() => vi.unstubAllEnvs());

const origin = new URL(brand.url).origin;
const status = (path: string) => middleware(new NextRequest(new URL(path, origin))).status;
const held = [
  "/family-pact", "/library/academy", "/library/academy/adults", "/library/academy/8-10/ask-before-you-tap",
  "/course", "/course/record", "/course/the-voice-and-the-ask/paper", "/for-schools/family-challenge",
  "/library/family-agreement", "/library/x/academy", "/library/playbooks/grooming",
];

describe("child-facing and closed pages", () => {
  it("holds direct and nested routes in R0 and ordinary R1, preserving preview and the course-only study", () => {
    for (const path of held) {
      expect(isLaunchPath(path), path).toBe(false);
      expect(isFreeSitePath(path), path).toBe(false);
      expect(status(path + "/"), path).toBe(404);
    }
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const path of held) expect(status(path), path).toBe(404);
    vi.stubEnv("KEEPWISE_STUDY", "1");
    for (const path of held) expect(status(path), path).toBe(path.startsWith("/course") ? 200 : 404);
    vi.stubEnv("KEEPWISE_STUDY", "");
    vi.stubEnv("LAUNCH_ALL", "1");
    for (const path of held) expect(status(path), path).toBe(200);
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const path of held) expect(status(path), path).toBe(404);
  });

  it("only links the platform guides to the ten playbooks when those routes are open", () => {
    const playbookLinks = () => byType("platform").flatMap(({ body }) => {
      const html = renderToStaticMarkup(<Mdx source={body} />);
      return Array.from(html.matchAll(/href="(\/library\/playbooks\/[^"]+)"/g), (match) => match[1]);
    });
    expect(playbookLinks()).toEqual([]);
    vi.stubEnv("LAUNCH_ALL", "1");
    const links = playbookLinks();
    expect(links).toHaveLength(25);
    expect(new Set(links).size).toBe(10);

    vi.stubEnv("LAUNCH_ALL", "");
    for (const release of ["r0", "r1"]) {
      vi.stubEnv("KEEPWISE_RELEASE", release);
      expect(playbookLinks(), release).toEqual([]);
      for (const href of new Set(links)) expect(status(href), href).toBe(404);
    }
  });

  it("does not direct members to read a playbook when only its topic is shown", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const { slug, body } of byType("platform")) {
      if (!body.includes("/library/playbooks/")) continue;
      const page = parsePage(renderToStaticMarkup(<Mdx source={body} />));
      const topics = page.querySelectorAll("h2").find((heading: { text: string }) => heading.text === "Related topics");
      const list = topics?.nextElementSibling;
      expect(list?.tagName, slug).toBe("UL");
      vi.stubEnv("LAUNCH_ALL", "1");
      const linked = parsePage(renderToStaticMarkup(<Mdx source={body} />));
      vi.stubEnv("LAUNCH_ALL", "");
      const playbooks = linked.querySelectorAll('a[href^="/library/playbooks/"]');
      expect(playbooks.length, slug).toBeGreaterThan(0);
      for (const link of playbooks) {
        expect(list?.text, slug).toContain(link.text);
      }
    }
  });

  it("keeps link text, live deep links and external links, restoring held links only when served", () => {
    const render = () => renderToStaticMarkup(<MemberFrame title="Test"><Mdx source={example} /></MemberFrame>);
    const html = render();
    expect(html).toContain("Closed");
    expect(html).not.toContain("/library/playbooks/");
    expect(html).not.toContain("/library/academy");
    expect(html).toContain('href="/library?agreement=shorts#plan"');
    expect(html).toContain('href="https://example.org/"');
    for (const mode of ["LAUNCH_ALL", "KEEPWISE_PREVIEW"]) {
      vi.stubEnv(mode, "1");
      expect(render()).toContain('href="/library/playbooks/grooming?from=guide#help"');
      expect(render()).toContain('href="/library/academy"');
      vi.stubEnv(mode, "");
    }
  });
});

type Page = (props: { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string>> }) => ReactElement | Promise<ReactElement>;
const pages = import.meta.glob<{ default: Page }>("../app/**/page.tsx");
const slugs: Record<string, string[]> = {
  "/checkout": ["system"],
  "/apps": getPlatformEntries().map((p) => p.slug),
  "/guides": byType("guide").map((g) => g.slug),
  "/trust/evidence": getEvidenceCards().map((c) => c.slug),
  "/library/platforms": getPlatformCatalogue().map((p) => p.slug),
  "/library/courses": getCourses().map((c) => c.id),
  "/library/practice": getConversations().map((c) => c.id),
  "/library/tools": getTools().map((t) => t.id),
};

it.each(["r0", "r1"])("%s renders no internal anchor to a closed or held page", async (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const failures: string[] = [];
  const paths = new Set<string>();
  for (const file of Object.keys(pages)) {
    const path = file.slice("../app".length, -"/page.tsx".length) || "/";
    if (!path.includes("[") && status(path) === 200) paths.add(path);
  }
  for (const [base, ids] of Object.entries(slugs)) {
    for (const id of ids) if (status(base + "/" + id) === 200) paths.add(base + "/" + id);
  }
  expect(paths.has("/checkout/system")).toBe(release === "r1");
  expect(paths.has("/library/platforms/tiktok")).toBe(release === "r1");
  expect(paths.has("/guides/first-iphone")).toBe(true);
  if (release === "r0") {
    for (const path of [...FREE_SITE_PATHS, ...sitemapPaths(false)]) expect(paths.has(path), path).toBe(true);
    for (const prefix of FREE_SITE_PREFIXES) {
      expect([...paths].some(path => path.startsWith(prefix + "/")), `No pages audited under ${prefix}/`).toBe(true);
    }
  }
  // The member dashboard also serves two agreement screens selected by query.
  const screens = [...paths];
  if (release === "r1") screens.push("/library?agreement=shorts", "/library?agreement=bedtime");
  for (const screen of screens) {
    const { pathname: path, searchParams } = new URL(screen, origin);
    const base = path.slice(0, path.lastIndexOf("/"));
    const slug = path.slice(base.length + 1);
    const route = path === "/checkout/system" ? "/checkout/[tier]" : path;
    const file = `../app${route === "/" ? "" : route}/page.tsx`;
    const { default: Page } = await (pages[file] ?? pages[`../app${base}/[slug]/page.tsx`])();
    if (path === "/account/receipt") searchParams.set("purchase", "test");
    let page = await Page({ params: Promise.resolve({ slug, tier: slug }), searchParams: Promise.resolve(Object.fromEntries(searchParams)) });
    if (screen === "/library") page = await (page.type as () => Promise<ReactElement>)();
    let html = renderToStaticMarkup(path.startsWith("/library") ? <LibraryLayout>{page}</LibraryLayout> : page);
    // The server sends the waiting state. Also check the plan assembled in the browser after /start.
    if (release === "r0" && path === "/plan") {
      const plan = assemblePlan(publicFacts, { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] });
      html += renderToStaticMarkup(<FirstPhonePlanView plan={plan} isMember={false} sales={false} />);
    }
    const served = (target: string) => paths.has(target) || (target.startsWith("/api/") && status(target) === 200);
    const document = parsePage(html);
    failures.push(...auditPage(screen, document, origin, served, release === "r0"));
    // The browser gate runs the ordinary launch build. Check R0-specific copy here too.
    if (release === "r0") failures.push(...checkRenderedClaims(screen, document.structuredText, claims));
  }
  expect(failures).toEqual([]);
  if (release === "r0") console.log(`R0 launch audit passed on ${screens.length} pages.`);
});
