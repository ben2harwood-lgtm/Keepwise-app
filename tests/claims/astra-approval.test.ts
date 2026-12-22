import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canApprove } from "../../lib/trust/approver.mjs";
import { benReads, changedHistory } from "../../scripts/astra-approval.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const price = "The plan costs £99 a year.";
const urgent = "In an emergency, call 999.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
  approvedBy: "Astra", approvedOn: "2026-12-23", astraReview: "docs/astra/one.json",
};
const SENT = `### Page D1: /guides/example\n\n[D1.1] (heading) ${wording}\n[D1.2] ${price} It renews.\n[D1.3] ${urgent}\n[D1.4] Wait 2³ days.\n### Page D2: /guides/other\n[D2.1] ${price}\n`;
const roots: string[] = [];
let root = "";
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
const line = (text: string, item: string) => ({ text, item });

type Extra = { answer?: string; sent?: string; claims?: object[] } & Record<string, unknown>;
/** Saves the text sent, Astra's answer and the record that ties them to claims. */
function record(name = "one", { answer: lists = "PASSED: D1.1-D1.4, D2.1", sent = SENT, claims, ...rest }: Extra = {}) {
  // Astra gives all three lists. A test names only the ones it is about.
  const answer = ["PASSED", "FAILED", "NOT CHECKED"].reduce((text, label) => text.includes(label) || rest.short ? text : `${text}\n${label}: none`, lists);
  const save = (kind: string, text: string) => {
    const file = `docs/astra/originals/${name}-${kind}.md`;
    put(file, text);
    return { file, sha256: createHash("sha256").update(text).digest("hex") };
  };
  put(`docs/astra/${name}.json`, JSON.stringify({
    checker: "Astra", model: "GPT-6.2 Astra", answeredAt: "2026-12-23T09:10:00Z", sent: save("sent", sent), answer: save("answer", answer),
    delivered: { by: "Ben", message: "https://claude.ai/code/project/x?message=y" },
    compared: { by: "Claude reviewer B", writer: "Claude writer A", on: "2026-12-23" },
    claims: claims ?? [{ id: "CLM-1234", surfaces: ["/guides/example"], scope: base.scope, lines: [line(wording, "D1.1")] }], ...rest,
  }));
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "astra-"));
  roots.push(root);
  for (const dir of ["docs/astra/originals", "docs/reviews"]) mkdirSync(join(root, dir), { recursive: true });
  put("guide.mdx", `${wording}\n${urgent}\n${price}\nWait 23 days.\n`);
  record();
});
afterAll(() => roots.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const check = (change: object = {}) => checkRegister({ claims: [{ ...base, ...change }] }, { root, today: "2026-12-26" }).join("\n");
const lines = (...all: { text: string; item: string }[]) => ({ claims: [{ id: "CLM-1234", surfaces: ["/guides/example"], scope: base.scope, lines: all }] });
const byBen = { wording: urgent, approvedBy: "Ben", approvedOn: "2026-12-24" };

describe("wording Astra has checked", () => {
  it("passes on Astra's own verdict on the exact words, as a whole line or whole sentences of one", () => {
    expect(check()).toBe("");
    record("one", lines(line(price, "D1.2")));
    expect(check({ wording: price })).toBe("");
  });

  it("is never recorded as Ben's, and nobody else can take Astra's place", () => {
    for (const approvedBy of ["Claude", "astra", "Codex", undefined]) expect(check({ approvedBy })).toContain('needs approvedBy "Ben" or "Astra"');
    expect([canApprove("Ben"), canApprove("Astra"), canApprove("Claude"), canApprove(undefined)]).toEqual([true, true, false, false]);
    record("one", { checker: "Claude" });
    expect(check()).toContain('must have checker "Astra"');
    record("one", { model: "Claude Opus" });
    expect(check()).toContain("name the Astra model");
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
    ["the silent call to 999", { lines: ["If prompted, press 55."] }],
    ["a secret online friendship", { lines: ["Someone you met online wants you to keep your chats a secret."] }],
    ["A&E", { lines: ["Go to A&amp;E straight away if your child has difficulty breathing."] }],
    ["a missing child", { lines: ["You do not have to wait a day to report a missing child."] }],
    ["the director", { lines: ["Our sole director answers every email."] }],
    ["a guide about a child-safety subject", { surfaces: ["/guides/nudify-apps"] }],
    ["an offline notice", { id: "CLM-399-001", surfaces: ["/account"] }],
    ["a line marked for Ben", { reader: "Ben" }],
  ])("still needs Ben for %s", (_name, change) => {
    expect(check(change)).toContain("Ben must read this one");
  });

  it("keeps tools and files that only share a legal page's name with Astra", () => {
    expect(benReads({ ...base, surfaces: ["/library/x/privacy-review"], sources: ["lib/household/offline-copy.ts"] })).toBeNull();
    for (const line of ["Tap 5 or 55 in the list.", "Keep a note of the password.", "One setting is missing."]) {
      expect(benReads({ ...base, wording: line })).toBe(line.startsWith("Tap") ? "it is emergency wording" : null);
    }
    expect(benReads({ ...base, surfaces: ["iOS and Android offline emergency page"] })).not.toBeNull();
  });

  it("keeps ordinary price, health and legal lines with Astra", () => {
    for (const line of ["You can ask for a refund within 14 days.", "Screens before bed can make it harder to sleep.", "Consumer law gives you other rights."]) {
      expect(benReads({ ...base, wording: line })).toBeNull();
    }
  });

  it.each([
    ["the file is missing", { astraReview: "docs/astra/none.json" }, "does not exist"],
    ["no file is named", { astraReview: undefined }, "must name a .json file"],
    ["the path climbs out", { astraReview: "docs/astra/../../one.json" }, "must name a .json file"],
    ["the approval comes before the comparison", { approvedOn: "2026-12-22" }, "must not come before"],
    ["the date hasn't come", { approvedOn: "2026-12-27" }, "real day"],
    ["one of its lines wasn't checked", { fixedParts: ["Then tap Done."] }, "checked other words"],
    ["it is another claim with the same words", { id: "CLM-1235" }, "must list CLM-1235 once"],
    ["it is now on another page", { surfaces: ["/guides/example", "/guides/other"] }, "other pages or another scope"],
    ["it is now for another plan", { scope: "The Plus plan." }, "other pages or another scope"],
    ["its words are in a course file", { courseCopyFile: "guide.mdx" }, "can't match"],
    ["its end date isn't a day", { endsOn: "2027-02-30" }, "endsOn must be a real day"],
  ])("fails when %s", (_name, change, reason) => {
    expect(check(change)).toContain(reason);
  });

  it("checks the order of the words, and never treats similar words as the same", () => {
    record("one", lines(line(wording, "D1.1"), line(price, "D1.2")));
    expect(check({ lines: [price] })).toBe("");
    expect(check({ wording: price, lines: [wording] })).toContain("in another order");
    record("one", lines(line("Wait 23 days.", "D1.4")));
    expect(check({ wording: "Wait 23 days." })).toContain('line D1.4 of the text sent is not "Wait 23 days."');
  });

  it("doesn't accept part of a sentence, or a line from another page", () => {
    record("one", lines(line("choose Family.", "D1.1")));
    expect(check({ wording: "choose Family." })).toContain("line D1.1 of the text sent is not");
    record("one", lines(line(price, "D2.1")));
    expect(check({ wording: price })).toContain("was checked on /guides/other");
  });

  it.each([
    ["isn't mentioned", "PASSED: D1.2-D1.4"],
    ["wasn't checked", "PASSED: D1.1-D1.4\nNOT CHECKED: D1.1"],
    ["both passes and fails", "PASSED: D1.1\nFAILED: D1.1"],
    ["is only praised", "D1.1 looks fine. VERDICT: PASS"],
    ["fails with a finding", "PASSED (3): D1.1 to D1.3.\n**FAILED** (1)\n- D1.1 (J01-2, wrong menu), and D1.4"],
  ])("fails when a line %s in the answer", (_name, answer) => {
    record("one", { answer });
    expect(check()).toContain("Astra did not pass D1.1");
  });

  it.each([
    ["a list that can't be read", { answer: "PASSED: all of page D1" }, "can't be read"],
    ["a missing list", { answer: "PASSED: D1.1", short: true }, "must have a PASSED, a FAILED and a NOT CHECKED list"],
    ["a failure that names no line", { answer: "PASSED: D1.1\nFAILED: the menu line" }, "can't be read"],
    ["a range over two pages", { answer: "PASSED: D1.1-D2.1" }, "can't be read"],
    ["a verdict on a line that wasn't sent", { answer: "PASSED: D1.1, D9.9" }, "which wasn't sent"],
    ["an answer changed after it was saved", { answer: "PASSED: D1.1", sha: 1 }, "different fingerprint"],
    ["no message from Ben", { delivered: { by: "Claude", message: "https://claude.ai/x" } }, "in which Ben handed over"],
    ["a writer who compared their own copy", { compared: { by: "Claude writer a", writer: "Claude Writer A", on: "2026-12-23" } }, "can't be its writer"],
    ["no time of answering", { answeredAt: "2026-12-23" }, "needs answeredAt"],
  ])("fails with %s", (_name, extra, reason) => {
    record("one", extra);
    if ("sha" in extra) put("docs/astra/originals/one-answer.md", "PASSED: D1.1-D1.4");
    expect(check()).toContain(reason);
  });

  it("reads one job from a file that holds several, with the lists as Astra writes them", () => {
    const sent = `## Job 1\n[E1] Something else.\n# JOB 2: Guides\n# keepwise.uk/guides/example: every word\n[E1] (title) Open Settings</settings>, then choose Family.\n`;
    const answer = "## Job 1\nPASSED: none\nFAILED: E1 (J01-1)\nNOT CHECKED: none\n\n## Job 2\nLINE RECORD\n- **PASSED** (1): E1.\n- **FAILED:** none\n- **NOT CHECKED:** none.\n\nMISSING: nothing\n";
    record("one", { sent, answer, job: 2, ...lines(line(wording, "E1")) });
    expect(check()).toBe("");
    record("one", { sent, answer, job: 1, ...lines(line(wording, "E1")) });
    expect(check()).toContain("line E1 of the text sent is not");
    record("one", { sent, answer, job: 3, ...lines(line(wording, "E1")) });
    expect(check()).toContain('no single "Job 3"');
    record("one", { sent, answer, ...lines(line(wording, "E1")) });
    expect(check()).toContain("sent two lines numbered E1");
  });

  it("fails on a file it can't read, even one the claim doesn't name", () => {
    put("docs/astra/two.json", "- failed: Open Settings");
    expect(check()).toContain("docs/astra/two.json is not JSON");
  });
});

describe("a line Astra failed", () => {
  const failed = (answeredAt: string) => record("two", { answer: "FAILED: D1.1, D1.3", answeredAt, claims: [] });

  it("stays blocked until a later answer that names the earlier one passes it", () => {
    failed("2026-12-23T09:00:00Z");
    expect(check()).toContain("Astra failed D1.1 in docs/astra/two.json");
    record("one", { replaces: ["docs/astra/two.json"] });
    expect(check()).toBe("");
    for (const time of ["2026-12-23T09:10:00Z", "2026-12-23T11:00:00Z"]) {
      failed(time);
      expect(check()).toContain("Astra failed D1.1");
    }
  });

  it("is spotted through small differences, and as one sentence of a longer line", () => {
    failed("2026-12-23T09:00:00Z");
    expect(check({ approvedBy: "Ben", approvedOn: "2026-12-22", astraReview: undefined, wording: `Then “${wording.replace(".", "")}”.`, lines: ["OPEN SETTINGS, then choose “Family”"] })).toContain("Astra failed D1.1");
    expect(check({ approvedBy: "Ben", approvedOn: "2026-12-22", astraReview: undefined, wording, lines: [`First unlock it. ${wording} Then stop.`] })).toContain("Astra failed D1.1");
  });

  it("blocks Ben's approval too, unless Ben overrules it by name", () => {
    failed("2026-12-23T09:00:00Z");
    record("one", { claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line(urgent, "D1.3")] }] });
    expect(check(byBen)).toContain("Astra failed D1.3");
    expect(check({ ...byBen, benOverrules: ["docs/astra/two.json"] })).toBe("");
    expect(check({ benOverrules: ["docs/astra/two.json"] })).toContain("only a claim Ben approved");
  });
});

