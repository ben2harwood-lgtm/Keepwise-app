import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fingerprint } from "../../scripts/approved-wording.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
};
const review = { review: "docs/reviews/example.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
let root = "";
const HEAD = "Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n";
const file = (name: string, text: string) => writeFileSync(join(root, "docs/reviews", name), HEAD + text);
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "claims-"));
  mkdirSync(join(root, "docs/reviews"), { recursive: true });
  writeFileSync(join(root, "guide.mdx"), `${wording}\nIn an emergency, call 999.\n`);
  writeFileSync(join(root, "docs/reviews/example.md"), `${HEAD}
- CLM-1234 approved for Academy 8-10: ${wording}
- CLM-1234 approved for course 8-11: ${wording}
- CLM-1234 approved for Academy 11-12: ${wording}
- CLM-1234 approved for course 12-14: ${wording} And never do anything else.
`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
/** Approved before the rule that Astra reads first, so only the age-group review is tested here (astra-approval.test.ts has the rest). */
const check = (claim: object) => {
  const { id, courseCopyFile, surfaces, scope } = claim as typeof base & { courseCopyFile?: string };
  return checkRegister({ claims: [claim] }, { root, today: "2026-12-23", before: courseCopyFile ? {} : { [id]: { words: fingerprint(claim as Parameters<typeof fingerprint>[0]), surfaces, scope } } });
};

describe("academy and course hold", () => {
  const approval = { approvedBy: "Ben", approvedOn: "2026-12-22" };
  const audienceReview = (area: string) => ({ area, audience: [area === "course" ? "8-11" : "8-10"], ...review });
  it.each([["course", "/course/one"], ["Academy", "/library/academy/8-10"]])("lets a %s claim past only with an audience review and then Ben's approval", (area, surface) => {
    const claim = { ...base, surfaces: [surface] };
    const audienceReviews = [audienceReview(area)];
    expect(check({ ...claim, ...approval, audienceReviews })).toEqual([]);
    expect(check({ ...claim, ...approval }).join()).toContain(`${area} claims are held`);
    expect(check({ ...claim, approvedBy: "Claude", approvedOn: "2026-12-22", audienceReviews }).join()).toContain("Ben or Astra must give the approval");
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

  it("stays held when only the claim's extra lines name the course", () => {
    expect(check({ ...base, ...approval, lines: ["Start the course."] }).join()).toContain("course claims are held");
  });

  it.each([
    ["is rejected in a file the claim doesn't list", `- CLM-1250 rejected: ${wording} Reason: too hard.`, "docs/reviews/later.md rejects"],
    ["is rejected in quote marks", `- CLM-1250 rejected: "${wording}" Reason: too hard.`, "docs/reviews/later.md rejects"],
    ["is rejected with no reason", `- CLM-1250 rejected: ${wording}`, "unclear verdict"],
    ["has its reason written differently", `- CLM-1250 rejected: ${wording} (reason: too hard)`, "unclear verdict"],
    ["has a rejection in another shape", `* CLM-1250 Rejected - ${wording}`, "unclear verdict"],
    ["has a rejection with a mistyped id", `- CLM\u20131250 rejected: ${wording} Reason: too hard.`, "unclear verdict"],
    ["has a rejection with an age", `- CLM-1250 rejected for course 8-11: ${wording}`, "unclear verdict"],
  ])("stays held when the line %s", (_name, line, reason) => {
    file("first.md", `- CLM-1250 approved for course 8-11: ${wording}\n- CLM-12501 rejected: ${wording}\n`);
    const claim = { ...base, ...approval, id: "CLM-1250", surfaces: ["/course/one"], audienceReviews: [{ ...audienceReview("course"), review: "docs/reviews/first.md" }] };
    expect(check(claim)).toEqual([]);
    file("later.md", line);
    expect(check(claim).join()).toContain(reason);
    rmSync(join(root, "docs/reviews/later.md"));
  });

  it("lets a later review replace a rejection of the same words, only by naming the file", () => {
    file("no.md", `- CLM-1260 rejected: ${wording} Reason: the step before it was wrong.`);
    file("yes.md", `- CLM-1260 approved for course 8-11: ${wording}`);
    const record = { ...audienceReview("course"), review: "docs/reviews/yes.md" };
    const claim = { ...base, ...approval, id: "CLM-1260", surfaces: ["/course/one"] };
    expect(check({ ...claim, audienceReviews: [record] }).join()).toContain("docs/reviews/no.md rejects");
    expect(check({ ...claim, audienceReviews: [{ ...record, replaces: ["docs/reviews/no.md"] }] })).toEqual([]);
    const replacing = (no: string) => {
      writeFileSync(join(root, "docs/reviews/no.md"), no);
      return check({ ...claim, audienceReviews: [{ ...record, replaces: ["docs/reviews/no.md"] }] }).join();
    };
    const rejection = `- CLM-1260 rejected: ${wording} Reason: wrong.`;
    expect(replacing(`${HEAD.replace("12-22", "12-23")}${rejection}`)).toContain("no.md rejects"); // the rejection is newer
    expect(replacing(`${HEAD}${rejection}\n- CLM-1260 approved for course 15-18: Another line.`)).toContain("no.md rejects"); // for other ages
    file("first.md", `- CLM-1260 approved for course 15-18: ${wording}`);
    file("no.md", rejection);
    const other = { ...audienceReview("course"), audience: ["15-18"], review: "docs/reviews/first.md" };
    const later = { ...record, replaces: ["docs/reviews/no.md"] };
    expect(check({ ...claim, audienceReviews: [other, later] }).join()).toContain("no.md rejects"); // 15-18 wasn't looked at again
    expect(check({ ...claim, audienceReviews: [{ ...other, replaces: later.replaces }, later] })).toEqual([]);
    file("yes.md", `- CLM-1260 approved for course 8-11: ${wording}\n${rejection}`);
    file("no.md", "");
    expect(check({ ...claim, audienceReviews: [{ ...record, replaces: ["docs/reviews/yes.md"] }] }).join()).toContain("yes.md rejects");
  });

  it("refuses a file in docs/reviews that it would not read", () => {
    file("round 1.md", "");
    expect(check({ ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [audienceReview("course")] }).join()).toContain("not round 1.md");
    rmSync(join(root, "docs/reviews/round 1.md"));
  });

  it("refuses a file with hidden parts, and a record for an unknown area", () => {
    file("hidden.md", `- CLM-1270 approved for course 8-11: ${wording}\n<!-- note`);
    const claim = { ...base, ...approval, id: "CLM-1270", surfaces: ["/course/one"], audienceReviews: [{ ...audienceReview("course"), review: "docs/reviews/hidden.md" }] };
    expect(check(claim).join()).toContain("must not hold comments");
    expect(check({ ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [audienceReview("course"), { ...audienceReview("course"), area: "academy" }] }).join()).toContain("the area must be");
  });

  it.each([
    [["/library/advanced/teens"], "13-14, 15-16, 17-18, adults"], [["/library/advanced/ai-at-work/bring-it-home"], "adults"],
    [["/library/advanced"], "11-12, 13-14, 15-16, 17-18, adults"], [["/library/academy/8-10", "/library/advanced/grandparent"], "adults"],
    [[], "11-12, 13-14, 15-16, 17-18, adults"],
  ])("needs the right ages for %s", (surfaces, ages) => {
    const claim = { ...base, ...approval, scope: surfaces.length ? base.scope : "Academy step.", surfaces, audienceReviews: [audienceReview("Academy")] };
    expect(check(claim).join()).toContain(`for ages ${ages}`);
  });

  it("needs a review for each held area, and never clears device checks", () => {
    const both = { ...base, ...approval, surfaces: ["/course/one", "/library/academy/8-10"], audienceReviews: [audienceReview("course")] };
    expect(check(both)).toEqual([expect.stringContaining("Academy claims are held")]);
    const device = { ...base, ...approval, surfaces: ["/library/x/browser-check"], audienceReviews: [audienceReview("device checks")] };
    expect(check(device)).toEqual([expect.stringContaining("device checks claims are held")]);
  });
});
