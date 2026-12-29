import React from "react";
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { serve as middleware } from "../../middleware";
import { salesShown, servedPath } from "../../lib/release";
import { releaseWalk } from "../../scripts/gate/release";
import { checkRegister } from "../../scripts/claims-check.mjs";
import { claims } from "../../content/claims/register.json";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { householdDisplay } from "../../components/household/display";
import { HouseholdGlance } from "../../components/household/HouseholdGlance";
import { HouseholdApp } from "../../components/household/HouseholdApp";
import { ChildSheet } from "../../components/household/ChildCard";
import { LibraryLocked } from "../../components/LibraryLocked";
import { allActions } from "../../lib/household/plan";
import { setLater, startMap, updatePerson } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { emptyMember } from "../../lib/member/state";
import * as member from "../../lib/member/browser";
import * as sharing from "../../lib/sync/viewer";
import Hub from "../../app/library/page";
import Household from "../../app/library/household/page";
import { MEMBER_AREAS } from "../../lib/member/areas";

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/billing/refund", () => ({ refundablePurchase: async () => null }));
vi.mock("../../components/RenewalNotice", () => ({ renewalNotice: async () => null }));
const rows = claims.filter(c => c.owner.startsWith("KW-352/"));
const schema = {lessonKeys:[], tools:[], practice:[], phoneStepKeys:[]};
const map = updatePerson(startMap({adults:["partner"],children:["11-12"],older:[]}, "2026-12-11"), "p3", {devices:["iphone"]});
const saved = { state: {...emptyMember(), version:2 as const, slices:storeHousehold({},map)}, ready:true, readError:false, message:"", update:vi.fn() };
const local = {loaded:true,shared:false,viewer:null};

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("requires a complete register, Ben and a dated editor for every section", () => {
  expect(checkRegister({claims:rows})).toEqual([]);
  // Ben signed off the child's card as editor on 20 Dec and the dashboard and phone times on 21 Dec;
  // the provider and directory sections still wait for him.
  const signedOff = ["KW-352/dashboard","KW-352/times","KW-352/child"];
  // 22 Dec: Ben approved the 122 sensitive lines on his page (the relative's view and the tools' sensitive lines).
  // Each approved row outside the three signed-off sections is one he read, with him as editor that day.
  const page = new Set(readFileSync("content/claims/approved-wording.json", "utf8").match(/CLM-\d+(?:-\d+)?/g));
  expect(rows.every(c => c.status === (signedOff.includes(c.owner) ? "approved" : c.status))).toBe(true);
  expect(rows.filter(c => !signedOff.includes(c.owner) && c.status === "approved")
    .every(c => page.has(c.id) && c.approvedBy === "Ben" && c.editor === "Ben" && c.approvedOn === "2026-12-22")).toBe(true);
  // CLM-7601 was withdrawn on 22 Dec ("What's due this week" now hides when nothing is due): no group uses it.
  // CLM-3887 was withdrawn on 26 Dec: Replace now asks again whenever saved choices changed (Astra A08 J06-2, CLM-3997).
  // CLM-3994 to 3996 were withdrawn on 26 Dec: the outside check changed those words, now in the worries-help group.
  // 26 Dec, Astra's group B answers: the rows below were replaced by CLM-422-301 to 334 (each in its own closed group).
  const replaced26 = ["CLM-3987","CLM-3989","CLM-3993","CLM-7400","CLM-7403","CLM-7405","CLM-7406","CLM-7407","CLM-7408","CLM-7409","CLM-7410",
    "CLM-7411","CLM-7412","CLM-7414","CLM-7415","CLM-7416","CLM-7417","CLM-7418","CLM-7419","CLM-7426","CLM-7428","CLM-7433","CLM-7434","CLM-7435",
    "CLM-7604","CLM-7605","CLM-7606","CLM-7608"];
  // 28 Dec: Astra failed the relative's view's landline and bank lines site-wide (SAME-FAULT-landline.md); CLM-422-960, 961 replace them.
  // 28 Dec: the Safari notes' own lines (CLM-3877 to 3884) were replaced by plan reminders' (Astra A08 J06-7 to J06-13).
  const replaced28 = ["CLM-3635", "CLM-3648", "CLM-3877","CLM-3878","CLM-3879","CLM-3880","CLM-3881","CLM-3882","CLM-3883","CLM-3884"];
  expect(rows.every(c => c.status === "approved" || c.status === "pending-ben" || (c.status === "withdrawn" && ["CLM-7601", "CLM-3887", "CLM-3994", "CLM-3995", "CLM-3996", ...replaced26, ...replaced28].includes(c.id)))).toBe(true);
  expect(dashboardApprovals(undefined,"2026-12-21")).toBe("dashboard,times,child");
  const sign = (c: typeof rows[number]) => c.status === "withdrawn" ? c : ({...c,status:"approved",approvedBy:"Ben",approvedOn:"2026-12-11",editor:"fixture",editedOn:"2026-12-10"});
  // Search also shows library search's own rows (Astra B05 J05-9): signed here too.
  const searchRows = ["CLM-3770", "CLM-6050", "CLM-6051", "CLM-6052"];
  const signed = [...rows.map(sign), ...claims.filter(c => searchRows.includes(c.id)).map(sign)];
  const W3 = "w3-birthday,w3-school,w3-carer,w3-two-homes,w3-due,w3-lesson,w3-look-closer";
  // 22 Dec: the household page's folds and labels, the times step, the problem line and the singular summary words,
  // then PR 417's short app guides page, then the 23 Dec groups.
  const LATER = "household-page,problem-line,times-step,plurals,app-guides,practise-title,restore-answers,remove-confirm,holiday-times,restore-date,worries-help,restore-recheck,restore-kept,library-999,calendar-words,clear-words,restore-no-map,clear-scope,typing-privacy,carer-safety,two-homes-safety,lesson-words,plan-safety,overnight-place,programme-landline,travel-ni,travel-message,clear-kept,clear-changed,restore-old-browser,plan-reminders,tool-sheet,clear-unknown";
  // 29 Dec (Astra final-29-dec F061): clear-unknown, Clear everything when Something's happened records can't be checked.
  // 28 Dec (rehearsal 2, B3 item 3): tool-sheet, the household sheet's intro line on the seven worksheet tools.
  expect(dashboardApprovals(signed,"2026-12-11")).toBe(`dashboard,times,child,provider,directory,${W3},notice,sharing-details,storage,relative,yearly-check-in,menu,search,${LATER}`);
  // The wave 3 features open only with the privacy notice lines that describe them, never before.
  const noNotice = signed.map(c => c.owner === "KW-352/notice" && c.id === "CLM-7824" ? {...c,status:"pending-ben"} : c);
  expect(dashboardApprovals(noNotice,"2026-12-11")).toBe(`dashboard,times,child,provider,directory,sharing-details,storage,relative,yearly-check-in,menu,search,${LATER}`);
  // Words that only hold a place keep their group closed, however the row is marked: its own rows, and another owner's it shows.
  const place = (id: string) => signed.map(c => c.id === id ? {...c,fixedParts:["PLACEHOLDER, NOT FOR RELEASE: x"]} : c);
  // The source file is read from disk, so only this guard sees the difference between a real word and one that holds a place.
  const real = signed.map(c => c.id === "CLM-3770" ? {...c,fixedParts:["words"]} : c);
  expect(dashboardApprovals(real,"2026-12-11").split(",")).toContain("search");
  expect(dashboardApprovals(place("CLM-3770"),"2026-12-11").split(",")).not.toContain("search");
  // Each wave 3 group opens on its own (22 Dec split): one pending row closes only its own group.
  const pend = (...ids: string[]) => signed.map(c => ids.includes(c.id) ? {...c,status:"pending-ben"} : c);
  expect(dashboardApprovals(pend("CLM-7200"),"2026-12-11")).toBe(`dashboard,times,child,provider,directory,${W3.replace("w3-school,","")},notice,sharing-details,storage,relative,yearly-check-in,menu,search,${LATER}`);
  // The carer brief opens without the two-homes page, and the lesson and the due list without Look closer.
  expect(dashboardApprovals(pend("CLM-7420"),"2026-12-11")).toContain("w3-carer,w3-due");
  expect(dashboardApprovals(pend("CLM-7420"),"2026-12-11")).not.toContain("w3-two-homes");
  expect(dashboardApprovals(pend("CLM-7610"),"2026-12-11")).toContain("w3-due,w3-lesson,notice");
  expect(dashboardApprovals(pend("CLM-7610"),"2026-12-11")).not.toContain("w3-look-closer");
  expect(dashboardApprovals(pend("CLM-7607"),"2026-12-11")).toContain("w3-due,w3-look-closer");
  // Once approved, the notice opens on its own: sign-in shows it before any wave 3 group is open.
  const noW3 = signed.map(c => /^KW-352\/w3-/.test(c.owner) ? {...c,status:"pending-ben"} : c);
  expect(dashboardApprovals(noW3,"2026-12-11")).toBe(`dashboard,times,child,provider,directory,notice,sharing-details,storage,relative,yearly-check-in,menu,search,${LATER}`);
  // A new row under a split owner that no group claims closes every group of that owner until it is placed.
  const stray = [...signed, {...signed.find(c => c.id === "CLM-7401")!, id:"CLM-7499"}];
  expect(dashboardApprovals(stray,"2026-12-11")).not.toMatch(/w3-carer|w3-two-homes/);
  // Find a guide or tool (22 Dec): its own group, closed in this build, and only its own row keeps it closed.
  expect(dashboardApprovals()).not.toContain("search");
  expect(dashboardApprovals(pend("CLM-3976"),"2026-12-11")).toBe(`dashboard,times,child,provider,directory,${W3},notice,sharing-details,storage,relative,yearly-check-in,menu,${LATER}`);
  // Each of the 22 Dec groups is closed today and opens on its own: one pending row closes only its own group.
  for (const group of LATER.split(",")) expect(dashboardApprovals()).not.toContain(group);
  for (const [id, group] of [["CLM-3940","household-page"],["CLM-3896","problem-line"],["CLM-3897","times-step"],["CLM-3977","plurals"],["CLM-422-301","practise-title"],["CLM-3988","restore-answers"],["CLM-422-302","remove-confirm"],["CLM-3990","holiday-times"],["CLM-3992","restore-date"],["CLM-422-303","restore-date"],
    ["CLM-422-305","library-999"],["CLM-422-309","clear-words"],["CLM-422-310","restore-no-map"],["CLM-415-018","worries-help"],["CLM-415-048","worries-help"],["CLM-415-090","worries-help"],["CLM-415-096","worries-help"],["CLM-415-100","worries-help"],["CLM-415-101","worries-help"]])
    expect(dashboardApprovals(pend(id),"2026-12-11")).toBe(`dashboard,times,child,provider,directory,${W3},notice,sharing-details,storage,relative,yearly-check-in,menu,search,${LATER}`.replace(","+group, ""));
  // CLM-3979 and CLM-3980: Keep a copy's plain words (launch review, 22 Dec), a second run of the same group.
  // CLM-3984 to CLM-3986: Saved sheets and practice in plain words (23 Dec), a third run.
  expect(rows.filter(c => c.owner === "KW-352/household-page").map(c => c.id)).toEqual([...Array.from({length:13}, (_, i) => "CLM-" + (3931 + i)), "CLM-3979", "CLM-3980",
    "CLM-3984", "CLM-3985", "CLM-3986"]);
  expect(dashboardApprovals(pend("CLM-3980"),"2026-12-11")).not.toContain("household-page");
  expect(dashboardApprovals(pend("CLM-3985"),"2026-12-11")).not.toContain("household-page");
  // CLM-3983 (23 Dec): "Nothing matched your search." keeps search closed until it is signed off too.
  expect(rows.filter(c => c.owner === "KW-352/search").map(c => [c.id, c.wording, c.status])).toEqual([["CLM-3976", "Find a guide or tool", "pending-ben"],
    ["CLM-3981", "First-phone set-up steps", "pending-ben"], ["CLM-3983", "Nothing matched your search.", "pending-ben"]]);
  expect(dashboardApprovals(pend("CLM-3983"),"2026-12-11")).not.toContain("search");
  // CLM-3982 (23 Dec): the carer heading sits in w3-carer, so the carer brief waits for it. Two-homes now waits for the
  // carer brief too: its Homes choice and print line are the brief's words (Astra B05 J05-8).
  expect(dashboardApprovals(pend("CLM-3982"),"2026-12-11").split(",")).not.toContain("w3-carer");
  expect(dashboardApprovals(pend("CLM-3982"),"2026-12-11").split(",")).not.toContain("w3-two-homes");
  // Astra 26 Dec: the carer brief and two-homes view never open without their safety lines, the due list without its
  // calendar lines, the lesson card without its reasons, and search without library search's rows or the dashboard.
  const without = (id: string) => dashboardApprovals(pend(id),"2026-12-11").split(",");
  expect(without("CLM-422-311")).not.toContain("w3-carer");
  expect(without("CLM-422-311")).not.toContain("w3-two-homes");
  expect(without("CLM-422-311")).not.toContain("carer-safety");
  expect(without("CLM-422-311")).toContain("w3-due");
  expect(without("CLM-422-327")).not.toContain("w3-two-homes");
  expect(without("CLM-422-327")).toContain("w3-carer");
  expect(without("CLM-422-306")).not.toContain("w3-due");
  expect(without("CLM-422-306")).toContain("w3-lesson");
  expect(without("CLM-422-330")).not.toContain("w3-lesson");
  expect(without("CLM-422-330")).toContain("w3-due");
  for (const id of searchRows) expect(without(id)).not.toContain("search");
  expect(without("CLM-1800")).not.toContain("search");
  // Search's page names (CLM-3981) keep it closed too, and it never opens before the menu, whose names it lists.
  expect(dashboardApprovals(pend("CLM-3981"),"2026-12-11")).not.toContain("search");
  expect(dashboardApprovals(pend("CLM-3956"),"2026-12-11")).not.toMatch(/menu|search/);
  expect(dashboardApprovals(signed.slice(1))).not.toContain("dashboard");
  expect(dashboardApprovals(signed.map(c => ({...c,editor:""})))).toBe("");
  expect(dashboardApprovals(signed.map(c => ({...c,approvedOn:"2026-02-30"})))).toBe("");
  const wording = rows.flatMap(c => [c.wording, ...(c.fixedParts ?? [])]);
  // A link label that is just the title of the page it opens is that page's own label, not a dashboard line.
  const ownTitle = (href: string, label: string) => {
    const file = `app${href}/page.tsx`;
    return existsSync(file) && readFileSync(file, "utf8").includes(`title="${label}"`);
  };
  for (const area of MEMBER_AREAS) for (const text of [area.title, area.text, ...area.links.filter(l => !ownTitle(l.href, l.label)).map(l => l.label)])
    expect(wording).toContain(text);
});

