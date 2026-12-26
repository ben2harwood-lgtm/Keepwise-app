import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: vi.fn(() => { throw new Error("NOT_FOUND"); }), redirect: vi.fn((to: string) => { throw new Error("REDIRECT " + to); }) }));
// The unchanged MDX renderer has Next-only aliases; assert delegation without executing that renderer in Vitest.
vi.mock("../components/ContentArticle", () => ({ ContentArticle: ({ doc }: { doc: { title: string } }) => <article>{doc.title}</article> }));
import { requireLibraryAccess } from "../lib/guard";
import CoursesPage from "../app/library/courses/page";
import CoursePage from "../app/library/courses/[slug]/page";
import ToolsPage from "../app/library/tools/page";
import ToolPage from "../app/library/tools/[slug]/page";
import PracticeIndex from "../app/library/practice/page";
import PracticePage from "../app/library/practice/[slug]/page";
import HouseholdPage from "../app/library/household/page";
import PlatformsPage from "../app/library/platforms/page";
import PlatformPage from "../app/library/platforms/[slug]/page";
import WhatsChangingPage from "../app/library/whats-changing/page";
import { MemberCourseView } from "../components/MemberCourse";
import { MemberPracticeView } from "../components/MemberPractice";
import { MemberChanges } from "../components/MemberChanges";
import { emptyMember, parseMember } from "../lib/member/state";
import { getCourses, getConversations, getMemberSchema, getAddedGuides, toolHref } from "../lib/member/content";
import { byType } from "../lib/content";

const gate = vi.mocked(requireLibraryAccess);
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}
function text(html: string) { return html.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " "); }
const pages = [
  ["courses", () => CoursesPage()], ["course", () => CoursePage({ params: Promise.resolve({ slug: "their-first-phone" }) })],
  ["tools", () => ToolsPage()], ["tool", () => ToolPage({ params: Promise.resolve({ slug: "gaming-spending" }) })],
  ["practice", () => PracticeIndex()], ["conversation", () => PracticePage({ params: Promise.resolve({ slug: "phone-before-box" }) })],
  ["household", () => HouseholdPage()], ["platforms", () => PlatformsPage()],
  ["guide", () => PlatformPage({ params: Promise.resolve({ slug: "xbox" }) })], ["changes", () => WhatsChangingPage()],
] as const;
beforeEach(() => { gate.mockReset(); gate.mockResolvedValue(undefined); });

describe("paid server page boundary", () => {
  it.each(pages)("%s returns no render tree on access denial", async (_, page) => {
    gate.mockRejectedValue(new Error("DENIED"));
    await expect(page()).rejects.toThrow("DENIED");
    expect(gate).toHaveBeenCalledOnce();
  });
  it.each(pages)("%s renders only after a successful access guard", async (_, page) => {
    const result = await page();
    expect(gate).toHaveBeenCalledOnce();
    expect(renderToStaticMarkup(result)).toBeTruthy();
  });
  it("denies held and unknown direct course routes and keeps metadata generic", async () => {
    for (const slug of ["recognising-pressure-and-manipulation", "unknown", "../their-first-phone"]) {
      await expect(CoursePage({ params: Promise.resolve({ slug }) })).rejects.toThrow("NOT_FOUND");
    }
    const active = await CoursePage({ params: Promise.resolve({ slug: "their-first-phone" }) });
    expect(JSON.stringify(active)).not.toContain("recognising-pressure-and-manipulation");
    expect(renderToStaticMarkup(await CoursesPage())).not.toContain("Recognising Pressure and Manipulation");
    const household = await HouseholdPage();
    expect(JSON.stringify(household)).not.toContain("Recognising Pressure and Manipulation");
  });
  it("resolves all 50 catalogue slugs and denies unsupported guide slugs", async () => {
    for (const guide of getAddedGuides()) {
      const result = renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug: guide.id }) }));
      expect(text(result)).toContain(guide.title);
      expect(result).toContain(guide.source.url?.replace(/&/g, "&amp;") ?? `Pointer to the maker’s help · ${guide.source.title}`);
      expect(result).toContain(guide.source.consulted);
    }
    // Old MDX remains delegated to its existing ContentArticle, rather than copied into a second renderer.
    for (const guide of byType("platform")) {
      const result = await PlatformPage({ params: Promise.resolve({ slug: guide.slug }) });
      expect(result).toBeTruthy();
    }
    await expect(PlatformPage({ params: Promise.resolve({ slug: "missing-guide" }) })).rejects.toThrow("NOT_FOUND");
  });
  it("maps all reused tools to working first-phone routes and no hidden legacy agreement", async () => {
    const list = renderToStaticMarkup(await ToolsPage());
    for (const [slug, to] of [["family-agreement", "/library/first-phone/pack"], ["setup-navigator", "/library/first-phone"], ["household-plan", "/plan"]]) {
      await expect(ToolPage({ params: Promise.resolve({ slug }) })).rejects.toThrow("REDIRECT " + to);
      expect(list).not.toContain("/library/tools/" + slug + '"');
    }
    // Someone without access is turned away before any address is passed on.
    gate.mockRejectedValueOnce(new Error("DENIED"));
    await expect(ToolPage({ params: Promise.resolve({ slug: "household-plan" }) })).rejects.toThrow("DENIED");
    await expect(ToolPage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toThrow("NOT_FOUND");
    await expect(PracticePage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toThrow("NOT_FOUND");
  });
});

