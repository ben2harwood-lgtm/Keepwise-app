import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const memory = vi.hoisted(() => ({ active: false, value: undefined as any }));
vi.mock("react", async (original) => {
  const actual = await original<typeof React>();
  return { ...actual, useState: (initial: any) => {
    if (!memory.active) return actual.useState(initial);
    if (memory.value === undefined) memory.value = typeof initial === "function" ? initial() : initial;
    return [memory.value, (next: any) => { memory.value = typeof next === "function" ? next(memory.value) : next; }];
  } };
});
vi.mock("next/link", () => ({ default: ({ children, ...props }: any) => <a {...props}>{children}</a> }));
vi.mock("../../../lib/guard", () => ({ canAccessLibrary: vi.fn(async () => true), requireLibraryAccess: vi.fn(async () => {}) }));
vi.mock("../../../lib/access", () => ({ getCurrentUser: vi.fn(async () => null) }));
vi.mock("../../../lib/billing/refund", () => ({ refundablePurchase: vi.fn(async () => null) }));
vi.mock("../../../components/LibraryLocked", () => ({ LibraryLocked: () => <main>Members only</main> }));
vi.mock("../../../components/RefundRequest", () => ({ RefundRequest: () => null }));
import Home from "../../../app/library/page";
import AgreementPage from "../../../app/library/family-agreement/page";
import { FamilyAgreementBuilder, FamilyAgreementScreen } from "../../../components/FamilyAgreementBuilder";
import { BedtimeAgreement, sevenDayDates } from "../../../components/BedtimeAgreement";
import { canAccessLibrary, requireLibraryAccess } from "../../../lib/guard";
import { shouldServe } from "../../../lib/launch";

