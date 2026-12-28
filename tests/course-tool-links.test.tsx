import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemberCourseView } from "../components/MemberCourse";
import { courseToolHref, getCourse, getCourses } from "../lib/member/content";
import { emptyMember } from "../lib/member/state";
import { shouldServe } from "../lib/launch";

const view = (id: string) => {
  const course = getCourse(id)!;
  return renderToStaticMarkup(<MemberCourseView course={course} toolHref={courseToolHref(course)} index={0} setIndex={() => {}}
    state={emptyMember()} ready update={() => {}} message="" />);
};

describe("Open the linked tool goes to the course's own tool (flow review, 23 Dec)", () => {
  it("never sends Privacy, AI Explained, AI Companions or Conversations to the first-phone pack", () => {
    for (const id of ["privacy-photos-and-digital-footprints", "ai-explained-for-parents", "ai-companions", "conversations-without-the-lecture"]) {
      expect(view(id), id).not.toContain('href="/library/first-phone/pack"');
    }
    // No tool of their own here: the link is left out, and the download link stays.
    for (const id of ["privacy-photos-and-digital-footprints", "ai-explained-for-parents", "ai-companions"]) {
      expect(view(id), id).not.toContain("Open the linked tool");
      expect(view(id), id).toContain('href="/library/household#keep-a-copy"');
    }
    // Conversations practises conversations.
    expect(view("conversations-without-the-lecture")).toContain('<a href="/library/practice">Open the linked tool</a>');
  });

  it("keeps every other course's link as before, each to a page that is served", () => {
    for (const course of getCourses()) {
      const href = courseToolHref(course);
      if (href) expect(shouldServe(href, undefined), course.id).toBe(true);
    }
    expect(courseToolHref(getCourse("their-first-phone")!)).toBe("/plan");
    expect(courseToolHref(getCourse("ai-and-homework")!)).toBe("/library/tools/ai-homework-agreement");
  });
});
