import React, { type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getAdultSession } from "../lib/auth/session";
import { serve as middleware } from "../middleware";
import { isLaunchPath, LAUNCH_PATHS, RENEWAL_PATH } from "../lib/launch";
import { FREE_SITE_PATHS, FREE_SITE_PREFIXES, isFreeSitePath, servedPath } from "../lib/release";
import { checkoutPath, SUBSCRIPTION_BILLING_READY } from "../lib/checkout";
import { localBillingUrl } from "../lib/billing/local";
import { isOfferedPlan, isPlan, plans } from "../lib/pricing";
import { syncDisclosed, syncLive } from "../lib/sync/switch";
import type { CapabilityManifest } from "../contracts/capability";
import { capabilityVisible } from "../features/_shell/catalogue";
import { ACADEMY_OPEN, academyOpens } from "../lib/academy/open.mjs";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { dashboardApprovals } from "../lib/household/approval.mjs";
import { COURSE_OPEN, pendingOpen } from "./helpers/switch-state";
import { brand } from "../lib/brand";
import { byType } from "../lib/content";
import { getPlatformCatalogue } from "../lib/catalogue";
import { getConversations, getCourses, getTools } from "../lib/member/content";
import { getPlatformEntries } from "../lib/topics/platforms";
import { getEvidenceCards } from "../lib/trust/evidence";
import { MemberFrame } from "../lib/member/ui";
import RootLayout from "../app/layout";
import LibraryLayout from "../app/library/layout";
import { Mdx } from "../components/Mdx";
import { precompileMdx } from "./helpers/mdx";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import robots from "../app/robots";
import sitemap, { sitemapPaths } from "../app/sitemap";
import { FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import { publicFacts } from "../lib/first-phone/plan";
import { claims } from "../content/claims/register.json";
import { checkRegister } from "../scripts/claims-check.mjs";
import { checkRenderedClaims, publicRoutes } from "../scripts/gate/rendered-claims.mjs";
import { affectedRoutes, routeFromPageFile } from "../scripts/gate/routes.mjs";
import { auditPage, parsePage } from "../scripts/content/free-launch-link-audit.mjs";
import { loose } from "./helpers/phone-numbers";
import { openPractice } from "../lib/academy/practice-library";
import { TRACKS } from "../lib/academy/tracks";
import { ADVANCED_TRACKS } from "../lib/academy/advanced";
import { SESSION_ROUTES } from "../components/course/sessions";

// Static rendering has no mounted App Router. Keep real redirects and fail on navigation during render.
vi.mock("next/navigation", async original => ({
  ...await original<typeof import("next/navigation")>(),
  useRouter: () => ({ push: () => { throw new Error("Unexpected navigation while rendering"); } }),
}));
// Pages that open with their switches (the guide check list, dated guides) ask for a request; outside Next there is none.
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), connection: async () => undefined }));
// Static R1 rendering includes the deletion page. This adult has no erasure receipt.
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => Object.assign(new Map(), { getAll: () => [] }) }));
vi.mock("../lib/auth/session", () => ({
  authConfigured: () => false,
  getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult", email: "adult@example.invalid", hasPaidPurchase: true } })),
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

// Content bodies are precompiled by the test setup. Compile the inline example the same way.
const example = "[Closed](/library/playbooks/grooming?from=guide#help) [Open](/library?agreement=shorts#plan) [Official](https://example.org/)";
beforeAll(async () => {
  vi.stubGlobal("React", React);
  await precompileMdx(example);
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY"]) vi.stubEnv(key, "");
  // The groups the build opens (next.config.mjs), so a page that waits for its group answers as it would once built.
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", dashboardApprovals());
});
afterEach(() => vi.unstubAllEnvs());

const origin = new URL(brand.url).origin;
const status = (path: string) => middleware(new NextRequest(new URL(path, origin))).status;
const held = [
  "/family-pact", "/library/academy", "/library/academy/adults", "/library/academy/8-10/ask-before-you-tap",
  "/library/academy/practice", "/library/academy/8-10/practice/sim-09-a", "/library/academy/missions", "/library/academy/8-10/missions/mis-09-a",
  "/course", "/course/record", "/course/the-voice-and-the-ask/paper", "/for-schools/family-challenge",
  "/library/family-agreement", "/library/x/academy", "/library/playbooks/grooming",
];

// These tests render every public page, which takes over 4 seconds on a quiet machine. The usual limit is 5.
vi.setConfig({ testTimeout: 30_000 });

describe("child-facing and closed pages", () => {
  it("holds direct and nested routes in R0 and ordinary R1, preserving preview and the course-only study", () => {
    // A held page opens only by its own switch: the course with /course's launch line, an academy page by its approval
    // (lib/academy/open.mjs). Opened, it is served on the members site and still never on the free site (R0).
    const opens = (path: string) => (COURSE_OPEN && /^\/course(\/|$)/.test(path)) || academyOpens(path);
    expect(held.filter(opens).every((path) => /^\/(course|library\/academy)(\/|$)/.test(path))).toBe(true);
    for (const path of held) {
      expect(isLaunchPath(path), path).toBe(opens(path));
      expect(isFreeSitePath(path), path).toBe(false);
      expect(status(path + "/"), path).toBe(opens(path) ? 200 : 404);
    }
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const path of held) expect(status(path), path).toBe(opens(path) ? 200 : 404);
    vi.stubEnv("KEEPWISE_STUDY", "1");
    for (const path of held) expect(status(path), path).toBe(path.startsWith("/course") || opens(path) ? 200 : 404);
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
    // The old link row shows only while the menu group is closed (the side menu replaces it); in it the academy link comes
    // back exactly when /library/academy is served. With the menu open there is no row, and so no academy link here.
    const menuOpen = dashboardApprovals().split(",").includes("menu");
    expect(html.includes('aria-label="Member library"')).toBe(!menuOpen);
    if (!menuOpen && academyOpens("/library/academy")) expect(html).toContain('href="/library/academy"');
    else expect(html).not.toContain("/library/academy");
    expect(html).toContain('href="/library?agreement=shorts#plan"');
    expect(html).toContain('href="https://example.org/"');
    for (const mode of ["LAUNCH_ALL", "KEEPWISE_PREVIEW"]) {
      vi.stubEnv(mode, "1");
      expect(render()).toContain('href="/library/playbooks/grooming?from=guide#help"');
      // Preview serves the academy: it is in the old link row, which shows only while the menu group is closed.
      if (!menuOpen) expect(render()).toContain('href="/library/academy"');
      else expect(render()).not.toContain('aria-label="Member library"');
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
  "/library/tools": getTools().filter((t) => t.fields).map((t) => t.id),
  ...switchedSlugs(),
};

/**
 * Dynamic addresses that their own switch opens, crawled and audited as pages like the rest: every course session and
 * its paper (/course on the launch list), and every ACADEMY_OPEN address with its track's list page. Closed, the
 * middleware answers 404 and they aren't crawled. A link to any other address under them is not served.
 */
function switchedSlugs(): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  const add = (path: string) => { const at = path.lastIndexOf("/"); (out[path.slice(0, at)] ??= new Set()).add(path.slice(at + 1)); };
  for (const { href } of COURSE_SESSIONS) if (href) { add(href); add(`${href}/paper`); }
  for (const address of ACADEMY_OPEN as readonly string[]) {
    // The address, and the track's list page above it (/library/academy/<track>, /library/advanced/<track>).
    add(address);
    add(address.split("/").slice(0, 4).join("/"));
  }
  return Object.fromEntries(Object.entries(out).map(([base, ids]) => [base, [...ids]]));
}

/** Awaits every async server component in a tree (React's static renderer can't), leaving everything else as it is. */
async function resolveServer(node: React.ReactNode): Promise<React.ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveServer));
  if (!React.isValidElement(node)) return node;
  const { type, props } = node as React.ReactElement<{ children?: React.ReactNode }>;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") return resolveServer(await (type as (p: unknown) => Promise<React.ReactNode>)(props));
  if (props.children === undefined) return node;
  return React.cloneElement(node, undefined, await resolveServer(props.children));
}

/**
 * The page file Next would serve for a dynamic address (a course session, an academy activity), with its params: the
 * match with the fewest dynamic segments, as Next prefers static segments. Every address crawled must have one.
 */
function matchPage(path: string) {
  const parts = path.split("/").filter(Boolean);
  const found = Object.keys(pages).flatMap((file) => {
    const segments = file.slice("../app/".length, -"/page.tsx".length).split("/").filter((s) => s && !/^\(.*\)$/.test(s));
    if (segments.length !== parts.length) return [];
    const params: Record<string, string> = {};
    for (const [i, segment] of segments.entries()) {
      const name = segment.match(/^\[([^.\]]+)\]$/)?.[1];
      if (name) params[name] = parts[i];
      else if (segment !== parts[i]) return [];
    }
    return [{ load: pages[file], params, dynamicCount: Object.keys(params).length }];
  }).sort((a, b) => a.dynamicCount - b.dynamicCount);
  expect(found.length, `no page file for ${path}`).toBeGreaterThan(0);
  return found[0];
}

async function renderScreen(screen: string, release: string, guest = false) {
  const { pathname: path, searchParams } = new URL(screen, origin);
  const base = path.slice(0, path.lastIndexOf("/"));
  const slug = path.slice(base.length + 1);
  const route = path === "/checkout/system" ? "/checkout/[tier]" : path;
  const file = `../app${route === "/" ? "" : route}/page.tsx`;
  const dynamic = pages[file] || pages[`../app${base}/[slug]/page.tsx`] ? null : matchPage(path);
  const { default: Page } = await (pages[file] ?? pages[`../app${base}/[slug]/page.tsx`] ?? dynamic?.load)!();
  if (path === "/account/receipt") searchParams.set("purchase", "test");
  const props = { params: Promise.resolve({ slug, tier: slug, ...dynamic?.params }), searchParams: Promise.resolve(Object.fromEntries(searchParams)) };
  let page: ReactElement;
  try {
    page = await Page(props);
  } catch (error) {
    // A members-only page sends a signed-out visitor to sign in and back (as /gift does once gifts are sold). That is
    // the screen they see, so it is checked instead: the redirect must go to sign-in and back to this exact address.
    const digest = String((error as { digest?: string }).digest ?? "");
    if (!guest || !digest.startsWith("NEXT_REDIRECT")) throw error;
    expect(digest.split(";")[2], screen).toBe(`/sign-in?next=${encodeURIComponent(path)}`);
    return renderScreen("/sign-in", release, guest);
  }
  // Under LAUNCH_ALL the hub is drawn in place; otherwise the page hands back the member home to render.
  if (screen === "/library" && typeof page.type === "function") page = await (page.type as () => Promise<ReactElement>)();
  // With the menu group open the layout wraps pages in MenuShell, an async server component: resolve it as the server would.
  let html = renderToStaticMarkup(path.startsWith("/library") ? await resolveServer(LibraryLayout({ children: page })) : page);
  // The server sends the waiting state. Also check the plan assembled in the browser after /start.
  if (path === "/plan" && (release === "r0" || guest)) {
    const plan = assemblePlan(publicFacts, { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] });
    html += renderToStaticMarkup(<FirstPhonePlanView plan={plan} isMember={false} sales={release !== "r0"} onKeep={guest ? vi.fn() : undefined} />);
  }
  return parsePage(html);
}