describe("a line Ben reads", () => {
  it("needs Astra's pass first, and keeps both decisions", () => {
    expect(check({ ...byBen, astraReview: undefined })).toContain("astraReview must name");
    record("one", lines(line(urgent, "D1.3")));
    expect(check(byBen)).toBe("");
    record("one", { ...lines(line(urgent, "D1.3")), answer: "NOT CHECKED: D1.3" });
    expect(check(byBen)).toContain("Astra did not pass D1.3");
  });

  it("keeps an approval Ben gave before the rule, and an ordinary line Ben approves", () => {
    expect(check({ ...byBen, approvedOn: "2026-12-22", astraReview: undefined })).toBe("");
    expect(check({ approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined })).toBe("");
  });
});

it("needs the age-group review as well for a course line, for every age it lists", () => {
  const course = { surfaces: ["/course/one"], astraReview: ["docs/astra/one.json", "docs/astra/two.json"] };
  for (const name of ["one", "two"]) record(name, { sent: SENT.replace("/guides/example", "/course/one"), claims: [{ id: "CLM-1234", surfaces: ["/course/one"], scope: base.scope, lines: [line(wording, "D1.1")] }] });
  expect(check(course)).toContain("course claims are held");
  const review = { area: "course", audience: ["8-11"], review: "docs/reviews/course-one.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
  const passed = (ages: string) => put("docs/reviews/course-one.md", `Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course ${ages}: ${wording}\n`);
  passed("8-11");
  expect(check({ ...course, audienceReviews: [review] })).toBe("");
  expect(check({ ...course, astraReview: "docs/astra/one.json", audienceReviews: [review] })).toContain("must list two files");
  expect(check({ ...course, audienceReviews: [{ ...review, on: "2026-12-24" }] })).toContain("Astra's approval must come after the review");
  expect(check({ ...course, audienceReviews: [{ ...review, audience: ["8-11", "adults"] }] })).toContain("for ages adults");
  passed("8-11, adults");
  expect(check({ ...course, audienceReviews: [{ ...review, audience: ["8-11", "adults"] }] })).toBe("");
});

it("spots a record that was edited or removed, but not a new one", () => {
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8" });
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "one");
  record("two");
  git("add", ".");
  git("commit", "-qm", "two");
  expect(changedHistory(root, "HEAD^1")).toEqual([]);
  rmSync(join(root, "docs/astra/originals/two-answer.md"));
  put("docs/astra/one.json", "{}");
  git("add", ".");
  git("commit", "-qm", "three");
  expect(changedHistory(root, "HEAD^1")).toEqual(["docs/astra/one.json", "docs/astra/originals/two-answer.md"]);
});
