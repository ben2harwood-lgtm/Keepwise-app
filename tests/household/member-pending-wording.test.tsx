/**
 * What this file checks (the rendered-claims gate, scripts/gate/rendered-claims.mjs, checks signed-out pages only):
 *
 * 1. With today's open groups exactly as an ordinary build has them (lib/household/approval.mjs), none of these member
 *    pages shows the words of a row still waiting for Ben: the dashboard (/library), the household page
 *    (/library/household, HouseholdPageBody, HouseholdApp, MemberHousehold, and MapHome just made and later), the
 *    library layout (the side menu), the top of /library/courses and /library/platforms. Each is rendered for a home
 *    with no map and four fictional homes. "Waiting" means a pending row whose owner is KW-352/..., or that names
 *    /library or /library/household as a surface. A row matches on its whole wording, or on a fixed part of five
 *    words or more; words that are also approved wording, or that the page showed before this branch (BEFORE), are
 *    not counted, nor a whole older line, still in its older source, that another branch's row quotes (OLDER).
 * 2. Closed groups leave the household page as before (old labels, no folds); with household-page, times-step and
 *    plurals open, their new words show.
 * 3. Keep a copy lists saved parts by the names a parent knows.
 * 4. The member frame and the top of Learn: the old link row while the menu is closed, the programmes link with it open.
 * 5. Today's calmer-evening panel and foot list stay as approved with the menu open, until design switch
 *    eveningBesideTimes is on (lib/household/design-changes.ts).
 * 6. The household page's "Do one thing now" uses only approved wording: its step is the first step of Today's
 *    approved "This week" (dashboard group), and no pending row's words show in it (as in 1, and for the groups this
 *    branch added, any fixed part of two words or more). The day-one order
 *    (the code word second, 307cd6cd) is intended and not checked against the older order.
 */
import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { academyOpens } from "../../lib/academy/open.mjs";
import { servedPath } from "../../lib/release";
import { LESSON_REASONS } from "../../components/household/NextLesson";
import { HouseholdApp } from "../../components/household/HouseholdApp";
import { HouseholdPageBody } from "../../components/household/HouseholdPageBody";
import { MapHome } from "../../components/household/MapHome";
import { Glance } from "../../components/household/HouseholdGlance";
import { CheckIn } from "../../components/household/CheckIn";
import { PlatformExplorer } from "../../components/PlatformExplorer";
import { getPlatformCatalogue } from "../../lib/catalogue";
import { ViewerProvider } from "../../components/household/viewer";
import { MemberHousehold } from "../../components/MemberHousehold";
import { sliceReaders } from "../../features/_shell/generated-state";
import { apps, pairings, steps } from "../../lib/first-phone/facts";
import { addDays, markDone, setFamilyTime, setLater, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { CHECK_IN_DAYS, buildPlan } from "../../lib/household/plan";
import { storeHousehold } from "../../lib/household/store";
import { emptyMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import * as member from "../../lib/member/browser";
import * as sharing from "../../lib/sync/viewer";
import { visibleText } from "../../scripts/gate/visible-text.mjs";

const session = vi.hoisted(() => vi.fn());
// The design switches Today reads (lib/household/design-changes.ts), as they ship; a test may flip one and the
// afterEach puts them back.
const design = vi.hoisted(() => ({} as Record<string, boolean>));
const shipped = vi.hoisted(() => ({} as Record<string, boolean>));
vi.mock("../../lib/household/design-changes", async (actual) => {
  const real = await actual<typeof import("../../lib/household/design-changes")>();
  Object.assign(shipped, real.DESIGN_CHANGES);
  Object.assign(design, real.DESIGN_CHANGES);
  return { ...real, DESIGN_CHANGES: design };
});
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/billing/refund", () => ({ refundablePurchase: async () => null }));
vi.mock("../../components/RenewalNotice", () => ({ renewalNotice: async () => null }));
vi.mock("../../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/library", useRouter: () => ({ push: () => {}, replace: () => {} }),
  redirect: (to: string) => { throw new Error("redirect:" + to); }, notFound: () => { throw new Error("notFound"); } }));