// Family guides cover school devices and schoolwork. Guard the institutional offer.
const schoolRoute = /[/-](?:school(?!-devices$)|schools|ptas?)\b/i;
const schoolOffer = [
  /\b(?:for schools and ptas|parent readiness offer|community briefing|school-wide access)\b/i,
  /\b(?:schools?|ptas?)[ -](?:offers?|services?|packs?|plans?|memberships?|subscriptions?|licences?|briefings?|workshops?|partnerships?|programmes?|pricing|enquir(?:y|ies))\b/i,
  /\b(?:keepwise|offers?|services?|support|training|workshops?|talks?|briefings?|packs?|memberships?) (?:for|to) (?:your )?(?:schools?|ptas?)\b/i,
  /\b(?:we|keepwise) (?:offer|provide|deliver|support|serve|work with|partner with)\b[^.!?]{0,80}\b(?:schools?|ptas?)\b/i,
  /\b(?:schools?|ptas?) can (?:book|join|subscribe|sign up|request)\b/i,
];

function promisesSchoolService(text: string) {
  const copy = text.replace(/\s+/g, " ");
  return schoolOffer.some(pattern => pattern.test(copy));
}

describe("school services stay on hold", () => {
  it.each(["/schools", "/for-schools/enquire", "/api/schools", "/school-offer", "/pricing/for-schools"])(
    "recognises a school destination at %s", path => expect(path).toMatch(schoolRoute),
  );

  it.each(["Request the school pack", "KeepWise for schools", "We offer workshops to schools", "See what we offer schools",
    "For schools and PTAs", "Schools can book a session"])(
    "recognises school service copy: %s", text => expect(promisesSchoolService(text)).toBe(true),
  );

  it.each(["r0", "r1"])("%s excludes school routes from both lists, middleware and search", release => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const paths = [
      ...FREE_SITE_PATHS, ...FREE_SITE_PREFIXES, ...LAUNCH_PATHS,
      ...sitemapPaths(release === "r1"), ...sitemap().map(entry => new URL(entry.url).pathname),
    ];
    expect(paths.filter(path => schoolRoute.test(path))).toEqual([]);
    for (const path of ["/schools", "/schools/offer", "/school-offer", "/for-schools", "/for-schools/enquire",
      "/for-schools/family-challenge", "/api/schools", "/skins/schools"]) {
      expect(isFreeSitePath(path), path).toBe(false);
      expect(isLaunchPath(path), path).toBe(false);
      expect(servedPath(path), path).toBeUndefined();
      const method = path === "/api/schools" ? "POST" : "GET";
      expect(middleware(new NextRequest(new URL(path, origin), { method })).status, path).toBe(404);
    }
  });

  it("renders the held free challenge with five labelled days and a printable checklist", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    await vi.mocked(getAdultSession).withImplementation(async () => ({ status: "absent", user: null }), async () => {
      const page = await renderScreen("/for-schools/family-challenge", "r0", true);
      expect(page.querySelector("main h1")?.text).toBe("The family week");
      expect(page.structuredText).toMatch(/free for any school.*no sign-up/i);
      expect(page.querySelector("form, input, textarea, select")).toBeNull();
      const days = page.querySelectorAll('nav[aria-label="The five days"] a');
      expect(days).toHaveLength(5);
      for (const [index, link] of days.entries()) {
        expect(link.getAttribute("href")).toMatch(/^#[a-z-]+$/);
        const section = page.querySelector(link.getAttribute("href"));
        const heading = section.querySelector("h2");
        expect(heading.id).toBeTruthy();
        expect(section.getAttribute("aria-labelledby")).toBe(heading.id);
        expect(heading.text).toMatch(new RegExp(`^Day ${index + 1}: .+`));
        expect(page.structuredText).toContain("☐ " + heading.text);
      }
      expect(page.querySelector('button[type="button"]:not([disabled])')?.text).toBe("Print the family week");
    });
  });
});

