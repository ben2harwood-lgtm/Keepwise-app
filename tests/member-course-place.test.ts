import { afterEach, describe, expect, it, vi } from "vitest";
import { lessonFromHash, openLesson } from "../components/MemberCourse";

afterEach(() => vi.unstubAllGlobals());

describe("the lesson you are on survives a reload", () => {
  it("puts Next lesson's place in the address, which the course reads when it opens", () => {
    let url = "https://fictional.test/library/courses/apple-basics";
    const state = { router: "kept" };
    const replaceState = vi.fn((s: unknown, _: string, next: string) => { url = url.split("#")[0] + next; });
    vi.stubGlobal("window", { history: { state, replaceState } });
    let shown = 0;
    openLesson(1, (i) => { shown = i; });
    expect(shown).toBe(1);
    // Replaces the address (no extra history entry) and keeps the router's own history state.
    expect(replaceState).toHaveBeenCalledWith(state, "", "#lesson-2");
    // After a reload the course opens on the same lesson.
    expect(lessonFromHash(new URL(url).hash, 5)).toBe(1);
  });
});