describe("course and fictional practice interactions", () => {
  it("plays all 45 active lessons with their understand/do/output and tool links", () => {
    for (const course of getCourses()) for (let index = 0; index < course.lessons.length; index++) {
      const html = text(renderToStaticMarkup(<MemberCourseView course={course} toolHref={toolHref(course.toolId)} index={index} setIndex={() => {}}
        state={emptyMember()} ready update={() => {}} message="" />));
      const lesson = course.lessons[index];
      expect(html).toContain(lesson.title);
      for (const line of [...lesson.understand, ...lesson.do, lesson.output]) expect(html).toContain(line.replace(/\s+/g, " "));
      expect(html).toContain(`Lesson ${index + 1} of 3`);
    }
  });
  it("lesson buttons and dated completion update the actual validated state", () => {
    const course = getCourses()[0]; let index = 0; let state = emptyMember();
    const tree = () => MemberCourseView({ course, toolHref: "/plan", index, state, ready: true, message: "", setIndex: (next) => { index = next; },
      update: (change) => { state = parseMember(change(state), getMemberSchema())!; } });
    elements(tree()).filter((node) => node.type === "button").find((node) => node.props.children === "Next lesson")!.props.onClick();
    expect(index).toBe(1);
    const checkbox = () => elements(tree()).find((node) => node.type === "input")!;
    checkbox().props.onChange({ target: { checked: true } });
    expect(state.lessons[`${course.id}:1`]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(text(renderToStaticMarkup(tree()))).toContain("Marked complete by you on");
    checkbox().props.onChange({ target: { checked: false } }); expect(state.lessons).toEqual({});
  });
  it("renders each of the 60 branches, its reply, explanation and next line without grading", () => {
    for (const item of getConversations()) for (let index = 0; index < item.choices.length; index++) {
      const html = text(renderToStaticMarkup(<MemberPracticeView conversation={item} selected={String(index)} onChoose={() => {}} />));
      const branch = item.choices[index];
      for (const line of [branch.opening, branch.reply, branch.why, branch.followUp, item.nextStep]) expect(html).toContain(line.replace(/\s+/g, " "));
      expect(html).toContain("Fictional practice for an adult");
      expect(html).not.toMatch(/correct answer|\d+\s*\/\s*\d+|well done|points earned/i);
    }
  });
  it("shows real help on all 30 conversations before anyone chooses, with 999 first", () => {
    for (const item of getConversations()) for (const selected of [undefined, "0", "1"]) {
      const markup = renderToStaticMarkup(<MemberPracticeView conversation={item} selected={selected} onChoose={() => {}} />);
      const help = markup.slice(markup.indexOf("If it turns out to be real"));
      expect(help).toContain("call 999 now");
      expect(help.indexOf("999")).toBeLessThan(help.indexOf("<a "));
      for (const part of ["Don’t promise to keep it secret", "101", "frightened of someone at home", 'href="tel:08001111"', 'href="/emergency"']) expect(help).toContain(part);
    }
  });
  it("native opening controls choose both branches and no reply is shown before choosing", () => {
    const conversation = getConversations()[0]; let selected: string | undefined;
    const tree = () => MemberPracticeView({ conversation, selected, onChoose: (branch) => { selected = branch; } });
    expect(renderToStaticMarkup(tree())).not.toContain("A fictional reply");
    for (let index = 0; index < 2; index++) {
      elements(tree()).filter((node) => node.type === "input")[index].props.onChange();
      expect(selected).toBe(String(index));
      expect(text(renderToStaticMarkup(tree()))).toContain(conversation.choices[index].reply);
    }
  });
  it("reports unavailable reviewed changes instead of rendering internal drafts", () => {
    const html = renderToStaticMarkup(<MemberChanges consultations={[]} />);
    expect(html).toContain("No reviewed change announcements");
    expect(html).toContain("not evidence that a provider has changed a setting");
    expect(html).not.toContain("candidate update");
  });
});