it("r0m keeps member links and hides Pricing in both desktop and mobile navigation", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0m");
  const header = parsePage(renderToStaticMarkup(<SiteHeader />));
  for (const selector of ["nav", "details"]) {
    const menu = header.querySelector(selector);
    expect(menu.querySelector('a[href="/library"]')?.text, selector).toBe("Library");
    expect(menu.querySelector('a[href="/account"]')?.text, selector).toBe("Your account");
    expect(menu.querySelector('a[href="/pricing"]'), selector).toBeNull();
  }
});

it.each(["r0", "r0m", "r1"])("%s renders no internal anchor to a closed or held page", async (release) => {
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
  expect(paths.has("/account/delete")).toBe(release !== "r0");
  expect(paths.has("/library/platforms/tiktok")).toBe(release !== "r0");
  // Members, no checkout: the member side is open and every way to buy is closed.
  if (release === "r0m") {
    for (const path of ["/pricing", "/gift", "/checkout/system"]) expect(paths.has(path), path).toBe(false);
    for (const path of ["/sign-in", "/account", "/library", "/founding"]) expect(paths.has(path), path).toBe(true);
  }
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
    const document = await renderScreen(screen, release);
    // Course sessions and ACADEMY_OPEN addresses are crawled above (switchedSlugs), so a mistyped one fails. A dynamic
    // /library/x page opened by its LAUNCH_PENDING line counts as served only while that line is on and the middleware
    // answers 200. Closed, nothing changes.
    const switchedOn = (target: string) => pendingOpen(new URL(target, origin).pathname);
    const served = (target: string) => paths.has(target) || (target.startsWith("/api/") && status(target) === 200)
      || (switchedOn(target) && status(target) === 200);
    failures.push(...auditPage(screen, document, origin, served, release === "r0"));
    // The browser gate runs the ordinary launch build. Check R0-specific copy here too.
    if (release === "r0") failures.push(...checkRenderedClaims(screen, document.structuredText, claims));
  }
  expect(failures).toEqual([]);
  if (release === "r0") console.log(`R0 launch audit passed on ${screens.length} pages.`);
  // Renders every page in the release; the member tools added more pages than fit the 5 s default.
}, 30_000);

