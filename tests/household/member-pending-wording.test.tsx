/**
 * The rendered-claims gate (scripts/gate/rendered-claims.mjs) checks signed-out pages only. This renders the member
 * pages that this branch changed, with today's open groups exactly as an ordinary build has them (lib/household/
 * approval.mjs), for several fictional households, and checks that no wording still waiting for Ben shows:
 * the dashboard (/library), the household page (/library/household) and the library layout (the side menu).
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { HouseholdApp } from "../../components/household/HouseholdApp";
import { HouseholdPageBody } from "../../components/household/HouseholdPageBody";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { RecheckView, type RecheckViewProps } from "../../components/recheck/YearlyRecheckCard";
import { MemberHousehold } from "../../components/MemberHousehold";
import { sliceReaders } from "../../features/_shell/generated-state";
import { apps, pairings, steps } from "../../lib/first-phone/facts";
import { markDone, setFamilyTime, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { emptyMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import * as member from "../../lib/member/browser";
import * as sharing from "../../lib/sync/viewer";
import { visibleText } from "../../scripts/gate/visible-text.mjs";

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/billing/refund", () => ({ refundablePurchase: async () => null }));
vi.mock("../../components/RenewalNotice", () => ({ renewalNotice: async () => null }));
vi.mock("../../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/library", useRouter: () => ({ push: () => {}, replace: () => {} }),
  redirect: (to: string) => { throw new Error("redirect:" + to); }, notFound: () => { throw new Error("notFound"); } }));

const OPEN = dashboardApprovals();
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
const recheck = (over: Partial<RecheckViewProps>) => <RecheckView map={homes.family} record={null} today="2028-01-15" changed={[]} email={null}
  emailOn={false} pending={false} note="" emailNote="" actions={{ done: noop, stop: noop, resume: noop, toggleEmail: noop, saveEmail: noop }} {...over} />;

/** Every member page this branch touches, rendered for each home with the given groups. */
async function memberPages(groups: string) {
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
    out.push(renderToStaticMarkup(await (hub.type as (p: unknown) => Promise<React.ReactElement>)(hub.props)));
    out.push(renderToStaticMarkup(await Household()));
    out.push(renderToStaticMarkup(<HouseholdPageBody baseSchema={schema} syncOn={false} syncPaused={false} corrections={false} childCard
      recheck={null} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />));
    out.push(renderToStaticMarkup(<HouseholdApp baseSchema={schema} childCard />));
    out.push(renderToStaticMarkup(<MemberHousehold schema={schema} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />));
    if (map) for (const justMade of [true, false]) out.push(renderToStaticMarkup(<ViewerProvider viewer={null}>
      <MapHome map={map} today={day} justMade={justMade} save={() => true} clear={noop} /></ViewerProvider>));
  }
  // The yearly re-check shows on the page only once its own data loads (yearlyRecheckData; Household() above covers
  // that). With household-page open, render it folded, due and not yet due, to show its new hint.
  if (groups.split(",").includes("household-page")) for (const today of ["2028-01-15", day]) out.push(renderToStaticMarkup(recheck({ today, folded: true })));
  out.push(renderToStaticMarkup(<Layout><p>Page</p></Layout>));
  return normalise(out.join("\n"));
}
// As the rendered-claims gate: a line that is also approved wording (an old button label reused as a fold title) is fine.
const approvedText = claims.filter((c) => c.status === "approved")
  .flatMap((c) => [c.wording, ...((c as { fixedParts?: string[] }).fixedParts ?? [])]).map((w) => normalise(visibleText(w)));
// Labels the page already showed before this branch, now also a fixed part of a pending row (CLM-3941's fold title).
const BEFORE = ["Clear everything saved in this browser"];
// The picture's approved heading (CLM-5301 with its fixed part) contains the pending step title (CLM-3897): take it out first.
const withoutApproved = (page: string) => page.split("Agree tonight's phone time.").join("");
const shown = (page: string) => pending.filter((c) => words(c).some((w) => !approvedText.includes(w) && !BEFORE.includes(w) && withoutApproved(page).includes(w)))
  .map((c) => `${c.id} ${c.wording}`);

beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("member pages with today's open groups", () => {
  it("open only the groups Ben has signed off", () => {
    expect(OPEN.split(",")).not.toEqual(expect.arrayContaining(["household-page"]));
    for (const group of ["household-page", "times-step", "problem-line", "plurals", "menu", "search"]) expect(OPEN.split(",")).not.toContain(group);
  });

  it("show no wording that is still waiting for Ben", async () => {
    const page = await memberPages(OPEN);
    expect(page).toContain("Your family dashboard");
    expect(shown(page)).toEqual([]);
  });

  it("show the household page exactly as before while household-page is closed", async () => {
    const page = await memberPages(OPEN);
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
    for (const id of ["CLM-3931", "CLM-3932", "CLM-3933", "CLM-3934", "CLM-3935", "CLM-3936", "CLM-3937", "CLM-3938", "CLM-3941", "CLM-3943", "CLM-3897", "CLM-3977"])
      expect(page, id).toContain(normalise(claims.find((c) => c.id === id)!.wording).replace(/ ·$/, ""));
    expect(page).not.toMatch(/Download household JSON/);
  });
});
