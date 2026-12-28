import { COURSE_OPEN, pendingOpen, waitingOrApproved } from "../helpers/switch-state";
import { academyOpens } from "../../lib/academy/open.mjs";
import React from "react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_MENU_ITEMS, MENU_SECTIONS, forHousehold, memberMenu, currentItem, type MenuSwitches } from "../../lib/member/menu";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { servedPath } from "../../lib/release";
import { getCapability } from "../../features/_shell";
import { claims } from "../../content/claims/register.json";
import { PROGRAMMES_LINK } from "../../lib/member/menu";
import { MemberMenu, focusTarget, samePage } from "../../components/member/MemberMenu";
import { getMemberSchema } from "../../lib/member/content";
import { COURSE_TITLE } from "../../lib/course/sessions";
import { metadata as academyPage } from "../../app/library/academy/page";
import { buildSearchIndex, menuPages } from "../../features/library-search/index-source";

const access = vi.hoisted(() => vi.fn(async () => true));
vi.mock("../../lib/guard", () => ({ canAccessLibrary: access }));
const at = vi.hoisted(() => ({ pathname: "/library/courses" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.pathname }));

afterEach(() => { vi.unstubAllEnvs(); access.mockClear(); });

const everything: MenuSwitches = { served: () => true, approved: () => true, featureOpen: () => true };
const ids = (menu: ReturnType<typeof memberMenu>) => menu.sections.map(s => [s.id, s.items.map(i => i.id)]);
const anyHome = { known: true, map: true, child: true };

/** Release values from every capability manifest on this branch. */
const manifests = readdirSync("features").filter(slug => existsSync(`features/${slug}/manifest.ts`))
  .map(slug => ({ slug, release: readFileSync(`features/${slug}/manifest.ts`, "utf8").match(/release:\s*"(\w+)"/)?.[1] }));