/**
 * Every full number on the page outside a link. Two named exceptions:
 * - the line beside the buy buttons (components/BuyBox.tsx) keeps its Northern Ireland number, 028 9065 0222, as
 *   words. It waits on Ben, who has said the home page changes in words only;
 * - the printed fridge card on /code-word (components/free-tools/CodeWordBuilder.tsx) keeps Report Fraud's
 *   0300 123 2040 as words, left as it is on purpose: it is read off paper.
 */
function plainNumbers(screen: string, document: ReturnType<typeof parsePage>) {
  for (const line of document.querySelectorAll("[data-buy-box] [data-boundary]")) line.remove();
  for (const card of document.querySelectorAll('[aria-label="Fridge card preview"]')) card.remove();
  return loose(document.toString()).map((number) => `${screen}: ${number}`);
}

/** The pages the crawl serves in this release: every static page and generated slug the middleware answers. */
function servedScreens() {
  const paths = new Set<string>();
  for (const file of Object.keys(pages)) {
    const path = file.slice("../app".length, -"/page.tsx".length) || "/";
    if (!path.includes("[") && status(path) === 200) paths.add(path);
  }
  for (const [base, ids] of Object.entries(slugs)) {
    for (const id of ids) if (status(base + "/" + id) === 200) paths.add(base + "/" + id);
  }
  return paths;
}

