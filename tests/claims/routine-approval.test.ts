import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sensitiveReason } from "../../scripts/claims-approval.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.", sensitivity: "routine",
};
const review = { review: "docs/reviews/example.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
const routineApproval = { rule: "ben-2026-12-21-sensitive-only", ...review };
let root = "";
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "claims-"));
  mkdirSync(join(root, "docs/reviews"), { recursive: true });
  writeFileSync(join(root, "guide.mdx"), `${wording}\nIn an emergency, call 999.\n`);
  const head = "Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n";
  writeFileSync(join(root, "docs/reviews/example.md"), `${head}
- CLM-1234 approved, routine: ${wording}
- CLM-1235 approved, routine: In an emergency, call 999.
- CLM-1236 approved, routine: ${wording} And never do anything else.
- CLM-1237 rejected: ${wording}
<!-- - CLM-1238 approved, routine: ${wording} -->
X- CLM-1239 approved, routine: ${wording}
- CLM-1234 approved for Academy 8-10: ${wording}
- CLM-1234 approved for course 8-11: ${wording}
- CLM-1240 approved for course 8-11: ${wording}
- CLM-1240 rejected: ${wording} Reason: too hard.
`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const check = (claim: object) => checkRegister({ claims: [claim] }, { root, today: "2026-12-23" });

describe("routine approval", () => {
  it("accepts a routine line with a named, independent review", () => {
    expect(check({ ...base, routineApproval })).toEqual([]);
  });

  it("never reads as if Ben approved it", () => {
    expect(check({ ...base, routineApproval, approvedBy: "Ben", approvedOn: "2026-12-22" }).join()).toContain("must not say Ben approved it");
    expect(check({ ...base, routineApproval: { ...routineApproval, reviewer: "Ben" } }).join()).toContain("not a review");
    expect(check({ ...base, approvedBy: "Claude", approvedOn: "2026-12-22" }).join()).toContain('approvedBy "Ben"');
    expect(check({ ...base }).join()).toContain('approvedBy "Ben"');
  });

  it.each([
    ["marked sensitive", { sensitivity: "sensitive" }, "marked sensitive"],
    ["not marked at all", { sensitivity: undefined }, "not marked"],
    ["privacy", { kind: "privacy" }, "kind is privacy"],
    ["held by Ben", { id: "CLM-853" }, "held it by name"],
    ["emergency wording labelled routine", { id: "CLM-1235", wording: "In an emergency, call 999." }, 'mentions "emergenc"'],
    ...["CLM-854", "CLM-863", "CLM-864", "CLM-869"].map((id) => [`${id}, held by Ben`, { id }, "held it by name"] as [string, object, string]),
    ["an outcome claim", { kind: "outcome" }, "kind is outcome"],
    ["on a page it doesn't name", { surfaces: [] }, "where it appears"],
    ["a research finding", { surfaces: ["/research"] }, "appears in /research"],
    ["hiding a sensitive extra line", { lines: ["In an emergency, call 999."] }, 'mentions "emergenc"'],
    ["about an emergency in its scope", { scope: "What to do in an emergency" }, "appears in"],
    ["on a legal page", { surfaces: ["/terms"] }, "appears in /terms"],
  ])("refuses a line that is %s", (_name, change, reason) => {
    expect(check({ ...base, routineApproval, ...change }).join()).toContain(reason);
    expect(check({ ...base, ...change, approvedBy: "Ben", approvedOn: "2026-12-22" })).toEqual([]);
  });

  it.each([
    "The plan costs £99.", "It is against the law.", "We store your answers.", "This may affect your child's sleep.",
    "Ben is an educator.", "Tell a teacher about bullying.", "Ask for a refund.",
    "This chat asked for an intimate picture.", "It can give an unsafe reply.", "You must be under 16.", "Dial 9\u200b99.", "Call 116\u00a0123.",
    "Children with more screen time are more likely to be overweight.", "This lowers the risk.",
  ])("treats this as sensitive even when labelled routine: %s", (line) => {
    expect(sensitiveReason({ ...base, wording: line })).not.toBeNull();
  });

  it.each([
    ["the file is missing", { review: "docs/reviews/none.md" }, "does not exist"],
    ["the file is somewhere else", { review: "guide.mdx" }, "docs/reviews/"],
    ["the path climbs out", { review: "docs/reviews/../../guide.mdx" }, "docs/reviews/"],
    ["the reviewer is the author", { reviewer: "claude  Writer-A" }, "also the author"],
    ["there is no reviewer", { reviewer: "" }, "name the reviewer"],
    ["there is no author", { author: undefined }, "name the author"],
    ["the date is not real", { on: "2026-12-32" }, "real day"],
    ["the date is in the future", { on: "2026-12-24" }, "real day"],
    ["the date is before the rule", { on: "2026-12-20" }, "real day"],
    ["the rule is not named", { rule: undefined }, "rule must be"],
  ])("refuses it when %s", (_name, change, reason) => {
    expect(check({ ...base, routineApproval: { ...routineApproval, ...change } }).join()).toContain(reason);
  });

  it.each([
    ["is only the start of a reviewed line", "CLM-1236"], ["was rejected", "CLM-1237"], ["is in a comment", "CLM-1238"],
    ["is not a list item", "CLM-1239"], ["isn't in the review", "CLM-1240"],
  ])("refuses wording that %s", (_name, id) => {
    expect(check({ ...base, id, routineApproval }).join()).toContain("needs this exact line");
  });

  it("needs every published string reviewed, and the people and day the review names", () => {
    expect(check({ ...base, routineApproval, fixedParts: ["Next"] }).join()).toContain("CLM-1234 approved, routine: Next");
    for (const change of [{ reviewer: "Claude reviewer C" }, { author: "Someone else" }, { on: "2026-12-23" }]) {
      expect(check({ ...base, routineApproval: { ...routineApproval, ...change } }).join()).toContain("must say");
    }
    expect(check({ ...base, routineApproval, evidence: "Approved by Ben on 22 December." }).join()).toContain("suggest Ben saw it");
  });

  it("refuses Ben's approval on a day that isn't real or hasn't come", () => {
    for (const approvedOn of ["2026-12-32", "2026-12-24"]) expect(check({ ...base, approvedBy: "Ben", approvedOn }).join()).toContain("approvedOn");
  });

  it("lapses when the wording changes after the review", () => {
    writeFileSync(join(root, "changed.mdx"), "Open Settings, then choose Screen Time.");
    expect(check({ ...base, routineApproval, wording: "Open Settings, then choose Screen Time.", sources: ["changed.mdx"] }).join()).toContain("needs this exact line");
  });

  it("belongs only to an approved claim", () => {
    expect(check({ ...base, status: "pending-ben", routineApproval }).join()).toContain("only an approved claim");
  });
});

describe("academy and course hold", () => {
  const approval = { approvedBy: "Ben", approvedOn: "2026-12-22" };
  const audienceReview = (area: string) => ({ area, audience: [area === "course" ? "8-11" : "8-10"], ...review });
  it.each([["course", "/course/one"], ["Academy", "/library/academy/8-10"]])("lets a %s claim past only with an audience review and then Ben's approval", (area, surface) => {
    const claim = { ...base, surfaces: [surface] };
    const audienceReviews = [audienceReview(area)];
    expect(check({ ...claim, ...approval, audienceReviews })).toEqual([]);
    expect(check({ ...claim, ...approval }).join()).toContain(`${area} claims are held`);
    expect(check({ ...claim, routineApproval, audienceReviews }).join()).toContain("Ben must give the approval");
    expect(check({ ...claim, ...approval, approvedOn: "2026-12-21", audienceReviews }).join()).toContain("must come after the review");
  });

  it.each([
    ["names no audience", { audience: [] }],
    ["names an unknown audience", { audience: ["everyone"] }],
    ["names an Academy age", { audience: ["8-10"] }],
    ["is for the other area", { area: "Academy" }],
    ["has no file", { review: "docs/reviews/none.md" }],
    ["covers another age", { audience: ["12-14"] }],
    ["is by the author", { reviewer: review.author }],
  ])("stays held when the review %s", (_name, change) => {
    const claim = { ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [{ ...audienceReview("course"), ...change }] };
    expect(check(claim).join()).toContain("course claims are held");
  });

  it("needs the ages of an Academy page covered, and one record for each area", () => {
    const claim = { ...base, ...approval, surfaces: ["/library/academy/15-16"], audienceReviews: [audienceReview("Academy")] };
    expect(check(claim).join()).toContain("doesn't cover ages 15-16");
    const twice = { ...base, ...approval, surfaces: ["/course/one"], audienceReviews: [audienceReview("course"), audienceReview("course")] };
    expect(check(twice).join()).toContain("course claims are held");
  });

  it("needs every age for a shared Academy page", () => {
    for (const surface of ["/library/academy", "/library/academy/[track]"]) {
      const claim = { ...base, ...approval, surfaces: [surface], audienceReviews: [audienceReview("Academy")] };
      expect(check(claim).join()).toContain("doesn't cover ages 11-12, 13-14, 15-16, 17-18, adults");
    }
  });

  it("stays held when the same file also rejects the line, or only the claim's extra lines name the course", () => {
    const claim = { ...base, ...approval, id: "CLM-1240", surfaces: ["/course/one"], audienceReviews: [audienceReview("course")] };
    expect(check(claim).join()).toContain("also rejects CLM-1240");
    expect(check({ ...base, ...approval, lines: ["Start the course."] }).join()).toContain("course claims are held");
  });

  it("needs a review for each held area, and never clears device checks", () => {
    const both = { ...base, ...approval, surfaces: ["/course/one", "/library/academy/8-10"], audienceReviews: [audienceReview("course")] };
    expect(check(both)).toEqual([expect.stringContaining("Academy claims are held")]);
    const device = { ...base, ...approval, surfaces: ["/library/x/browser-check"], audienceReviews: [audienceReview("device checks")] };
    expect(check(device)).toEqual([expect.stringContaining("device checks claims are held")]);
  });
});