function nodes(node: ReactNode): ReactElement<any>[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...nodes(child.props.children)] : []);
}
const read = (path: string) => readFileSync(path, "utf8");
const html = (node: ReactNode) => renderToStaticMarkup(node);
beforeEach(() => { vi.clearAllMocks(); vi.mocked(canAccessLibrary).mockResolvedValue(true); vi.mocked(requireLibraryAccess).mockResolvedValue(undefined); });
afterEach(() => { memory.active = false; memory.value = undefined; vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("home to private agreement", () => {
  it.each(["1", "0"])("both concerns are discoverable in home variant %s", async (full) => {
    vi.stubEnv("LAUNCH_ALL", full);
    let tree = await Home({});
    if (full === "0") tree = await (tree.type as any)(); // existing async MemberHome
    expect(html(tree)).toContain('href="/library?agreement=shorts"');
    expect(html(tree)).toContain('href="/library?agreement=bedtime"');
  });
  it.each(["shorts", "bedtime"])("home query selects %s after its access boundary", async (agreement) => {
    const tree = await Home({ searchParams: Promise.resolve({ agreement }) });
    expect(canAccessLibrary).toHaveBeenCalledOnce();
    expect(tree.type).toBe(FamilyAgreementScreen);
    expect(tree.props.initialMode).toBe(agreement);
    expect(html(tree)).toContain("Our seven-day evening agreement");
  });
  it("preserves default AI callers and rejects arbitrary query modes", async () => {
    expect(html(await AgreementPage({}))).toContain("Our Family AI Safety Agreement");
    expect(html(await AgreementPage({ searchParams: Promise.resolve({ mode: "unknown" }) }))).toContain("Our Family AI Safety Agreement");
    expect(shouldServe("/library/family-agreement", undefined)).toBe(false);
    expect(shouldServe("/library/family-agreement", "1")).toBe(true);
  });
  it.each(["shorts", "bedtime"])("denied visitors cannot reach %s via the home query or direct page", async (agreement) => {
    vi.mocked(canAccessLibrary).mockResolvedValue(false);
    expect(html(await Home({ searchParams: Promise.resolve({ agreement }) }))).not.toContain("seven-day evening agreement");
    vi.mocked(requireLibraryAccess).mockRejectedValue(new Error("DENIED"));
    await expect(AgreementPage({ searchParams: Promise.resolve({ mode: agreement }) })).rejects.toThrow("DENIED");
  });
  it.each(["shorts", "bedtime"])("ordinary %s entry offers only evening modes; preview retains AI", async (agreement) => {
    for (const preview of [false, true]) {
      vi.stubEnv("LAUNCH_ALL", preview ? "1" : "0");
      const tree = await Home({ searchParams: Promise.resolve({ agreement }) });
      const rendered = html(tree);
      const options = rendered.match(/<select id="fa-mode"[\s\S]*?<\/select>/)![0];
      expect(options.includes('value="ai"')).toBe(preview);
      expect(options).toContain('value="shorts"'); expect(options).toContain('value="bedtime"');
      expect(rendered).not.toContain("Our Family AI Safety Agreement");
      const links = Array.from(rendered.matchAll(/href="([^"]+)"/g), (match) => match[1]);
      expect(links).toContain("/library/tools/screen-routine");
      expect(links).toContain(preview ? "/library/conversations" : "/library/practice");
      for (const link of links.filter((link) => link.startsWith("/"))) expect(shouldServe(link, preview ? "1" : undefined), link).toBe(true);
      expect(rendered.includes('href="/library/playbooks/screen-time-sleep"')).toBe(preview);
      expect(rendered.includes('href="/library/conversations"')).toBe(preview);
      expect(rendered).toContain('href="/library/tools/screen-routine"');
    }
  });
  it("query manipulation cannot expose AI in ordinary member mode", async () => {
    vi.stubEnv("LAUNCH_ALL", "0");
    for (const agreement of ["ai", "unknown", ["shorts", "ai"]]) {
      const home = await Home({ searchParams: Promise.resolve({ agreement }) });
      const rendered = html(await (home.type as any)());
      expect(rendered).not.toContain("Our Family AI Safety Agreement");
      expect(rendered).not.toContain('value="ai"');
    }
    const requestedAI = await Home({ searchParams: Promise.resolve({ agreement: "bedtime", mode: "ai" } as any) });
    expect(html(requestedAI)).not.toContain('value="ai"');
  });
  it("ordinary selector rejects forged AI selections and normalises stale AI state", () => {
    memory.active = true;
    const tree = () => FamilyAgreementBuilder({ initialMode: "shorts", preview: false });
    const select = () => nodes(tree()).find((node) => node.props.id === "fa-mode")!;
    select().props.onChange({ target: { value: "bedtime" } });
    expect(memory.value).toBe("bedtime");
    select().props.onChange({ target: { value: "ai" } });
    expect(memory.value).toBe("bedtime");
    memory.value = "ai";
    expect(select().props.value).toBe("shorts");
    const evening = nodes(tree()).find((node) => node.type === BedtimeAgreement)!;
    expect(evening.props).toMatchObject({ journey: "shorts", preview: false });
  });
  it("joins the existing sleep and YouTube guides without loading draft Academy records", () => {
    for (const path of ["content/playbooks/screen-time-sleep.mdx", "content/platforms/youtube.mdx"]) {
      expect(read(path)).toContain("/library?agreement=shorts");
    }
    expect(read("content/playbooks/screen-time-sleep.mdx")).toContain("/library?agreement=bedtime");
    for (const path of ["components/BedtimeAgreement.tsx", "components/FamilyAgreementBuilder.tsx", "app/library/page.tsx"]) {
      expect(read(path)).not.toMatch(/content\/academy|CUR-09|SIM-09|localStorage|sessionStorage|indexedDB|\bfetch\s*\(|sendBeacon/);
    }
  });
});

describe("actual local controls and printable outcome", () => {
  it.each(["shorts", "bedtime"] as const)("completes %s with a shared-screen fallback, reciprocal rules and printing", (journey) => {
    memory.active = true;
    const tree = () => BedtimeAgreement({ journey });
    const change = (id: string, value: string) => nodes(tree()).find((node) => node.props.id === id)!.props.onChange({ target: { value } });
    change("bed-setup", "shared"); change("bed-device", "unknown");
    change("bed-watching", "drawing tutorial"); change("bed-activity", "drawing together");
    change("bed-cue", "finish at the 8 pm timer"); change("bed-child", "pause the feed");
    change("bed-adult", "put my feed away too"); change("bed-essential", "carer call, alarm and accessibility tools");
    change("bed-reply", "after breakfast"); change("bed-start", "2026-12-03");
    change("bed-childReview", "Change"); change("bed-adultReview", "Drop"); change("bed-easier", "kept drawing time");
    const sheet = nodes(tree()).find((node) => node.type === "article")!;
    const result = html(sheet);
    for (const value of ["drawing tutorial", "drawing together", "pause the feed", "put my feed away too", "after breakfast", "2026-12-03", "2026-12-09", "2026-12-10", "Change", "Drop", "kept drawing time", "Not verified", "not checked"]) expect(result).toContain(value);
    // The fallback cue already says it is not checked: the sheet must not say it twice.
    expect(result).not.toContain("until verified");
    expect(nodes(sheet).filter((node) => node.type === "li")).toHaveLength(7);
    const print = vi.fn(); vi.stubGlobal("window", { print });
    nodes(tree()).find((node) => node.type === "button")!.props.onClick();
    expect(print).toHaveBeenCalledOnce();
  });
  it("offers setup-specific official routes and invalidates stale manual checks", () => {
    memory.active = true;
    const tree = () => BedtimeAgreement({ journey: "shorts" });
    const change = (id: string, value: string) => nodes(tree()).find((node) => node.props.id === id)!.props.onChange({ target: { value } });
    change("bed-setup", "supervised"); change("bed-control", "shorts");
    expect(html(tree())).toContain("13877231");
    nodes(tree()).filter((node) => node.props.type === "checkbox").forEach((node) => node.props.onChange({ target: { checked: true } }));
    expect(memory.value.checked).toBe(true); expect(memory.value.essentialChecked).toBe(true);
    change("bed-setup", "standard");
    expect(memory.value.control).toBe("fallback"); expect(memory.value.checked).toBe(false); expect(memory.value.essentialChecked).toBe(false);
    expect(nodes(tree()).filter((node) => node.type === "option").map((node) => node.props.value)).not.toContain("shorts");
    change("bed-setup", "kids"); expect(html(tree())).toContain("6130558");
    change("bed-device", "iphone"); expect(html(tree())).toContain("iph21d43af5b");
    change("bed-device", "android"); expect(html(tree())).toContain("9069335");
    const all = nodes(tree());
    for (const field of all.filter((node) => node.type === "select" || node.type === "input" && node.props.type !== "checkbox")) {
      expect(all.some((node) => node.type === "label" && node.props.htmlFor === field.props.id)).toBe(true);
    }
  });
  it("uses calendar days across month, year and DST boundaries and rejects impossible dates", () => {
    expect(sevenDayDates("2026-12-28")[7]).toBe("2027-01-04");
    expect(sevenDayDates("2026-03-26")[7]).toBe("2026-04-02");
    for (const value of ["", "2026-02-30", "bad"]) expect(sevenDayDates(value)).toEqual([]);
  });
});