it.each(["r0", "r0m", "r1"])("%s shows no full phone number that can't be tapped", async (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const found: string[] = [];
  for (const screen of servedScreens()) found.push(...plainNumbers(screen, await renderScreen(screen, release)));
  expect(found).toEqual([]);
}, 30_000);

// Held pages too, with everything on: every academy activity, mission and practice item, every advanced session (shown
// as drafts in tests), and the course sessions and their paper copies, which stay drafts outside the route graph.
const courseDrafts = import.meta.glob<{ default: Page }>("../app/course/**/draft.tsx");
it("shows no full phone number that can't be tapped on held pages, with everything on", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1");
  const screens = servedScreens();
  const practice = await openPractice();
  for (const m of practice.missions) for (const t of m.tracks) screens.add(`/library/academy/${t}/missions/${m.slug}`);
  for (const m of practice.simulations) for (const t of m.tracks) screens.add(`/library/academy/${t}/practice/${m.slug}`);
  for (const track of TRACKS) for (const activity of track.activities) screens.add(`/library/academy/${track.id}/${activity.id}`);
  for (const track of ADVANCED_TRACKS) for (const session of track.sessions) screens.add(`/library/advanced/${track.id}/${session.id}`);
  const found: string[] = [];
  let rendered = 0;
  for (const screen of screens) {
    let document;
    try {
      document = await renderScreen(screen, "r1");
    } catch (error) {
      // A page that answers 404 itself, whatever the switches: the course's held sessions, rendered from drafts below.
      if (String((error as { digest?: string }).digest).startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) continue;
      throw error;
    }
    rendered++;
    found.push(...plainNumbers(screen, document));
  }
  const drafts = Object.keys(courseDrafts);
  expect(drafts.length).toBe(4);
  for (const file of drafts) {
    const { default: Draft } = await courseDrafts[file]();
    for (const session of file.includes("[session]") ? Object.keys(SESSION_ROUTES) : [""]) {
      const screen = file.slice("../app".length, -"/draft.tsx".length).replace("[session]", session);
      const page = await Draft({ params: Promise.resolve({ session }), searchParams: Promise.resolve({}) });
      found.push(...plainNumbers(screen, parsePage(renderToStaticMarkup(await resolveServer(page)))));
      rendered++;
    }
  }
  expect(rendered).toBeGreaterThan(400);
  expect(found).toEqual([]);
}, 120_000);

