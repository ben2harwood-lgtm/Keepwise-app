import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canApprove } from "../../lib/trust/approver.mjs";
import { benReads } from "../../scripts/astra-approval.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const astra = { approvedBy: "Astra", approvedOn: "2026-12-23", astraReview: "docs/astra/one.md" };
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.", ...astra,
};
const HEAD = "Checker: Astra\nDate: 2026-12-23\nSent: a.md 0123456789ab\nAnswer: a-answer.md abcdef012345\n";
const roots: string[] = [];
let root = "";
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "astra-"));
  roots.push(root);
  for (const dir of ["docs/astra", "docs/reviews"]) mkdirSync(join(root, dir), { recursive: true });
  put("guide.mdx", `${wording}\nIn an emergency, call 999.\nThe plan costs £99 a year.\nWe keep your answers on this phone.\n`);
  put("docs/astra/one.md", `${HEAD}- passed: ${wording}\n- passed: In an emergency, call 999.\n- passed: The plan costs £99 a year.\n- passed: We keep your answers on this phone.\n`);
});
afterAll(() => roots.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const check = (change: object = {}) => checkRegister({ claims: [{ ...base, ...change }] }, { root, today: "2026-12-24" }).join("\n");

describe("wording Astra has checked", () => {
  it.each([wording, "The plan costs £99 a year.", "We keep your answers on this phone."])("passes with Astra's verdict on the exact words: %s", (line) => {
    expect(check({ wording: line })).toBe("");
  });

  it("is never recorded as Ben's, and nobody else can take Astra's place", () => {
    expect(check({ approvedBy: "Ben" })).toContain("only a claim Astra approved names astraReview");
    for (const approvedBy of ["Claude", "astra", "Codex", undefined]) expect(check({ approvedBy })).toContain('needs approvedBy "Ben" or "Astra"');
    expect([canApprove("Ben"), canApprove("Astra"), canApprove("Claude"), canApprove(undefined)]).toEqual([true, true, false, false]);
    put("docs/astra/one.md", `${HEAD.replace("Checker: Astra", "Checker: Claude")}- passed: ${wording}\n`);
    expect(check()).toContain('must say "Checker: Astra" once');
  });

  it.each([
    ["emergency words", { wording: "In an emergency, call 999." }],
    ["a hidden character in 999", { lines: ["Call 9\u200b99 now."] }],
    ["child-safety words in a second line", { lines: ["Tell them what to do about blackmail."] }],
    ["the privacy notice", { surfaces: ["/privacy"] }],
    ["the terms, by source file", { sources: ["app/terms/page.tsx"] }],
    ["the first-hour page", { surfaces: ["/guides/example", "/first-hour"] }],
    ["a line about Ben", { lines: ["Ben built this for families."] }],
    ["the about page", { surfaces: ["/about"] }],
    ["the privacy notice, by full address", { surfaces: ["https://keepwise.uk/privacy#cookies"] }],
    ["999 written as HTML", { lines: ["Call 9&#57;9 now."] }],
    ["self-harm with another hyphen", { lines: ["If they talk about self\u2011harm, stay with them."] }],
    ["cyberbullying", { lines: ["Cyberbullying can follow them home."] }],
    ["a request for pictures", { lines: ["Asks for private pictures or videos."] }],
    ["a child being told it isn't their fault", { lines: ["You are not in trouble, and it is not your fault."] }],
    ["how harm can start", { lines: ["This is how adults who want to harm young people start."] }],
    ["a line Ben held by name", { id: "CLM-853" }],
    ["the checker's answer about pictures", { id: "CLM-2023" }],
    ["no page named", { surfaces: [] }],
  ])("still needs Ben for %s", (_name, change) => {
    expect(check(change)).toContain("Ben must read this one");
  });

  it("keeps tools and files that only share a legal page's name with Astra", () => {
    expect(benReads({ ...base, surfaces: ["/library/x/privacy-review"], sources: ["lib/household/offline-copy.ts"] })).toBeNull();
    expect(benReads({ ...base, surfaces: ["iOS and Android offline emergency page"] })).not.toBeNull();
  });

  it("keeps ordinary price, health and legal lines with Astra", () => {
    for (const line of ["You can ask for a refund within 14 days.", "Screens before bed can make it harder to sleep.", "Consumer law gives you other rights."]) {
      expect(benReads({ ...base, wording: line })).toBeNull();
    }
  });

  it.each([
    ["the file is missing", { astraReview: "docs/astra/none.md" }, "does not exist"],
    ["no file is named", { astraReview: undefined }, "must name a file"],
    ["the path climbs out", { astraReview: "docs/astra/../../guide.mdx" }, "must name a file"],
    ["the date is another day", { approvedOn: "2026-12-24" }, 'must say "Date: 2026-12-24" once'],
    ["the date is before the rule", { approvedOn: "2026-12-21" }, "real day"],
    ["the date hasn't come", { approvedOn: "2026-12-25" }, "real day"],
    ["one of its lines wasn't checked", { fixedParts: ["Then tap Done."] }, '"- passed: Then tap Done."'],
    ["its words are in a course file", { courseCopyFile: "guide.mdx" }, "can't match"],
  ])("fails when %s", (_name, change, reason) => {
    expect(check(change)).toContain(reason);
  });

  it.each([
    ["no record of what was sent", (text: string) => text.replace(/^Sent.*\n/m, ""), "text sent"],
    ["no saved answer", (text: string) => text.replace(/^Answer.*\n/m, ""), "saved answer"],
    ["a verdict inside a comment", (text: string) => text.replace("- passed", "<!--\n- passed"), "unclear line"],
    ["a longer line than the page shows", (text: string) => text.replace("choose Family.", "choose Family. Then stop."), "needs this exact line"],
  ])("fails with %s", (_name, change, reason) => {
    put("docs/astra/one.md", change(`${HEAD}- passed: ${wording}\n`));
    expect(check()).toContain(reason);
  });

  it("stays blocked by a failure in any answer until a recheck replaces it", () => {
    put("docs/astra/two.md", `${HEAD}- failed: “Open Settings, then choose Family” Reason: the menu moved.\n`);
    expect(check()).toContain("docs/astra/two.md fails");
    put("docs/astra/one.md", `${HEAD}Replaces: docs/astra/two.md\n- passed: ${wording}\n`);
    expect(check()).toBe("");
    put("docs/astra/one.md", `${HEAD}Replaces: docs/astra/one.md\n- passed: ${wording}\n- failed: ${wording} Reason: unsure.\n`);
    expect(check()).toContain("docs/astra/one.md fails");
  });

  it.each(["- Failed: X Reason: y", "* failed: X Reason: y", "- **failed**: X", "- rejected: X", "- unsure: X", "- failed: X (the menu moved)", "I could not check two of these."])("doesn't skip a verdict it can't read: %s", (line) => {
    put("docs/astra/two.md", `${HEAD}${line.replace("X", wording)}\n`);
    expect(check()).toContain("docs/astra/two.md has an unclear line");
  });

  it("doesn't let an older pass replace a later failure", () => {
    put("docs/astra/two.md", `${HEAD.replace("2026-12-23", "2026-12-24")}- failed: ${wording} Reason: the menu moved.\n`);
    put("docs/astra/one.md", `${HEAD}Replaces: docs/astra/two.md\n- passed: ${wording}\n`);
    expect(check()).toContain("docs/astra/two.md fails");
  });

  it("needs the age-group review as well for a course line", () => {
    const course = { surfaces: ["/course/one"] };
    expect(check(course)).toContain("course claims are held");
    put("docs/reviews/course-one.md", `Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course 8-11: ${wording}\n`);
    const review = { area: "course", audience: ["8-11"], review: "docs/reviews/course-one.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
    expect(check({ ...course, audienceReviews: [review] })).toBe("");
    expect(check({ ...course, audienceReviews: [{ ...review, on: "2026-12-24" }] })).toContain("Astra's approval must come after the review");
  });
});