it("keeps all personal details and map creation out of unresolved and unreadable states", () => {
  const empty = {...saved, state:{...saved.state, slices:{}}};
  expect(householdDisplay(empty,local).view).toBe("empty");
  expect(householdDisplay(saved,local).view).toBe("map");
  expect(householdDisplay({...saved,readError:true},local).view).toBe("error");
  expect(householdDisplay({...saved,ready:false},local).view).toBe("checking");
  for (const info of [{loaded:false},{unknown:true},{starting:true},{waiting:true},{cleared:true},{unchosen:true},{viewer:"p9" as const}]) {
    for (const state of [saved,empty]) {
      const display = householdDisplay(state,{...local,shared:true,...info});
      expect(["map","empty"]).not.toContain(display.view);
      expect(display).not.toHaveProperty("map");
    }
  }
});

it("renders only the original route during the hold, including errors and a populated map", () => {
  vi.stubEnv("KEEPWISE_RELEASE","r1");
  const read = vi.spyOn(member,"useMember");
  vi.spyOn(sharing,"useSharingHere").mockReturnValue(local);
  const apple = updatePerson(map,"p1",{account:"apple"});
  const deferred = allActions(apple).reduce((m,a) => setLater(m,a.key,"2099-01-01"), apple);
  const later = {...saved,state:{...saved.state,slices:storeHousehold({},deferred)}};
  for (const state of [saved, later, {...saved,readError:true}, {...saved,state:{...saved.state,slices:{}}}]) {
    read.mockReturnValue(state);
    const html = renderToStaticMarkup(<><HouseholdGlance baseSchema={schema} childCard /><ChildSheet /></>);
    expect(html).toContain("Open your household");
    const editor = renderToStaticMarkup(<HouseholdApp baseSchema={schema} childCard />);
    for (const row of rows) expect((html + editor).replace(/&amp;/g, "&")).not.toContain(row.wording);
    expect(editor).not.toMatch(/aria-labelledby="(routines|child-cards)"|Source checked|Your next step returns/);
    expect(html).not.toMatch(/iPhone|11 to 12|Everyone in your household|child-cards/);
  }
});