it("shows no full phone number that can't be tapped in any guide, playbook or platform guide", () => {
  const found = (["guide", "playbook", "platform"] as const).flatMap((type) => byType(type).flatMap(({ slug, body }) =>
    loose(renderToStaticMarkup(<Mdx source={body} />)).map((number) => `${type} ${slug}: ${number}`)));
  expect(byType("playbook").length).toBeGreaterThan(0);
  expect(found).toEqual([]);
});

// Include pages with no incoming link and generated slugs beyond the gate's samples.
function signedOutRoutes(release: string) {
  const generated = Object.entries(slugs).flatMap(([base, ids]) => ids.map(id => [base + "/" + id, {}]));
  return publicRoutes(Object.fromEntries(generated)).filter(path => release === "r1" || isFreeSitePath(path));
}

// The generated index deliberately omits dark features. Read their metadata only, never their screens.
const manifests = import.meta.glob<CapabilityManifest>("../features/*/manifest.ts", { eager: true, import: "manifest" });
const darkCapabilities = new Set(Object.values(manifests)
  .filter(manifest => !capabilityVisible(manifest, false))
  .map(manifest => `/library/x/${manifest.slug}`));

function isDark(url: URL) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!servedPath(path) || darkCapabilities.has(path)) return true;
  // Some destinations have a second switch after middleware admits the path.
  if (path === "/gift" || path === "/api/billing/gift") return !SUBSCRIPTION_BILLING_READY;
  if (path === "/api/billing/local") return !localBillingUrl();
  if (path === "/api/account/household") return !syncDisclosed();
  if (path === "/library/household/sharing") return !syncLive();
  return path === "/checkout/system" && url.searchParams.has("plan") && !isOfferedPlan(url.searchParams.get("plan"));
}

// Robots Allow is a prefix unless it ends in $. Check wildcards against real routes,
// including capability paths, dynamic samples and handlers outside the public walk.
function robotsLeaks({ rules }: ReturnType<typeof robots>, dark: string[]) {
  const allows = [rules].flat().flatMap(rule => rule.allow ?? []);
  const leaks: string[] = [];
  for (const allow of allows) {
    const literal = allow.replace(/\$$/, "");
    const pattern = literal.split("*").map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    const match = new RegExp("^" + pattern + (allow.endsWith("$") ? "$" : ""));
    const target = dark.find(path => match.test(path));
    if (target) leaks.push(`Allow: ${allow} -> ${target}`);
    else if (!literal.includes("*") && isDark(new URL(literal, origin))) leaks.push(`Allow: ${allow}`);
  }
  return leaks;
}

it("checks every robot's Allow prefixes, wildcards and end markers", () => {
  const rules = [
    { userAgent: "*", allow: ["/$", "/guides", "/course/"] },
    { userAgent: "Example", allow: "/library/*/draft$" },
  ];
  expect(robotsLeaks({ rules }, ["/course/record", "/library/x/draft"])).toEqual([
    "Allow: /course/ -> /course/record", "Allow: /library/*/draft$ -> /library/x/draft",
  ]);
});

it.each(["r0", "r1"])("%s keeps dark routes out of search, navigation and signed-out hrefs", async release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  vi.stubEnv("BILLING_MODE", "off");
  for (const flag of ["MEMBERSHIP_ACCESS_DAYS", "SYNC_PAUSED", "PLUS_ON_SALE", "LOCAL_BILLING"]) vi.stubEnv(flag, "");
  const screens = new Set(signedOutRoutes(release));
  const { routes, notYetGated } = affectedRoutes("all");
  const handlers = Object.keys(import.meta.glob("../app/**/route.ts")).map(file => routeFromPageFile(file.slice(3)));
  const checkouts = Object.keys(plans).filter(isPlan).map(plan => checkoutPath("system", plan));
  const candidates = new Set([...routes, ...notYetGated.map(item => item.route), ...handlers,
    ...LAUNCH_PATHS, RENEWAL_PATH, ...checkouts, ...darkCapabilities]);
  for (const href of checkouts) if (!isDark(new URL(href, origin))) screens.add(href);
  const dark = [...candidates].filter((path): path is string => !!path && isDark(new URL(path, origin)));
  expect(Object.keys(manifests).length).toBeGreaterThan(0);
  const failures = robotsLeaks(robots(), dark);
  for (const href of [...sitemapPaths(release === "r1"), ...sitemap().map(entry => entry.url)]) {
    if (isDark(new URL(href, origin))) failures.push(`sitemap -> ${href}`);
  }
  function checkLinks(source: string, page: ReturnType<typeof parsePage>) {
    for (const el of page.querySelectorAll("[href]")) {
      const href = el.getAttribute("href");
      const url = new URL(href, origin + source);
      if (url.origin === origin && isDark(url)) failures.push(`${source} -> ${href}`);
    }
  }
  checkLinks("/", parsePage(renderToStaticMarkup(<RootLayout><SiteHeader /><SiteFooter /></RootLayout>)));
  await vi.mocked(getAdultSession).withImplementation(async () => ({ status: "absent", user: null }), async () => {
    for (const route of screens) checkLinks(route, await renderScreen(route, release, true));
  });
  expect(failures).toEqual([]);
});