/** The groups the register really opens today. */
const REAL_OPEN = dashboardApprovals().split(",");
/**
 * The pages as they stood on 22 December: the first three groups. Pinned, so each test below checks the same state before
 * and after more groups are signed; each later group is checked by adding it, as the tests do. "open only the groups Ben
 * has signed off" checks REAL_OPEN against the register.
 */
const OPEN = REAL_OPEN.filter((group) => ["dashboard", "times", "child"].includes(group)).join(",");
const day = "2026-12-22";
const normalise = (s: string) => s.replace(/&#x27;|&#39;|[‘’]/g, "'").replace(/&amp;/g, "&").replace(/&quot;|[“”]/g, '"')
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
/** Wording waiting for Ben: every pending row of a member-page owner (KW-352/…), and each tool row of this branch that names a member page. */
const pending = claims.filter((c) => c.status === "pending-ben" &&
  (c.owner.startsWith("KW-352/") || (c.surfaces ?? []).some((s: string) => s === "/library" || s === "/library/household")));
// As the rendered-claims gate: the wording itself, and any fixed part long enough (five words) not to be a common phrase.
const words = (c: (typeof claims)[number]) => [normalise(visibleText(c.wording)), ...((c as { fixedParts?: string[] }).fixedParts ?? [])
  .map((w) => normalise(visibleText(w))).filter((w) => w.split(" ").length >= 5)].filter((w) => w.length > 1);

const homes: Record<string, HouseholdMap> = {
  alone: startMap({ adults: [], children: [], older: [] }, day),
  newChild: updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] }),
  family: markDone(setFamilyTime(updatePerson(startMap({ adults: ["partner"], children: ["5-10", "13-14"], older: ["grandparent"] }, day),
    "p3", { devices: ["iphone"], charge: "kitchen" }), "school", "20:30"), "codeword", 1, day),
  adults: setFamilyTime(startMap({ adults: ["partner"], children: [], older: [] }, day), "school", "21:00"),
};
const schema = { ...getMemberSchema(), sliceReaders };
const stateFor = (map: HouseholdMap | null) => ({ state: { ...emptyMember(), version: 2 as const, slices: map ? storeHousehold({}, map) : {} },
  ready: true, readError: false, message: "", update: vi.fn() });
const noop = () => {};
/**
 * A home on the day its family check-in falls due, with every step of its week set aside, so the household page's
 * This week links to the check-in (and, with household-page open, says "Due now.", CLM-3943). Both trees have this:
 * the one check-in date stays when PR 416 removes the yearly re-check card.
 */
const dueDay = addDays(day, CHECK_IN_DAYS);
function weekSetAside(map: HouseholdMap, today: string): HouseholdMap {
  for (let i = 0; i < 100; i++) {
    const next = buildPlan(map, today).thisWeek[0];
    if (!next) return map;
    map = setLater(map, next.key, addDays(today, 30), today);
  }
  throw new Error("the week never clears");
}
const checkInDue = weekSetAside(homes.alone, dueDay);

/**
 * A server page as the browser gets it: any async server component in the tree (a child, or an element passed as a
 * prop) is awaited first, as Next.js does, because renderToStaticMarkup can't render a Promise. The joined base's
 * household page has one (after PR 416); this branch's has none, and the helper changes nothing then.
 */
async function resolveServer(node: React.ReactNode | Promise<React.ReactNode>): Promise<React.ReactNode> {
  const value = await node;
  if (Array.isArray(value)) return Promise.all(value.map(resolveServer));
  if (!React.isValidElement(value)) return value;
  const { type, props } = value as React.ReactElement<Record<string, unknown>>;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction")
    return resolveServer((type as (p: unknown) => Promise<React.ReactNode>)(props));
  const next: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(props ?? {})) {
    if (key !== "children" && !React.isValidElement(prop) && !Array.isArray(prop) && !(prop instanceof Promise)) continue;
    const resolved = await resolveServer(prop as React.ReactNode);
    if (resolved !== prop) next[key] = resolved;
  }
  return Object.keys(next).length ? React.cloneElement(value, next) : value;
}
const serverMarkup = async (node: React.ReactNode | Promise<React.ReactNode>) => renderToStaticMarkup(<>{await resolveServer(node)}</>);

