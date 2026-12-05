import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assemblePlan, type AssembledPlan } from "../lib/blocks/assemble";
import { renderPlan } from "../lib/blocks/render";
import { SIGNPOST, signpostHash } from "../lib/signpost";
import { Mdx } from "../components/Mdx";

const mocks = vi.hoisted(() => ({ requireLibraryAccess: vi.fn(), examplePlanDocument: vi.fn() }));
vi.mock("@/lib/guard", () => ({ requireLibraryAccess: mocks.requireLibraryAccess }));
vi.mock("@/lib/blocks/example", () => ({ examplePlanDocument: mocks.examplePlanDocument }));
vi.mock("@/components/Mdx", () => import("../components/Mdx"));
import PlanStartPage from "../app/library/start/page";

function capturedPlan(): AssembledPlan {
  const plan = assemblePlan({}, { asOf: new Date("2026-11-06T12:00:00Z"), pool: [] });
  plan.log.blocks = [{ id: "action.historical.all", version: 3, sourceFile: "content/playbooks/historical.mdx",
    contentHash: "a".repeat(64), reviewBy: "2026-10-01" }];
  plan.slots.find((s) => s.slot === "footer")!.blocks = [{ id: "fixed.footer.all", version: 2,
    body: "Every block is reviewed and carries its review date." }];
  return plan;
}
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("receipt-only proof in existing rendered sections", () => {
  it("exposes captured identity/source/version/hash/deadline and states evidence limits", () => {
    const plan = capturedPlan();
    const before = JSON.stringify(plan.log);
    const document = renderPlan(plan);
    const footer = document.sections.find((s) => s.slot === "footer")!.markdown;
    for (const text of ["Content receipt", "action.historical.all", "version 3", "content/playbooks/historical.mdx", "a".repeat(64), "2026-10-01"]) expect(footer).toContain(text);
    expect(footer).toContain("review deadline recorded at assembly");
    expect(footer).toContain("Reviewer identity, review date and reviewer competence are unknown");
    expect(footer).toContain("not a review date or confirmation of a completed review");
    expect(footer).toContain("not a frozen copy");
    expect(document.markdown).not.toMatch(/every guidance block editor-reviewed|Every block is reviewed/);
    expect(JSON.stringify(plan.log)).toBe(before);
  });
  it("does not replace missing historical fields with current editorial metadata", () => {
    const plan = capturedPlan();
    plan.log.blocks[0].sourceFile = null; plan.log.blocks[0].reviewBy = null;
    const footer = renderPlan(plan).sections.find((s) => s.slot === "footer")!.markdown;
    expect(footer).toContain("source file: unknown");
    expect(footer).toContain("review deadline recorded at assembly: unknown");
    expect(footer).not.toMatch(/Alex Editor|fixture-checker|2027-/);
    plan.log.blocks = [];
    expect(renderPlan(plan).markdown).toContain("No guidance block references were captured");
  });
  it("keeps the emergency signpost once, first under interruption, with its pinned hash", () => {
    const plan = { ...capturedPlan(), interrupt: true };
    const document = renderPlan(plan);
    expect(document.sections[0].slot).toBe("emergency");
    expect(document.sections.filter((s) => s.slot === "emergency")).toHaveLength(1);
    expect(document.sections[0].markdown).toBe(SIGNPOST);
    expect(plan.log.signpostHash).toBe(signpostHash());
  });
  it("passes captured proof through the parent page's section join and MDX renderer", async () => {
    // Rehomed (KW-OFFLAUNCH-CONTENT-SAFETY item 11): /library/start no longer
    // shows the worked example, so the source is built here with the same
    // `## ${title}\n\n${markdown}` join the page used. No assertion dropped.
    vi.stubGlobal("React", React);
    const page = await PlanStartPage();
    expect(mocks.requireLibraryAccess).toHaveBeenCalledOnce();
    expect(elements(page).find((element) => element.type === Mdx)).toBeUndefined();
    expect(mocks.examplePlanDocument).not.toHaveBeenCalled();
    const document = renderPlan(capturedPlan());
    const source = document.sections.map((s) => `## ${s.title}\n\n${s.markdown}`).join("\n\n");
    expect(source).toContain("### Content receipt");
    expect(source).not.toContain("# Your Household Plan"); // this path omits the top-level header
    const wrapper = Mdx({ source });
    const remote = wrapper.props.children as ReactElement;
    const compiled = await (remote.type as (props: unknown) => Promise<ReactElement>)(remote.props);
    const html = renderToStaticMarkup(compiled);
    expect(html).toContain("Content receipt");
    expect(html).toContain("action.historical.all");
    expect(html).toContain("content/playbooks/historical.mdx");
    expect(html).toContain("version 3");
    expect(html).toContain("a".repeat(64));
    expect(html).toContain("2026-10-01");
    expect(html).toContain("reviewer competence are unknown");
  });
  it("treats stored source references as text rather than executable MDX", async () => {
    vi.stubGlobal("React", React);
    const plan = capturedPlan();
    plan.log.blocks[0].sourceFile = '<script>{dangerous()}</script>\n[link](javascript:alert(1))';
    const source = renderPlan(plan).sections.find((s) => s.slot === "footer")!.markdown;
    const wrapper = Mdx({ source });
    const remote = wrapper.props.children as ReactElement;
    const compiled = await (remote.type as (props: unknown) => Promise<ReactElement>)(remote.props);
    const html = renderToStaticMarkup(compiled);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain("dangerous()");
  });
});