describe("member side menu", () => {
  it("hides a heading with nothing under it for this family", () => {
    const learnOff = memberMenu({ ...everything, featureOpen: () => false, served: href => !href.startsWith("/library/courses") && !href.startsWith("/library/programmes") && !href.startsWith("/library/practice") && !href.startsWith("/library/platforms") && href !== "/course" && href !== "/library/academy" });
    expect(learnOff.sections.map(s => s.id)).toEqual(["family", "check", "reviews"]);
    // Before the household is read, family-specific items wait; a section left empty by that is hidden too.
    const onlyNeeds = { top: [], today: null, sections: [{ id: "reviews" as const, title: "Reviews", items: [MENU_SECTIONS[3].items[0]] }] };
    expect(forHousehold(onlyNeeds, { known: false, map: false, child: false }).sections).toEqual([]);
    expect(forHousehold(onlyNeeds, anyHome).sections).toHaveLength(1);
    // A home with no children: no phone times or carer brief, but the code word and the copy stay.
    const noKids = forHousehold(memberMenu(everything), { known: true, map: true, child: false });
    expect(ids(noKids)[0]).toEqual(["family", ["code", "copy"]]);
    // No map yet: no check-in to open.
    expect(ids(forHousehold(memberMenu(everything), { known: true, map: false, child: false }))[3]).toEqual(["reviews", ["changed"]]);
    const all = forHousehold(memberMenu(everything), anyHome);
    expect(all.sections.every(s => s.items.length > 0)).toBe(true);
    expect(JSON.stringify(all)).not.toMatch(/coming soon/i);
  });

  it("puts Something's happened once, at the top, only while it is open", () => {
    const shut = memberMenu({ ...everything, featureOpen: () => false });
    expect(shut.top.map(i => i.id)).toEqual(["account"]);
    expect(shut.sections.find(s => s.id === "check")!.items.map(i => i.id)).toEqual(["official", "find"]);
    // Find a guide or tool shows only with its own group, "search".
    const noSearch = memberMenu({ ...everything, featureOpen: () => false, approved: g => g !== "search" });
    expect(noSearch.sections.find(s => s.id === "check")!.items.map(i => i.id)).toEqual(["official"]);
    const open = memberMenu(everything);
    expect(open.top.map(i => i.id)).toEqual(["happened", "account"]);
    // Listed once: never again under Check.
    expect(open.sections.flatMap(s => s.items).map(i => i.id)).not.toContain("happened");
    expect(open.sections.find(s => s.id === "check")!.items.map(i => i.id)).toEqual(["official", "find", "clean"]);
    // Find official help is always there, whatever the household and whatever else is closed: one tap on the rail,
    // two on a phone (the menu button, then the link). Something's happened sits at the top only while it is open.
    for (const home of [{ known: false, map: false, child: false }, { known: true, map: false, child: false }, anyHome])
      for (const menu of [shut, open, memberMenu({ ...everything, approved: () => false, featureOpen: () => false })])
        expect(forHousehold(menu, home).sections.find(s => s.id === "check")!.items.map(i => i.href)).toContain("/emergency");
    // Help by situation stays off on 3 January: no item could ever open it.
    expect(JSON.stringify(ALL_MENU_ITEMS)).not.toContain("situation-help");
  });

  it("knows a pick for the page already showing, so focus moves to its section, not back to the menu button", () => {
    const at = (path: string) => ({ pathname: path, href: "https://fictional-household.test" + path });
    expect(samePage("/library/household#keep-a-copy", at("/library/household"))).toBe(true);
    expect(samePage("/library", at("/library/"))).toBe(true);
    expect(samePage("/library#find-a-guide", at("/library"))).toBe(true);
    expect(samePage("/library/courses", at("/library/household"))).toBe(false);
    const source = readFileSync("components/member/MemberMenu.tsx", "utf8");
    // The panel's close hands focus to the picked section when it is on this page, and to the button only otherwise.
    expect(source).toMatch(/if \(href\) window\.setTimeout\(\(\) => focusTarget\(href\), 50\); else opener\.current\?\.focus\(\);/);
  });

  it("marks only the page itself as current, never a part of a page", () => {
    expect(currentItem("/library", "/library/")).toBe(true);
    expect(currentItem("/library", "/library/courses")).toBe(false);
    expect(currentItem("/library/household#routines", "/library/household")).toBe(false);
  });

  it("marks the right item on every menu target and member page, and never Today away from Today (Ben's Mac, 23 Dec)", () => {
    const pathOf = (href: string) => href.split(/[?#]/, 1)[0];
    // Every page a menu item opens, the pages its hash links sit on, and other member pages the menu doesn't list.
    const pages = [...new Set([...ALL_MENU_ITEMS.map(i => pathOf(i.href)), "/library/x/something-happened", "/library/household",
      "/library/programmes", "/library/first-phone", "/library/tools", "/library/courses/ai-fakes", "/library/x/browser-check"])];
    expect(pages).toEqual(expect.arrayContaining(["/library", "/library/x/something-happened", "/library/household"]));
    // With Something's happened in the menu, and without it (switched off, or not served in this build).
    const withHappened = memberMenu(everything);
    const without = memberMenu({ ...everything, featureOpen: slug => slug !== "something-happened" });
    for (const menu of [withHappened, without]) for (const page of pages) for (const pathname of [page, page + "/"]) {
      at.pathname = pathname;
      const html = renderToStaticMarkup(<MemberMenu menu={menu} baseSchema={getMemberSchema()} />);
      const marked = [...html.matchAll(/<a [^>]*>/g)].map(([tag]) => tag)
        .filter(tag => tag.includes('aria-current="page"')).map(tag => tag.match(/data-item="([^"]+)"/)![1]);
      // Before the household is read, items for a family with a map or a child wait (as on a first load).
      const shown = forHousehold(menu, { known: false, map: false, child: false });
      const expected = [...shown.top, ...(shown.today ? [shown.today] : []), ...shown.sections.flatMap(s => s.items)]
        .filter(i => !i.href.includes("#") && pathOf(i.href) === page).map(i => i.id);
      // The rail and the phone panel mark the same item, once each.
      expect(marked, pathname).toEqual([...expected, ...expected]);
      if (page !== "/library") expect(marked, pathname).not.toContain("today");
    }
    // Something's happened: its own item when the menu has it, none when it doesn't.
    for (const [menu, want] of [[withHappened, ["happened"]], [without, []]] as const)
      expect(ALL_MENU_ITEMS.filter(i => [...menu.top, menu.today].includes(i) || menu.sections.some(s => s.items.includes(i)))
        .filter(i => currentItem(i.href, "/library/x/something-happened")).map(i => i.id)).toEqual(want);
    // Hash links open part of a page: never the current page, on that page or anywhere else.
    for (const item of ALL_MENU_ITEMS.filter(i => i.href.includes("#"))) for (const page of pages)
      expect(currentItem(item.href, page), `${item.id} on ${page}`).toBe(false);
    at.pathname = "/library/courses";
  });

  it("never links to a switched-off feature, a closed group or a page that isn't served (release r1, as built)", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    const open = dashboardApprovals().split(",").filter(Boolean);
    const menu = forHousehold(memberMenu({
      served: href => !!servedPath(href), approved: group => open.includes(group), featureOpen: slug => !!getCapability(slug, false),
    }), anyHome);
    const shown = [...menu.top, ...(menu.today ? [menu.today] : []), ...menu.sections.flatMap(s => s.items)];
    expect(shown.length).toBeGreaterThan(0);
    for (const item of shown) {
      expect(servedPath(item.href), item.href).toBeDefined();
      if (item.group) expect(open, item.id).toContain(item.group);
      if (item.feature) expect(manifests.find(m => m.slug === item.feature)?.release, item.id).toBe("enabled");
      // The page exists on this branch.
      const path = item.href.split(/[?#]/, 1)[0];
      expect(existsSync(`app${path}/page.tsx`) || /^\/library\/x\//.test(path), item.href).toBe(true);
    }
    for (const { slug, release } of manifests) if (release !== "enabled")
      expect(shown.map(i => i.href)).not.toContain(`/library/x/${slug}`);
    // Each shows exactly when its own switch is on: the carer brief with w3-carer (anyHome has a child), the capabilities
    // with their launch lines. As built on 22 Dec all three were closed.
    const ids = shown.map(i => i.id);
    expect(ids.includes("rules"), "rules").toBe(open.includes("w3-carer"));
    expect(ids.includes("happened"), "happened").toBe(pendingOpen("/library/x/something-happened"));
    expect(ids.includes("clean"), "clean").toBe(pendingOpen("/library/x/clean-up-whats-public"));
  });

  it("has every visible word in the register, in the menu group", () => {
    const rows = claims.filter(c => c.owner === "KW-352/menu");
    const words = rows.flatMap(c => [c.wording, ...(c.fixedParts ?? [])]);
    // Find a guide or tool belongs to its own group's row (KW-352/search, CLM-3976), shared with the dashboard row.
    const search = claims.filter(c => c.owner === "KW-352/search").flatMap(c => [c.wording, ...(c.fixedParts ?? [])]);
    for (const item of ALL_MENU_ITEMS.filter(i => i.group === "search")) expect(search, item.label).toContain(item.label);
    for (const text of [...ALL_MENU_ITEMS.filter(i => i.group !== "search").map(i => i.label), ...MENU_SECTIONS.map(s => s.title), "Dashboard menu", "Family dashboard", "Close the menu"])
      expect(words, text).toContain(text);
    // The menu and search groups open only once every row is approved (named, dated); until then every row waits.
    const open = dashboardApprovals().split(",");
    if (open.includes("menu")) expect(rows.every(c => c.status === "approved" && waitingOrApproved(c as never))).toBe(true);
    else expect(rows.every(c => c.status === "pending-ben")).toBe(true);
    if (open.includes("search")) expect(claims.filter(c => c.owner === "KW-352/search").every(c => c.status === "approved" && waitingOrApproved(c as never))).toBe(true);
  });
});

/**
 * Capabilities the menu links to that land from other bundles, not this branch, with the bundle that brings each. A slug
 * in neither features/ nor this list fails, as clean-up-public did (the feature is clean-up-whats-public). In a joined
 * build the bundle is already in, so a listed slug may be here too, but then whole: a manifest that names that slug.
 */
const JOINED_ELSEWHERE: Record<string, string> = {
  "something-happened": "sh-bundle/something-happened-joined (features/something-happened)",
  "clean-up-whats-public": "ai-monitoring-clean-up/guides.bundle (KW312, /library/x/clean-up-whats-public)",
  "ai-apps-compared": "ai-monitoring-clean-up/guides.bundle (KW309, /library/x/ai-apps-compared)",
  "monitoring-apps": "ai-monitoring-clean-up/guides.bundle (KW315, /library/x/monitoring-apps)",
};

describe("every menu target exists", () => {
  it("each capability item names a real feature slug, here or in its named bundle, and links to that slug's page", () => {
    const here = (slug: string) => existsSync(`features/${slug}/manifest.ts`)
      && readFileSync(`features/${slug}/manifest.ts`, "utf8").includes(`slug: "${slug}"`);
    for (const item of ALL_MENU_ITEMS.filter(i => i.feature)) {
      const slug = item.feature!;
      expect(here(slug) || slug in JOINED_ELSEWHERE, `${item.id}: features/${slug} is missing`).toBe(true);
      expect(item.href, item.id).toBe(`/library/x/${slug}`);
    }
    // Each listed slug is a menu feature and names the bundle that brings it. Once that bundle has joined (the launch
    // build), its feature is whole here, never a stray folder.
    for (const [slug, bundle] of Object.entries(JOINED_ELSEWHERE)) {
      expect(ALL_MENU_ITEMS.map(i => i.feature), slug).toContain(slug);
      expect(bundle, slug).toMatch(/^[\w.-]+\/[\w.-]+/);
      if (existsSync(`features/${slug}`)) expect(here(slug), `${slug}: joined without a manifest for it`).toBe(true);
    }
    expect(ALL_MENU_ITEMS.map(i => i.feature)).not.toContain("clean-up-public");
  });

  it("every other item opens an app route on this branch, and a fragment an id that page renders", () => {
    const fragments: Record<string, string> = { "find-a-guide": "components/household/FindRow.tsx" };
    for (const item of [...ALL_MENU_ITEMS.filter(i => !i.feature), PROGRAMMES_LINK]) {
      const [path, fragment] = item.href.split("#");
      expect(existsSync(`app${path}/page.tsx`), `${item.label}: app${path}/page.tsx is missing`).toBe(true);
      if (!fragment) continue;
      // Household page fragments: the id is in a household component.
      const files = fragments[fragment] ? [fragments[fragment]] : readdirSync("components/household").map(f => `components/household/${f}`)
        .concat("components/MemberHousehold.tsx").filter(f => /\.tsx$/.test(f));
      // An element with that id, an id list that a hash opens, or a hash the page reads itself (#carer-brief opens the brief).
      const opens = (code: string) => code.includes(`id="${fragment}"`) || code.includes(`id={"${fragment}"}`) || code.includes(`"${fragment}",`)
        || code.includes(`, "${fragment}"`) || code.includes(`hash === "#${fragment}"`) || code.includes(`FIND_ID = "${fragment}"`);
      expect(files.some(f => opens(readFileSync(f, "utf8"))), `${item.label}: #${fragment}`).toBe(true);
    }
  });

  it("puts AI apps compared and the monitoring guide in Learn, under the plan's names, only while each is open", () => {
    const learn = (open: (slug: string) => boolean) => memberMenu({ ...everything, featureOpen: open }).sections.find(s => s.id === "learn")!.items.map(i => i.label);
    expect(learn(() => true)).toEqual(["Parent courses", "AI, Fakes & What to Trust", "Academy", "Practise a conversation", "App, device and console guides", "AI apps compared", "Honest guide to monitoring apps"]);
    expect(learn(() => false)).toEqual(["Parent courses", "AI, Fakes & What to Trust", "Academy", "Practise a conversation", "App, device and console guides"]);
    expect(learn(slug => slug === "monitoring-apps")).not.toContain("AI apps compared");
    // Not served (the page isn't on this build's list): hidden even when the capability says open.
    const unserved = memberMenu({ ...everything, served: href => !href.startsWith("/library/x/") });
    expect(JSON.stringify(unserved)).not.toMatch(/AI apps compared|monitoring apps|Clean up/);
    // Step-by-step programmes is off the menu (one link under the courses instead).
    expect(ALL_MENU_ITEMS.map(i => i.href)).not.toContain("/library/programmes");
    // The plan's names: Family updates, not "What's changed".
    expect(ALL_MENU_ITEMS.map(i => i.label)).toContain("Family updates");
    expect(ALL_MENU_ITEMS.map(i => i.label)).not.toContain("What’s changed");
  });
});

describe("the family course and the academy in Learn", () => {
  const learn = (served: (href: string) => boolean) => memberMenu({ ...everything, served }).sections.find(s => s.id === "learn")!.items;

  it("shows each while its page is served, under the page's own title", () => {
    const items = learn(() => true);
    expect(items.find(i => i.href === "/course")!.label).toBe(COURSE_TITLE);
    expect(items.find(i => i.href === "/library/academy")!.label).toBe(academyPage.title);
  });

  it("hides each, on its own, while its page isn't served", () => {
    for (const shut of ["/course", "/library/academy"]) {
      const hrefs = learn(href => href !== shut).map(i => i.href);
      expect(hrefs).not.toContain(shut);
      expect(hrefs).toContain(shut === "/course" ? "/library/academy" : "/course");
    }
  });

  it("follows the release's own served rule: both closed in r1 as built, both open with everything launched", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("LAUNCH_ALL", "");
    // As built: each open exactly when its own switch is (the course's launch line, the academy's approvals).
    const ids = learn(href => !!servedPath(href)).map(i => i.id);
    expect(ids.includes("familycourse")).toBe(COURSE_OPEN);
    expect(ids.includes("academy")).toBe(academyOpens("/library/academy"));
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(learn(href => !!servedPath(href)).map(i => i.id)).toEqual(expect.arrayContaining(["familycourse", "academy"]));
  });

  it("is found by the member search under the same titles, only while the page is open", () => {
    const pages = menuPages(() => true).filter(p => p.href === "/course" || p.href === "/library/academy");
    expect(pages.map(p => p.title)).toEqual([COURSE_TITLE, academyPage.title]);
    const index = (open: boolean) => buildSearchIndex({ manifest: [], guides: [], courses: [], tools: [], pages }, () => open);
    expect(index(true).map(e => e.href)).toEqual(["/course", "/library/academy"]);
    expect(index(false)).toEqual([]);
  });
});

describe("library layout", () => {
  const page = <main className="section"><h1>Page</h1></main>;
  const layout = async () => (await import("../../app/library/layout")).default({ children: page });
  const shell = async () => (await import("../../components/member/MenuShell")).MenuShell;

  it("with the menu group closed, members see exactly what they saw before", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    const html = renderToStaticMarkup(await layout());
    expect(html).not.toMatch(/Dashboard menu|aria-label="Family dashboard"/);
    // The page follows the emergency band directly, with no wrapper.
    expect(html).toContain('</aside><main class="section"><h1>Page</h1></main>');
    expect(access).not.toHaveBeenCalled();
  });

  it("with the group open, shows the menu only to someone who can open the library", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,menu");
    const MenuShell = await shell();
    const parts = React.Children.toArray((await layout()).props.children) as React.ReactElement[];
    expect(parts.some(part => part.type === MenuShell)).toBe(true);
    const html = renderToStaticMarkup(await MenuShell({ children: page }));
    expect(html).toContain('aria-label="Family dashboard"');
    expect(html).toContain("Dashboard menu");
    // The rail and the phone panel are two landmarks with two names.
    expect(html.match(/<nav[^>]*aria-label="([^"]+)"/g)).toEqual(['<nav class="' + html.match(/<nav class="([^"]+)" aria-label="Family dashboard"/)![1] + '" aria-label="Family dashboard"', '<nav aria-label="Dashboard menu"']);
    expect(html).toContain('aria-current="page"'); // /library/courses, from the mocked pathname
    expect(html).toContain("<h1>Page</h1>");
    // Something's happened is in the menu exactly when its launch line is on.
    expect(html.includes("Something’s happened")).toBe(pendingOpen("/library/x/something-happened"));
    access.mockResolvedValueOnce(false);
    expect(renderToStaticMarkup(await MenuShell({ children: page }))).toBe('<main class="section"><h1>Page</h1></main>');
  });
});

describe("reading the household for the menu", () => {
  it("looks again a few times, each wait longer, then stops until the saved choices change", async () => {
    const { retryDelay, RETRIES } = await import("../../components/member/MemberMenu");
    const waits = Array.from({ length: RETRIES + 3 }, (_, tries) => retryDelay(tries));
    expect(waits).toEqual([500, 1000, 2000, 4000, 8000, null, null, null]);
  });
});

describe("a menu pick for a part of this page (focusTarget)", () => {
  // A minimal stand-in for the page: no browser DOM in these tests.
  class El {
    tag: string; parentElement: El | null; attrs: Record<string, string> = {}; focused = false; scrolled = false; open = false;
    constructor(tag: string, parent: El | null = null) { this.tag = tag; this.parentElement = parent; }
    closest(sel: string): El | null { for (let at: El | null = this; at; at = at.parentElement) if (at.tag === sel) return at; return null; }
    matches(sel: string) { return sel.split(", ").includes(this.tag) || this.tag in this.attrs; }
    setAttribute(name: string, value: string) { this.attrs[name] = value; }
    querySelector() { return null; }
    focus() { this.focused = true; }
    scrollIntoView() { this.scrolled = true; }
  }
  class Details extends El {}
  afterEach(() => vi.unstubAllGlobals());

  it("opens the Routines fold around #routines before it focuses the heading", () => {
    const fold = new Details("details");
    const heading = new El("h2", new El("div", fold));
    vi.stubGlobal("HTMLDetailsElement", Details);
    vi.stubGlobal("window", { location: { href: "https://fictional.test/library/household" } });
    vi.stubGlobal("document", { getElementById: (id: string) => id === "routines" ? heading : null, querySelector: () => null });
    focusTarget("/library/household#routines");
    expect(fold.open).toBe(true);
    expect(heading.focused).toBe(true);
    expect(heading.attrs.tabindex).toBe("-1");
  });

  it("closes the carer brief first, then shows the part of the page the link names", () => {
    vi.useFakeTimers();
    try {
      // While the brief is open the rest of the page is hidden: #keep-a-copy can't be shown or focused.
      let briefOpen = true;
      const copy = new Details("details");
      const summary = new El("summary", copy);
      copy.querySelector = () => summary as never;
      const page = new EventTarget();
      const asked: string[] = [];
      page.addEventListener("keepwise:solo-leave", (event) => {
        asked.push((event as CustomEvent<string>).detail);
        briefOpen = false;
        event.preventDefault();
      });
      vi.stubGlobal("HTMLDetailsElement", Details);
      vi.stubGlobal("window", Object.assign(page, { location: { href: "https://fictional.test/library/household" }, setTimeout }));
      vi.stubGlobal("document", { getElementById: (id: string) => id === "keep-a-copy" && !briefOpen ? copy : null, querySelector: () => null });
      focusTarget("/library/household#keep-a-copy");
      expect(asked).toEqual(["keep-a-copy"]);
      expect(briefOpen).toBe(false);
      vi.advanceTimersByTime(60);
      expect(copy.open).toBe(true);
      expect(summary.focused).toBe(true);
    } finally { vi.useRealTimers(); }
  });

  it("listens on the household page: a menu link closes the brief, and Our rules on paper opens it", () => {
    const source = readFileSync("components/household/MapHome.tsx", "utf8");
    expect(source).toContain("window.addEventListener(SOLO_LEAVE, leave)");
    expect(source).toMatch(/id === "carer-brief" && carer && children\.length > 0/);
  });
});

describe("the Dashboard menu button before the page's scripts start", () => {
  it("opens and closes the panel with the browser's own button commands, with nothing visible added", () => {
    const html = renderToStaticMarkup(<MemberMenu menu={memberMenu(everything)} baseSchema={getMemberSchema()} />);
    const opener = html.match(/<button[^>]*aria-controls="member-menu-panel"[^>]*>/)?.[0] ?? "";
    expect(opener).toContain('command="show-modal"');
    expect(opener).toContain('commandfor="member-menu-panel"');
    const close = html.match(/<button[^>]*aria-label="Close the menu"[^>]*>/)?.[0] ?? "";
    expect(close).toContain('command="close"');
    expect(close).toContain('commandfor="member-menu-panel"');
    expect(html).toContain('<dialog id="member-menu-panel"');
  });
});