it("applies the same sharing and read decision in both real views, including a paused enrolment", () => {
  vi.stubEnv("KEEPWISE_RELEASE","r1");
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY","dashboard,times");
  const read = vi.spyOn(member,"useMember").mockReturnValue(saved);
  const here = vi.spyOn(sharing,"useSharingHere");
  const render = () => renderToStaticMarkup(<><HouseholdGlance baseSchema={schema} />
    <HouseholdApp baseSchema={schema} syncPaused /></>);
  for (const info of [{loaded:false},{unknown:true},{waiting:true},{cleared:true},{unchosen:true},{starting:true},{viewer:"p9" as const}]) {
    here.mockReturnValue({...local,shared:true,...info});
    expect(render()).not.toMatch(/iPhone|11 to 12|household-question|Mark done|Create a map/);
  }
  here.mockReturnValue({...local,shared:true,viewer:"p2"});
  expect(render()).toContain("iPhone");
  read.mockReturnValue({...saved,readError:true});
  expect(render()).toContain("We couldn’t read the saved plan.");
  expect(render()).not.toMatch(/iPhone|household-question/);
  read.mockReturnValue({...saved,state:{...saved.state,slices:{}}});
  expect(render()).not.toMatch(/Create a map|household-question/);
  here.mockReturnValue(local);
  expect(render()).toContain("Create a map to set phone times");
  expect(render()).toContain("household-question");
});

