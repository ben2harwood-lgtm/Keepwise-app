import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
};
const review = { review: "docs/reviews/example.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
let root = "";
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "claims-"));
  mkdirSync(join(root, "docs/reviews"), { recursive: true });
  writeFileSync(join(root, "guide.mdx"), `${wording}\nIn an emergency, call 999.\n`);
  const head = "Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n";
  writeFileSync(join(root, "docs/reviews/example.md"), `${head}
- CLM-1234 approved for Academy 8-10: ${wording}
- CLM-1234 approved for course 8-11: ${wording}
- CLM-1234 approved for Academy 11-12: ${wording}
- CLM-1234 approved for course 12-14: ${wording} And never do anything else.
<!-- - CLM-1234 approved for course 15-18: ${wording} -->
X- CLM-1234 approved for course adults: ${wording}
- CLM-1240 approved for course 8-11: ${wording}
- CLM-1240 rejected: ${wording} Reason: too hard.
`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const check = (claim: object) => checkRegister({ claims: [claim] }, { root, today: "2026-12-23" });

describe("academy and course hold", () => {
  const approval = { approvedBy: "Ben", approvedOn: "2026-12-22" };
  const audienceReview = (area: string) => ({ area, audience: [area === "course" ? "8-11" : "8-10"], ...review });
  it.each([["course", "/course/one"], ["Academy", "/library/academy/8-10"]])("lets a %s claim past only with an audience review and then Ben's approval", (area, surface) => {
    const claim = { ...base, surfaces: [surface] };
    const audienceReviews = [audienceReview(area)];
    expect(check({ ...claim, ...approval, audienceReviews })).toEqual([]);
    expect(check({ ...claim, ...approval }).join()).toContain(`${area} claims are held`);
    expect(check({ ...claim, approvedBy: "Claude", approvedOn: "2026-12-22", audienceReviews }).join()).toContain("Ben must give the approval");
    expect(check({ ...claim, ...approval, approvedOn: "2026-12-21", audienceReviews }).join()).toContain("must come after the review");
  });

  it.each([
    ["names no audience", { audience: [] }],
    ["names an unknown audience", { audience: ["everyone"] }],
    ["names an Academy age", { audience: ["8-10"] }],
    ["is for the other area", { area: "Academy" }],
    ["has no file", { review: "docs/reviews/none.md" }],
    ["is by the author", { reviewer: review.author }],
    ["has the same person written differently", { reviewer: "claude  Writer-A" }],
    ["says Ben reviewed it", { reviewer: "Ben" }],
    ["has no author", { author: undefined }],
    ["names someone the file doesn't", { reviewer: "Claude reviewer C" }],
    ["path climbs out", { review: "docs/reviews/../../guide.mdx" }],
    ["date isn't real", { on: "2026-12-32" }],
    ["date is in the future", { on: "2026-12-24" }],
    ["date is before the rule", { on: "2026-12-20" }],
    ["passed only a longer line", { audience: ["12-14"] }],
    ["verdict is in a comment", { audience: ["15-18"] }],
    ["verdict isn't a list item", { audience: ["adults"] }],
  ])("stays held when the review %s", (_name, change) => {
    const claim = { ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [{ ...audienceReview("course"), ...change }] };
    expect(check(claim).join()).toContain("course claims are held");
  });

  it("needs the ages of an Academy page covered", () => {
    const claim = { ...base, ...approval, surfaces: ["/library/academy/15-16"], audienceReviews: [audienceReview("Academy")] };
    expect(check(claim).join()).toContain("for ages 15-16");
  });

  it("accepts ages split over several reviews, and needs each review to pass", () => {
    const claim = { ...base, ...approval, surfaces: ["/library/academy/8-10", "/library/academy/11-12"] };
    const second = { ...audienceReview("Academy"), audience: ["11-12"] };
    expect(check({ ...claim, audienceReviews: [audienceReview("Academy")] }).join()).toContain("for ages 11-12");
    expect(check({ ...claim, audienceReviews: [audienceReview("Academy"), second] })).toEqual([]);
    expect(check({ ...claim, audienceReviews: [audienceReview("Academy"), { ...second, on: "2026-12-23" }] }).join()).toContain("must come after the review");
  });

  it("accepts lines split over several reviews, and stops at a file it can't read", () => {
    const claim = { ...base, ...approval, surfaces: ["/course/one"], lines: ["Second line."], audienceReviews: [audienceReview("course")] };
    expect(check(claim).join()).toContain('this exact line: "Second line."');
    writeFileSync(join(root, "docs/reviews/second.md"), "Reviewer: Claude reviewer C\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course 8-11: Second line.\n");
    const second = { ...audienceReview("course"), review: "docs/reviews/second.md", reviewer: "Claude reviewer C" };
    expect(check({ ...claim, audienceReviews: [...claim.audienceReviews, second] })).toEqual([]);
    expect(check({ ...claim, audienceReviews: [...claim.audienceReviews, second], courseCopyFile: "copy.json" }).join()).toContain("can't match to a review");
  });

  it("lapses when the wording or an extra line changes after the review", () => {
    const claim = { ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [audienceReview("course")] };
    expect(check(claim)).toEqual([]);
    expect(check({ ...claim, wording: "In an emergency, call 999." }).join()).toContain("no listed review passes this exact line");
    expect(check({ ...claim, scenes: ["A new scene."] }).join()).toContain("no listed review passes this exact line");
  });

  it("needs every age for a shared Academy page", () => {
    for (const surface of ["/library/academy", "/library/academy/[track]"]) {
      const claim = { ...base, ...approval, surfaces: [surface], audienceReviews: [audienceReview("Academy")] };
      expect(check(claim).join()).toContain("for ages 11-12, 13-14, 15-16, 17-18, adults");
    }
  });

  it("stays held when the same file also rejects the line, or only the claim's extra lines name the course", () => {
    const claim = { ...base, ...approval, id: "CLM-1240", surfaces: ["/course/one"], audienceReviews: [audienceReview("course")] };
    expect(check(claim).join()).toContain("a listed review rejects");
    expect(check({ ...base, ...approval, lines: ["Start the course."] }).join()).toContain("course claims are held");
  });

  it("needs a review for each held area, and never clears device checks", () => {
    const both = { ...base, ...approval, surfaces: ["/course/one", "/library/academy/8-10"], audienceReviews: [audienceReview("course")] };
    expect(check(both)).toEqual([expect.stringContaining("Academy claims are held")]);
    const device = { ...base, ...approval, surfaces: ["/library/x/browser-check"], audienceReviews: [audienceReview("device checks")] };
    expect(check(device)).toEqual([expect.stringContaining("device checks claims are held")]);
  });
});
