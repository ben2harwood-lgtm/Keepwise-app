import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isLaunchPath } from "../../lib/launch";

/** Every child-facing learning page gives the adult the same disclosure script and the emergency signpost. */
const pages = ["app/library/academy/[track]/[activity]/page.tsx", "app/course/[session]/page.tsx", "app/course/the-voice-and-the-ask/page.tsx"];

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
  it("the emergency page is on the launch list", () => {
    expect(isLaunchPath("/emergency")).toBe(true);
  });
});