// The link audit uses a paid adult. Check the signed-out branches separately.
it.each(["r0", "r1"])("%s proves the December claims on signed-out pages", async release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  vi.stubEnv("BILLING_MODE", "off");
  expect(checkRegister({ claims })).toEqual([]);
  const routes = signedOutRoutes(release);
  expect(routes).toEqual(expect.arrayContaining([...sitemapPaths(), "/plan", ...(release === "r1" ? ["/gift", "/checkout/system"] : [])]));

  const copy = new Map<string, string>();
  await vi.mocked(getAdultSession).withImplementation(async () => ({ status: "absent", user: null }), async () => {
    for (const route of routes) {
      expect(status(route), route).toBe(200);
      const page = await renderScreen(route, release, true);
      const labels = [];
      for (const el of page.querySelectorAll("[aria-label], [alt], [title]")) {
        labels.push(el.getAttribute("aria-label"), el.getAttribute("alt"), el.getAttribute("title"));
      }
      const text = [page.structuredText, ...labels].filter(Boolean).join("\n");
      expect(route).not.toMatch(schoolRoute);
      expect(promisesSchoolService(text), route).toBe(false);
      for (const el of page.querySelectorAll("a[href], form[action]")) {
        const target = new URL(el.getAttribute("href") ?? el.getAttribute("action"), origin + route);
        if (target.origin === origin) expect(target.pathname, route).not.toMatch(schoolRoute);
      }
      expect(checkRenderedClaims(route, text, claims), route).toEqual([]);
      copy.set(route, page.structuredText.replace(/\s+/g, " ").trim());
      // CLM-009: check the actual outgoing links, including links from MDX.
      if (route.startsWith("/guides/")) {
        for (const link of page.querySelectorAll("a[href]")) {
          expect(link.getAttribute("href"), route).not.toMatch(/[?&](?:aff(?:iliate)?_?id|ref|tag|utm_\w+)=/i);
        }
      }
    }
  });

  // A negative scan alone passes even if an entire claim or its page disappears.
  // CLM-010 was withdrawn, and CLM-002, which CLM-1227-024 replaced. CLM-004 belongs to the membership section, absent on R0.
  for (const n of [1, 3, 4, 5, 6, 7, 8, 9, 11]) {
    const id = `CLM-${String(n).padStart(3, "0")}`;
    const claim = claims.find(c => c.id === id)!;
    expect(claim, id).toMatchObject({ status: "approved", approvedBy: "Ben" });
    expect(claim.surfaces.length, id).toBeGreaterThan(0);
    const wording = parsePage(claim.wording).text;
    if (n === 8) {
      expect(claim.surfaces).toEqual(expect.arrayContaining(["/first-hour", "/", "/what-you-get"]));
      expect(claim.evidence).toContain("£576.4 million in 2025");
      expect(claim.evidence).toContain("https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2026-press-release");
    }
    for (const route of claim.surfaces) {
      const text = copy.get(route);
      expect(text, route).toBeDefined();
      if (n === 4 && release === "r0") expect(text, route).not.toContain(wording);
      else expect(text, `${route} ${id}`).toContain(wording);
      if (n === 7) expect(text, route).toContain(`${wording} or intervene.`);
      if (n === 8) {
        expect(text, route).toContain(`2025, ${wording}`);
        expect(text, route).toMatch(/UK Finance,? Annual Fraud Report 2026/);
      }
    }
  }
  console.log(`${release} claims checked on ${routes.length} signed-out pages.`);
});