/** /library/courses for a member whose household has a child with a phone. */
async function coursesPage() {
  session.mockResolvedValue({ status: "authenticated", user: { hasPaidPurchase: true } });
  vi.spyOn(member, "useMember").mockReturnValue(stateFor(homes.newChild) as unknown as ReturnType<typeof member.useMember>);
  vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: false, viewer: null } as ReturnType<typeof sharing.useSharingHere>);
  const Courses = (await import("../../app/library/courses/page")).default;
  return serverMarkup(Courses());
}

/** Every member page this branch touches, rendered for each home with the given groups, as text. */
async function memberPages(groups: string) {
  return normalise(await memberMarkup(groups));
}

/** The same pages as markup, before tags are taken out. */
async function memberMarkup(groups: string) {
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
  const out: string[] = [];
  const read = vi.spyOn(member, "useMember");
  vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: false, viewer: null } as ReturnType<typeof sharing.useSharingHere>);
  session.mockResolvedValue({ status: "authenticated", user: { hasPaidPurchase: true } });
  const Hub = (await import("../../app/library/page")).default;
  const Household = (await import("../../app/library/household/page")).default;
  const Layout = (await import("../../app/library/layout")).default;
  for (const map of [null, ...Object.values(homes)]) {
    read.mockReturnValue(stateFor(map) as unknown as ReturnType<typeof member.useMember>);
    const hub = await Hub({});
    out.push(await serverMarkup(hub));
    out.push(await serverMarkup(Household()));
    out.push(renderToStaticMarkup(<HouseholdPageBody app={{ baseSchema: schema, corrections: false, childCard: true }}
      facts={{ apps, pairings, steps }} courses={[]} tools={[]} />));
    out.push(renderToStaticMarkup(<HouseholdApp baseSchema={schema} childCard />));
    out.push(renderToStaticMarkup(<MemberHousehold schema={schema} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />));
    if (map) for (const justMade of [true, false]) out.push(renderToStaticMarkup(<ViewerProvider viewer={null}>
      <MapHome map={map} today={day} justMade={justMade} save={() => true} clear={noop} /></ViewerProvider>));
  }
  // The separate yearly re-check card is gone (PR 416, one date): the family check-in carries it.
  // The household map on the day the family check-in falls due, with the week set aside.
  out.push(renderToStaticMarkup(<ViewerProvider viewer={null}>
    <MapHome map={checkInDue} today={dueDay} justMade={false} save={() => true} clear={noop} /></ViewerProvider>));
  // The layout is a server component too: call it, so an async child it renders (the side menu's MenuShell) is awaited.
  out.push(await serverMarkup(Layout({ children: <p>Page</p> })));
  // The top of Learn (the next lesson card, the programmes link) and the member frame every library page shares.
  out.push(await coursesPage());
  // App guides: the AI apps and monitoring links at the top (menu words, guarded as the menu guards them).
  out.push(await serverMarkup((await import("../../app/library/platforms/page")).default()));
  return out.join("\n");
}
// As the rendered-claims gate: a line that is also approved wording (an old button label reused as a fold title) is fine.
const approvedText = claims.filter((c) => c.status === "approved")
  .flatMap((c) => [c.wording, ...((c as { fixedParts?: string[] }).fixedParts ?? [])]).map((w) => normalise(visibleText(w)));
// Labels the page already showed before this branch, now also a fixed part of a pending row (CLM-3941's fold title).
// "Find official help": the link at the foot of Today (app/library/page.tsx), now also the 999 band's link (CLM-422-305).
const BEFORE = ["Clear everything saved in this browser", "Find official help"];
/**
 * Whole lines these pages showed before this branch, unchanged, that a pending row from another branch now quotes in
 * part (the joined build). Each comes out only as the exact element its named source renders: the source is rendered
 * on its own, the element holding exactly that whole line is found in it (its tag, attributes and closing tag), and
 * only that same markup is taken out of the pages. The same words in any other element (the row's own component, or
 * the line reused elsewhere) still count. The source files are checked below too.
 */