it("rejects an unknown release in the actual build and walk, and closes account paths and sales", async () => {
  vi.stubEnv("KEEPWISE_RELEASE","r0x");
  expect(salesShown()).toBe(false);
  expect(servedPath("/library/household")).toBeUndefined();
  expect(() => releaseWalk("r0x",{},{})).toThrow(/explicit r0, r0m or r1/);
  const config = (await import("../../next.config.mjs")).default;
  await expect(config("phase-test")).rejects.toThrow(/Unsupported KEEPWISE_RELEASE/);
});

it("checks R0 middleware and real signed-out, free and entitled hub and household branches", async () => {
  vi.stubEnv("KEEPWISE_RELEASE","r0");
  vi.stubEnv("LIBRARY_PREVIEW","");
  for (const path of ["/library","/library/household"])
    expect(middleware(new NextRequest("https://example.test"+path)).status).toBe(404);
  vi.stubEnv("KEEPWISE_RELEASE","r1");
  for (const identity of [{status:"anonymous"},{status:"authenticated",user:{hasPaidPurchase:false}}]) {
    session.mockResolvedValue(identity);
    expect((await Hub({})).type).toBe(LibraryLocked);
    await expect(Household()).rejects.toThrow(/NEXT_REDIRECT/);
  }
  for (const access of ["hasPaidPurchase","viaGift","viaHousehold"]) {
    session.mockResolvedValue({status:"authenticated",user:{[access]:true,accessStartsAt:new Date(Date.now()-86400000).toISOString(),accessEndsAt:new Date(Date.now()+90*86400000).toISOString()}});
    const result = await Hub({});
    const home = await result.type(result.props);
    const html = renderToStaticMarkup(home);
    expect(html).toContain('href="/library/household"');
    expect(html).not.toContain("Family tools and guides");
    expect(renderToStaticMarkup(await Household())).not.toMatch(/child-cards|household-question/);
  }
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY","directory");
  const hub = await Hub({});
  const directory = renderToStaticMarkup(await hub.type(hub.props));
  expect(directory).toContain("Browse all household tools");
  expect(directory).toContain('href="/library/tools/family-worries"');
  expect(directory).toContain("<summary>More · Phones, devices and apps</summary>");
  expect(directory).toContain('href="/library/first-phone"');
  vi.stubEnv("KEEPWISE_RELEASE","");
  expect(renderToStaticMarkup(await hub.type(hub.props))).not.toContain('href="/library/household');
});
