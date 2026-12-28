import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isLaunchPath } from "../../lib/launch";

/** Every child-facing learning page gives the adult the same disclosure script and the emergency signpost. */
const pages = ["app/library/academy/[track]/[activity]/page.tsx"];
// The course renders its script from one component on every surface (PR 349): check that component and its wording.
const coursePages = ["app/course/[session]/draft.tsx", "app/course/the-voice-and-the-ask/draft.tsx"];

describe("disclosure script on learning pages", () => {
  for (const page of pages) {
    it(`${page} says what to do if a child tells you something real`, () => {
      const src = readFileSync(page, "utf8");
      expect(src).toContain("Thank you for telling me. We can stop.");
      expect(src).toContain("find someone who can help");
      expect(src).toContain("0800 1111");
      expect(src).toContain("/emergency");
    });
  }
  for (const page of coursePages) {
    it(`${page} gives the adult the course disclosure script`, () => {
      expect(readFileSync(page, "utf8")).toMatch(/<Disclosure\b/);
    });
  }
  it("the course disclosure script says what to do if a child tells you something real", () => {
    const src = readFileSync("components/course/Disclosure.tsx", "utf8") + readFileSync("components/course/help.tsx", "utf8");
    expect(src).toContain("Thank you for telling me.");
    expect(src).toContain("0800 1111");
    expect(src).toContain("/emergency");
    // 27 Dec 2026 shared script: police on 101 or children’s social services, then the Northern Ireland routes.
    expect(src).toMatch(/police on 101, or contact children.s social services[^.]*\. In Scotland[^.]*\. In Northern Ireland, that.s the Gateway team/);
  });
  it("the emergency page is on the launch list", () => {
    expect(isLaunchPath("/emergency")).toBe(true);
  });
});