/** The full app guides catalogue, as /library/platforms shows it. */
const explorer = () => renderToStaticMarkup(<PlatformExplorer catalogue={getPlatformCatalogue()} indexPage />);
type Older = { line: string; file: string; parts: string[]; source: string; render: () => Promise<string> | string };
const OLDER: Older[] = [
  // Today's foot list (approved 20 Dec). CLM-417-004's fixed part "Find an app or device" is PR 417's search label.
  { line: "Find an app or device guide", file: "app/library/page.tsx", parts: ['"Find an app or device guide"'], source: "the dashboard page",
    render: async () => serverMarkup(await (await import("../../app/library/page")).default({})) },
  // The callback practice step for an older relative ("Practise hanging up. Call back on a number you already know.") no
  // longer shows while plan-safety is closed: no instruction to call back shows without Ben's landline line before it
  // (Astra R40 J01-11; tests/household/plan-safety.test.ts), so it is not an older line on these pages.
  // The full app guides catalogue members keep while app-guides is closed. CLM-417-010 names the same guide in PR 417's short list.
  { line: "Google Maps location sharing", file: "lib/member/data/app-guides.json", parts: ['"title": "Google Maps location sharing"'],
    source: "PlatformExplorer", render: explorer },
  { line: "A way to share live location with selected people.", file: "lib/member/data/app-guides.json",
    parts: ['"whatItIs": "A way to share live location with selected people."'],
    source: "PlatformExplorer", render: explorer },
  { line: "Provider help for Google Maps location sharing", file: "components/PlatformExplorer.tsx", parts: ["Provider help for "],
    source: "PlatformExplorer", render: explorer },
  // The household check-in card's heading and first line when it is due (7 Dec). CLM-416-009 (PR 416) reuses the
  // heading on the dashboard, behind yearly-check-in.
  { line: "Time for your family check-in", file: "components/household/CheckIn.tsx", parts: ['"Time for your family check-in"'],
    source: "CheckIn", render: () => renderToStaticMarkup(<CheckIn map={checkInDue} plan={buildPlan(checkInDue, dueDay)} today={dueDay} save={() => true} onEdit={noop} />) },
  { line: "Fifteen minutes, ideally together. Four steps.", file: "components/household/CheckIn.tsx", parts: ["Fifteen minutes, ideally together. Four steps."],
    source: "CheckIn", render: () => renderToStaticMarkup(<CheckIn map={checkInDue} plan={buildPlan(checkInDue, dueDay)} today={dueDay} save={() => true} onEdit={noop} />) },
];

/** Markup read as text the way normalise reads it, with each character's place in the markup (start and end). */
function textWithPlaces(markup: string) {
  const ENTITY: Record<string, string> = { "&#x27;": "'", "&#39;": "'", "&amp;": "&", "&quot;": '"' };
  let text = ""; const start: number[] = []; const end: number[] = [];
  const put = (ch: string, from: number, to: number) => {
    const c = /[‘’]/.test(ch) ? "'" : /[“”]/.test(ch) ? '"' : ch;
    if (/\s/.test(c)) { if (text && !text.endsWith(" ")) { text += " "; start.push(from); end.push(to); } return; }
    text += c; start.push(from); end.push(to);
  };
  for (let i = 0; i < markup.length;) {
    if (markup[i] === "<") { const close = markup.indexOf(">", i) + 1 || markup.length; put(" ", i, close); i = close; continue; }
    const entity = Object.keys(ENTITY).find((e) => markup.startsWith(e, i));
    if (entity) { put(ENTITY[entity], i, i + entity.length); i += entity.length; continue; }
    put(markup[i], i, i + 1); i++;
  }
  return { text, start, end };
}

/**
 * Each element in the markup whose whole text is exactly this line: from its opening tag to its closing tag, only when
 * nothing but the line (and spaces) stands between them.
 */
function wholeLineElements(markup: string, line: string): string[] {
  const { text, start, end } = textWithPlaces(markup);
  const found = new Set<string>();
  for (let at = text.indexOf(line); at >= 0; at = text.indexOf(line, at + 1)) {
    const from = start[at], to = end[at + line.length - 1];
    const before = markup.slice(0, from).trimEnd(), after = markup.slice(to).trimStart();
    if (!before.endsWith(">") || !after.startsWith("</")) continue;
    const open = before.lastIndexOf("<");
    if (markup[open + 1] === "/") continue;
    const close = markup.indexOf(">", to) + 1;
    found.add(markup.slice(open, close));
  }
  return [...found];
}

/** Each older line's element, as its named source renders it on its own. */
async function olderElements(): Promise<{ older: Older; elements: string[] }[]> {
  const out = [];
  for (const older of OLDER) out.push({ older, elements: wholeLineElements(await older.render(), older.line) });
  return out;
}

/** The pages' text with only the older lines' own elements taken out, and the picture's approved heading. */
const withoutApproved = (markup: string, older: { elements: string[] }[]) => {
  const rest = older.flatMap(({ elements }) => elements).reduce((page, element) => page.split(element).join(" "), markup);
  // The picture's approved heading (CLM-5301 with its fixed part) contains the pending step title (CLM-3897): take it out first.
  // "Khan Academy", another maker's name in the app guides, is not the menu's "Academy" (CLM-422-951).
  return normalise(rest).split("Agree tonight's phone time.").join("").split("Khan Academy").join("");
};
const shown = (markup: string, older: { elements: string[] }[]) => {
  const page = withoutApproved(markup, older);
  return pending.filter((c) => words(c).some((w) => !approvedText.includes(w) && !BEFORE.includes(w) && page.includes(w))).map((c) => `${c.id} ${c.wording}`);
};

beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); Object.assign(design, shipped); });

describe("member pages with today's open groups", () => {
  it("leave out only older lines that still come from their older source", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", OPEN);
    vi.spyOn(member, "useMember").mockReturnValue(stateFor(homes.family) as unknown as ReturnType<typeof member.useMember>);
    vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: false, viewer: null } as ReturnType<typeof sharing.useSharingHere>);
    session.mockResolvedValue({ status: "authenticated", user: { hasPaidPurchase: true } });
    for (const { file, parts } of OLDER) for (const part of parts) expect(readFileSync(file, "utf8"), file).toContain(part);
    // Each line renders from its named source, as one element holding exactly that line.
    for (const { older, elements } of await olderElements()) {
      expect(elements, `${older.line} from ${older.source}`).toHaveLength(1);
      expect(normalise(elements[0]), older.line).toBe(older.line);
    }
  });

  it("take out an older line only as its source's element, never the same words elsewhere", async () => {
    const element = '<h2 tabindex="-1" id="check-in" class="x">Time for your family check-in</h2>';
    const older = [{ elements: wholeLineElements(element, "Time for your family check-in") }];
    expect(withoutApproved(`<main>${element}</main>`, older)).toBe("");
    // The same line in another element, or as part of a longer line, stays.
    expect(withoutApproved("<p>Time for your family check-in</p>", older)).toBe("Time for your family check-in");
    expect(withoutApproved("<h2 class=\"y\">Time for your family check-in</h2>", older)).toBe("Time for your family check-in");
    expect(wholeLineElements("<p>Time for your family check-in today</p>", "Time for your family check-in")).toEqual([]);
  });

  it("open only the groups Ben has signed off", () => {
    expect(OPEN.split(",")).toEqual(["dashboard", "times", "child"]);
    for (const group of ["household-page", "times-step", "problem-line", "plurals", "practise-title", "menu", "search", "restore-answers", "remove-confirm", "holiday-times", "restore-date", "worries-help"]) {
      const rows = claims.filter((c) => c.owner === `KW-352/${group}` && c.status !== "withdrawn") as Array<(typeof claims)[number] & { approvedBy?: string; approvedOn?: string }>;
      expect(rows.length, group).toBeGreaterThan(0);
      if (!REAL_OPEN.includes(group)) continue;
      // Open only with every row approved by a named person on a real date, and one row still waiting closes it again.
      for (const row of rows) {
        expect(row.status, row.id).toBe("approved");
        expect(row.approvedBy, row.id).toBeTruthy();
        expect(row.approvedOn, row.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      const waiting = claims.map((c) => c.id === rows[0].id ? { ...c, status: "pending-ben" } : c);
      expect(dashboardApprovals(waiting as typeof claims).split(","), group).not.toContain(group);
    }
  });

  // Both as they stood on 22 December and with every group the register really opens, so a later group can't bring in an unsigned line.
  it.each([...new Set([OPEN, REAL_OPEN.join(",")])])("show no wording that is still waiting for Ben (%s)", async (groups) => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
    const markup = await memberMarkup(groups);
    expect(normalise(markup)).toContain("Your family dashboard");
    // The older lines' sources, rendered with the same open groups and homes.
    vi.spyOn(member, "useMember").mockReturnValue(stateFor(homes.family) as unknown as ReturnType<typeof member.useMember>);
    const older = await olderElements();
    // Each older line's element, as its source renders it, is the element the pages show.
    for (const { older: { line }, elements } of older) {
      // With 22 December's groups every older line still comes from its source and shows. With the register's own groups
      // an open group can replace it (its source moved on, or the pages show the new list instead): then the older line is
      // gone from the pages too, never shown loose.
      if (groups !== OPEN && (elements.length === 0 || !markup.includes(elements[0]))) {
        expect(normalise(markup), line).not.toContain(line);
        continue;
      }
      expect(elements, line).toHaveLength(1);
      expect(markup, line).toContain(elements[0]);
    }
    expect(shown(markup, older)).toEqual([]);
  });

  it("show the household page exactly as before while household-page is closed", async () => {
    const page = await memberPages(OPEN);
    // Keep a copy's earlier words stay while the group is closed (CLM-3979 and CLM-3980 wait for Ben).
    expect(page).toContain("tool choices and fictional branch choices.");
    // Saved sheets and practice keep their earlier words too (CLM-3984 to CLM-3986 wait for Ben).
    for (const old of ["No fictional openings chosen yet.", "Match source consultations to your saved first-phone choices"]) expect(page).toContain(old);
    for (const old of ["Download household JSON", "Restore household JSON", "Household JSON file to preview", "Which account unlocks which", "Routines"])
      expect(page).toContain(old);
    for (const id of ["CLM-3931", "CLM-3932", "CLM-3933", "CLM-3934", "CLM-3935", "CLM-3936", "CLM-3937", "CLM-3938", "CLM-3939", "CLM-3940",
      "CLM-3941", "CLM-3942", "CLM-3943"]) {
      const row = claims.find((c) => c.id === id)!;
      expect(row.owner).toBe("KW-352/household-page");
      expect(page).not.toContain(normalise(row.wording));
    }
    expect(page).not.toMatch(/Bring your plan|Agree tonight's phone time(?!\.)|1 person ·|1 device ·/);
    expect(page).not.toContain("<details id=");
  });

  it("show the new labels and folds once household-page, times-step and plurals are open", async () => {
    const open = `${OPEN},household-page,times-step,plurals`;
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", open);
    const html = renderToStaticMarkup(<MemberHousehold schema={schema} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />);
    expect(html).toContain('<details id="keep-a-copy"');
    const page = await memberPages(open);
    for (const id of ["CLM-3931", "CLM-3932", "CLM-3933", "CLM-3934", "CLM-3935", "CLM-3936", "CLM-3937", "CLM-3938", "CLM-3941", "CLM-3943", "CLM-3897", "CLM-3977", "CLM-3979", "CLM-3984", "CLM-3986"])
      expect(page, id).toContain(normalise(claims.find((c) => c.id === id)!.wording).replace(/ ·$/, ""));
    expect(page).not.toMatch(/Download household JSON/);
    // Keep a copy in plain words: no "fictional branch choices", no stored part names.
    expect(page).not.toMatch(/fictional branch choices|household marks|saved choices for household map/);
    // Saved sheets and practice in plain words: no "fictional openings", no "source consultations".
    expect(page).not.toMatch(/No fictional openings|Match source consultations/);
  });
});

describe("Keep a copy's plain list of saved parts (household-page)", () => {
  it("names the map and its marks as a parent knows them, and any other part as before", async () => {
    const { alsoIncludes } = await import("../../components/MemberHousehold");
    expect(alsoIncludes(["household-map", "household-marks"])).toBe(claims.find((c) => c.id === "CLM-3980")!.wording);
    expect(alsoIncludes(["household-map"])).toBe("The download also includes your household map.");
    expect(alsoIncludes(["household-map", "household-marks", "academy-progress"]))
      .toBe("The download also includes your household map, the steps you’ve marked done on it and saved choices for academy progress.");
    expect(alsoIncludes(["household-map", "household-marks", "academy-progress"])).not.toContain("household marks");
  });
});

describe("the member frame and the top of Learn (22 Dec)", () => {
  it("with every new group closed, show the old row of links and nothing new", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", OPEN);
    const html = await coursesPage();
    expect(html).toContain('<nav aria-label="Member library"');
    for (const label of ["Family dashboard", "Household", "Courses", "Tools", "Practice", "App guides", "Programmes", "Emails"])
      expect(html).toContain(`>${label}</a>`);
    // The page starts with its title and the course list, as before: no lesson card, no programmes link under the list.
    expect(html).toMatch(/<h1 class="page-title">Courses<\/h1><p>Choose a course/);
    expect(html).not.toMatch(/Suggested next lesson|Step-by-step programmes|lesson-heading/);
  });

  it("with the menu group open, drop the old row at every width (one navigation), and link the programmes under the courses", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", `${OPEN},menu`);
    const html = await coursesPage();
    expect(html).not.toContain("Member library");
    expect(html).not.toMatch(/>Emails<\/a>/);
    expect(html).toContain('<a href="/library/programmes">Step-by-step programmes</a>');
    // The emergency line under every page stays.
    expect(html).toContain('<a href="/emergency">Something happening now? Official help</a>');
    // Emails moved to Your account, which already links them.
    expect(readFileSync("app/account/page.tsx", "utf8")).toContain('href="/library/emails">Choose your emails</Link>');
  });

  it("with the menu group open, keep Ben's 20 December calmer-evening panel and foot list until eveningBesideTimes is on", async () => {
    const today = async (groups: string, map: HouseholdMap) => {
      vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
      vi.spyOn(member, "useMember").mockReturnValue(stateFor(map) as unknown as ReturnType<typeof member.useMember>);
      vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: false, viewer: null } as ReturnType<typeof sharing.useSharingHere>);
      session.mockResolvedValue({ status: "authenticated", user: { hasPaidPurchase: true } });
      const hub = await (await import("../../app/library/page")).default({});
      return serverMarkup(hub);
    };
    const evening = ['href="/library?agreement=shorts"', 'href="/library?agreement=bedtime"'];
    const approvedToday = (page: string) => {
      expect(page).toContain('id="evening-heading">Make room for a calmer evening</h2>');
      expect(page).toContain("Keep an activity you value");
      expect(page).toContain(">Read the updates</a>");
      for (const link of evening) expect(page.split(link).length - 1).toBe(1);
      const times = page.slice(page.indexOf('aria-labelledby="agreement-heading"'));
      for (const link of evening) expect(times.slice(0, times.indexOf("</section>"))).not.toContain(link);
    };
    // The switch ships off.
    expect(shipped.eveningBesideTimes).toBe(false);
    // Menu closed, and menu open with the switch off: exactly as approved, the evening panel and the list at the foot.
    approvedToday(await today(OPEN, homes.family));
    approvedToday(await today(`${OPEN},menu`, homes.family));
    approvedToday(await today(`${OPEN},menu`, homes.newChild));
    // Switch on with the menu still closed: nothing changes either.
    design.eveningBesideTimes = true;
    approvedToday(await today(OPEN, homes.family));
    // Menu open and switch on: the two links inside Our phone times, no panel of their own, no list.
    const open = await today(`${OPEN},menu`, homes.family);
    const times = open.slice(open.indexOf('aria-labelledby="agreement-heading"'));
    for (const link of evening) {
      expect(open.split(link).length - 1).toBe(1);
      expect(times.slice(0, times.indexOf("</section>"))).toContain(link);
    }
    expect(open).not.toContain("Keep an activity you value");
    expect(open).not.toContain(">Read the updates</a>");
    // A home with no phone times agreed: the links keep a small panel of their own.
    const noTimes = await today(`${OPEN},menu`, homes.newChild);
    expect(noTimes).toContain('id="evening-heading"');
    for (const link of evening) expect(noTimes).toContain(link);
  });

  it("with w3-lesson open, put the next lesson at the top of Learn, opening the lesson it names", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", `${OPEN},w3-lesson,lesson-words`);
    const html = normalise(await coursesPage());
    expect(html.indexOf("Suggested next lesson")).toBeLessThan(html.indexOf("Each course has three practical lessons"));
    expect(html.match(/Suggested next lesson/g)).toHaveLength(1);
    if (academyOpens("/library/academy")) {
      // While the academy is served, a lesson for a child's age on the map comes first (components/household/NextLesson.tsx),
      // with its one reason, linking to that lesson's served page.
      const card = (await coursesPage()).split('aria-labelledby="lesson-heading"')[1].split("</section>")[0];
      const href = card.match(/href="([^"]+)"/)?.[1] ?? "";
      expect(href).toMatch(/^\/library\/academy\//);
      expect(servedPath(href.split("#")[0]), href).toBeTruthy();
      expect(Object.values(LESSON_REASONS).filter((reason) => normalise(card).includes(normalise(reason)))).toHaveLength(1);
    } else {
      expect(html).toMatch(/^.*Suggested next lesson Make the first-week plan Their First Phone/);
      expect(await coursesPage()).toContain('href="/library/courses/their-first-phone#lesson-1"');
    }
    // Without its reasons (lesson-words) the card stays closed, and the page keeps its earlier line.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", `${OPEN},w3-lesson`);
    expect(normalise(await coursesPage())).not.toContain("Suggested next lesson");
    expect(normalise(await coursesPage())).toContain("Choose a course");
  });
});

describe("the household page's Do one thing now (today's open groups)", () => {
  /** The first-action section's HTML, nested sections included. */
  const section = (html: string) => {
    const start = html.lastIndexOf("<section", html.indexOf('aria-labelledby="first-action"'));
    if (start < 0) return "";
    let depth = 0;
    for (const m of html.slice(start).matchAll(/<section\b|<\/section>/g)) {
      depth += m[0] === "</section>" ? -1 : 1;
      if (depth === 0) return html.slice(start, start + m.index! + m[0].length);
    }
    return html.slice(start);
  };
  // Every pending row of a member-page owner (its whole wording, or a fixed part of five words or more, as above), and
  // for the groups this branch added, every fixed part of two words or more, unless the same words are approved.
  const NEW = ["menu", "search", "household-page", "problem-line", "times-step", "plurals", "practise-title", "restore-answers", "remove-confirm", "holiday-times", "restore-date", "worries-help"].map((g) => "KW-352/" + g);
  const waiting = claims.filter((c) => c.status === "pending-ben" && c.owner.startsWith("KW-352/"))
    .flatMap((c) => [...words(c), ...(NEW.includes(c.owner) ? ((c as { fixedParts?: string[] }).fixedParts ?? []) : [])
      .map((w) => normalise(visibleText(w))).filter((w) => w.split(" ").length >= 2)].map((w) => [c.id, w] as const))
    .filter(([, w]) => !approvedText.includes(w));
  const firstStep = (map: HouseholdMap) => {
    const today = renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />);
    const m = today.match(/<li><a href="[^"]+">.*?<b>([^<]+)<\/b>/);
    return m ? normalise(m[1]) : null;
  };

  it("shows Today's approved first step and nothing waiting for Ben", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", OPEN);
    expect(OPEN.split(",")).toContain("dashboard");
    let seen = 0;
    for (const [name, map] of Object.entries(homes)) {
      const html = renderToStaticMarkup(<ViewerProvider viewer={null}><MapHome map={map} today={day} justMade save={() => true} clear={noop} /></ViewerProvider>);
      const raw = section(html);
      const first = normalise(raw);
      if (!first) continue;
      seen++;
      expect(first, name).toMatch(/^Do one thing now It takes about \d+ minutes?\. Everything else waits in your plan\./);
      expect(waiting.filter(([, w]) => first.includes(w)).map(([id, w]) => `${id} ${w}`), name).toEqual([]);
      // The step: an action card's heading, or the phone-time link when no action leads.
      const step = normalise(raw.match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1] ?? raw.match(/<a href="#routines"[^>]*>([^<]+)<\/a>/)?.[1] ?? "");
      expect(step, name).toBe(firstStep(map));
    }
    expect(seen).toBeGreaterThan(2);
  });
});
