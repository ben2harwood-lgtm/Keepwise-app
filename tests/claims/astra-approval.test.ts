import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canApprove } from "../../lib/trust/approver.mjs";
import { benReads, changedHistory } from "../../scripts/astra-approval.mjs";
import { fingerprint } from "../../scripts/approved-wording.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const price = "The plan costs £99 a year.";
const urgent = "In an emergency, call 999.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/example"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
  approvedBy: "Astra", approvedOn: "2026-12-24", astraReview: "docs/astra/one.json",
};
const SENT = `### Page D1: /guides/example\n\n[D1.1] (heading) ${wording}\n[D1.2] ${price} It renews.\n[D1.3] ${urgent}\n[D1.4] Wait 2³ days.\n### Page D2: /guides/other\n[D2.1] ${price}\n`;
const roots: string[] = [];
let root = "";
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
const line = (text: string, ...items: string[]) => ({ text, items });
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

type Extra = { answer?: string; sent?: string; claims?: object[] } & Record<string, unknown>;
/** Saves the text sent, Astra's answer and the record that ties them to claims. */
function record(name = "one", { answer: lists = "PASSED: D1.1-D1.4, D2.1", sent = SENT, claims, compared, ...rest }: Extra = {}) {
  // Astra gives all three lists. A test names only the ones it is about.
  const answer = ["PASSED", "FAILED", "NOT CHECKED"].reduce((text, label) => text.includes(label) || rest.short ? text : `${text}\n${label}: none`, lists);
  const save = (kind: string, text: string) => {
    const file = `docs/astra/originals/${name}.${kind}.md`;
    put(file, text);
    return { file, sha256: sha(text) };
  };
  if (!rest.job && name !== "one") sent += `\nJob for ${name}.\n`; // Each job sent is its own, and has one answer.
  const files = { sent: save("sent", sent), answer: save("answer", answer) };
  put(`docs/astra/${name}.json`, JSON.stringify({
    checker: "Astra", model: "GPT-6.2 Astra", answeredAt: "2026-12-23T09:10:00Z", ...files,
    delivered: { by: "Ben", message: "https://claude.ai/code/project/x?message=y" },
    compared: { by: "Claude reviewer B", writer: "Claude writer A", at: "2026-12-23T12:00:00Z", files: [files.sent.sha256, files.answer.sha256], ...(compared as object) },
    claims: claims ?? [{ id: "CLM-1234", surfaces: ["/guides/example"], scope: base.scope, lines: [line(wording, "D1.1")] }], ...rest,
  }));
}
beforeEach(() => {
  before = {};
  root = mkdtempSync(join(tmpdir(), "astra-"));
  roots.push(root);
  for (const dir of ["docs/astra/originals", "docs/reviews"]) mkdirSync(join(root, dir), { recursive: true });
  put("guide.mdx", `${wording}\n${urgent}\n${price}\nWait 23 days.\n`);
  record();
});
afterAll(() => roots.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
type Earlier = Record<string, { words: string; surfaces: string[]; scope: string }>;
let before: Earlier = {};
/** Lists the claim as one Ben approved before the rule. */
const approvedEarlier = (change: object) => {
  const { surfaces, scope } = base;
  before = { "CLM-1234": { words: fingerprint({ ...base, ...change } as unknown as Parameters<typeof fingerprint>[0]), surfaces, scope } };
};
const check = (change: object = {}) => checkRegister({ claims: [{ ...base, ...change }] }, { root, today: "2026-12-26", before }).join("\n");
const lines = (...all: { text: string; items: string[] }[]) => ({ claims: [{ id: "CLM-1234", surfaces: ["/guides/example"], scope: base.scope, lines: all }] });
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
    ["a partner who may be watching", { lines: ["Could it be a partner, an ex or someone you live with?"] }],
    ["fear of someone", { lines: ["If you're afraid of them, get advice first."] }],
    ["another reporting service", { lines: ["Report Harmful Content has advice on what to do next."] }],
  ])("still needs Ben for %s", (_name, change) => {
    expect(check(change)).toContain("Ben must read this one");
  });

  it("keeps tools and files that only share a legal page's name with Astra", () => {
    expect(benReads({ ...base, surfaces: ["/library/x/privacy-review"], sources: ["lib/household/offline-copy.ts"] })).toBeNull();
    expect(benReads({ ...base, wording: "Ask a partner to help you set it up." })).toBeNull();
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
    ["the approval is on the day of the comparison, with no time", { approvedOn: "2026-12-23" }, "must not come before"],
    ["the approval is earlier that day", { approvedOn: "2026-12-23", approvedAt: "2026-12-23T11:59:00Z" }, "must not come before"],
    ["the approval's time is on another day", { approvedAt: "2026-12-25T11:59:00Z" }, "on the day in approvedOn"],
    ["the list of files is empty", { astraReview: [] }, "must name a .json file"],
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
    expect(check({ wording: price })).toContain("has no pass on /guides/example");
    const more = ["/guides/example", "/guides/never-sent"];
    record("one", { claims: [{ id: "CLM-1234", surfaces: more, scope: base.scope, lines: [line(wording, "D1.1")] }] });
    expect(check({ surfaces: more })).toContain("has no pass on /guides/never-sent");
    record("one", { sent: `${SENT}### Page D3: Renewal email\n[D3.1] Never do this: share your password.\n`, answer: "PASSED: D3.1", claims: [{ id: "CLM-1234", surfaces: ["/guides/example"], scope: base.scope, lines: [line("share your password.", "D3.1")] }] });
    expect(check({ wording: "share your password." })).toContain("line D3.1 of the text sent is not");
    record("one", { sent: `### Page D3: Renewal email\n[D3.1] ${wording}\n`, answer: "PASSED: D3.1", claims: [{ id: "CLM-1234", surfaces: ["Renewal email"], scope: base.scope, lines: [line(wording, "D3.1")] }] });
    expect(check({ surfaces: ["Renewal email"] })).toBe("");
  });

  it("reads page patterns, an age's folder, link addresses and remarks that change nothing", () => {
    const pages = [["/guides/[slug]", "/guides/example", ""], ["/guides/example", "/guides/other; /guides/example", ""], ["/guides/[slug]", "/guides/example/paper", "has no pass on"], ["/guides", "/guides/example", "has no pass on"]];
    for (const [surface, page, problem] of pages) {
      record("one", { sent: `### Page D1: ${page}\n[D1.1] Open Settings <https://example.com/a>, then choose Family.\n`, answer: "PASSED: D1.1\nFAILED: none (every page opened)\n\nLater: D1.1 could be shorter", claims: [{ id: "CLM-1234", surfaces: [surface], scope: base.scope, lines: [line(wording, "D1.1")] }] });
      if (problem) expect(check({ surfaces: [surface] })).toContain(problem);
      else expect(check({ surfaces: [surface] })).toBe("");
    }
  });

  it("matches words written with codes and tags to what a page shows", () => {
    const coded = "Don&apos;t <strong>wait</strong> 3 days.";
    put("guide.mdx", coded);
    const sent = "### Page D1: /guides/example\n[D1.1] Don't wait 3 days.\n";
    record("one", { sent, answer: "PASSED: D1.1", ...lines(line(coded, "D1.1")) });
    expect(check({ wording: coded })).toBe("");
    record("two", { sent, answer: "FAILED: D1.1", claims: [] });
    expect(check({ wording: coded })).toContain("Astra failed D1.1 in docs/astra/two.json");
  });

  it.each([
    ["isn't mentioned", "PASSED: D1.2-D1.4"],
    ["wasn't checked", "PASSED: D1.1-D1.4\nNOT CHECKED: D1.1"],
    ["both passes and fails", "PASSED: D1.1\nFAILED: D1.1"],
    ["is only praised", "D1.1 looks fine. VERDICT: PASS"],
    ["fails in a numbered list", "PASSED: D1.1-D1.4\nFAILED:\n1. D1.1 (J01-2)"],
    ["fails in a list with words", "PASSED: D1.1-D1.4\nFAILED:\n- Line D1.1 (J01-2)\nMISSING: nothing"],
    ["fails inside a range with remarks", "PASSED: D1.1-D1.4, D2.1\nFAILED: D1.1 (J01-1) to D1.3 (J01–2, the PS5 menu, KS2)"],
    ["fails on a second line", "PASSED: D1.1-D1.4\nFAILED: D1.3 (J01-1,\nwrong number), D1.4\nand D1.1 (J01-2)"],
    ["is called a fault in the findings", "FINDINGS\nJ01-1 blocker, D1.1: wrong menu.\nPASSED: D1.1-D1.4"],
    ["is called unsafe further down the findings", "FINDINGS\nJ01-1 should-fix: the menu.\n\nD1.1 is unsafe and must not ship.\n\nLINE RECORD\nPASSED: D1.1-D1.4"],
    ...["Sources: https://example.com", "Version: iOS 27", "Verdict: wrong", "Later versions of iOS: the same"].map((note): [string, string] => [`is called a fault after "${note}"`, `FINDINGS\nJ01-1 should-fix: the menu.\n${note}\n\nJ01-2 blocker, D1.1: wrong menu.\n\nLINE RECORD\nPASSED: D1.1-D1.4`]),
    ["is called a fault under a counted heading", "VERDICT: FIX FIRST\n\n## FINDINGS (2 blockers)\nJ01-2 blocker, D1.1: wrong menu.\n\nLINE RECORD\nPASSED: D1.1-D1.4"],
    ["is in a finding on a range written backwards", "FINDINGS\nJ01-1 blocker: D1.4-D1.1 clash.\n\nLINE RECORD\nPASSED: D1.1-D1.4"],
    ["is in a finding on two pages", "FINDINGS\nJ01-1 blocker: D1.1 to D2.1 clash.\n\nLINE RECORD\nPASSED: D1.1-D1.4"],
    ["is in a range that couldn't be checked", "PASSED: D1.1-D1.4\nMISSING: the pages for D1.1 to D1.2"],
    ["fails in a remark", "PASSED: D1.1-D1.4\nFAILED: D1.3 (J01-1, and D1.1 too)"],
    ["fails in a range with a long dash, inside a remark", "PASSED: D1.1-D1.4\nFAILED: D1.4 (as are D1.1—D1.3)"],
    ["fails in a file from Windows", "PASSED: D1.1-D1.4\r\nFAILED: D1.1\r\nNOT CHECKED: none\r\n"],
    ["fails with a finding", "PASSED (3): D1.1 to D1.3.\n**FAILED** (1)\n- D1.1 (J01-2, wrong menu), and D1.4"],
  ])("fails when a line %s in the answer", (_name, answer) => {
    record("one", { answer });
    expect(check()).toContain("Astra did not pass D1.1");
  });

  it.each(["MISSING: the pages for D1.1 to D2.1", "FINDINGS\nD1.1 to D2.1 clash.", "FINDINGS\nD1.4-D1.1 clash.", "FAILED: D1.4 (and D1.1 to D2.1)"])("counts every line sent between the two ends of %j", (note) => {
    record("one", { answer: note.startsWith("FAILED") ? `PASSED: D1.1-D1.4\n${note}` : `LINE RECORD\nPASSED: D1.1-D1.4, D2.1\n\n${note}`, claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line(price, "D1.2")] }] });
    expect(check({ wording: price })).toContain("Astra did not pass D1.2");
  });

  it.each<[string, Extra, string]>([
    ["a list that can't be read", { answer: "PASSED: all of page D1" }, "can't be read"],
    ["a missing list", { answer: "PASSED: D1.1", short: true }, "it has no FAILED list"],
    ["a failure that names no line", { answer: "PASSED: D1.1\nFAILED: the menu line" }, "can't be read"],
    ...["PASSED: D1.1 to D1.4 (except D1.1, see J01-2)", "PASSED (only once J01-2 is fixed): D1.1 to D1.4", "PASSED: D1.1 to D1.4,\nexcept D1.1",
      "PASSED: D1.1-D1.4\nFAILED: D1.3 and .1, 1", "PASSED: D1.1-D1.4\nFAILED:", "PASSED: D1.1-D1.4\nFAILED: D1.3\n\nAlso D1.1",
      "PASSED: D1.1-D1.4\nFAILED: none\nFAILED: D1.1", "PASSED: D1.1-D1.4\nEXCEPT D1.1", "PASSED: D1.1-D1.4\nFAILED: D1.3\nALSO D1.1",
      "PASSED: D1.1-D1.4\nFAILED LINES: D1.1\nFAILED: none", "PASSED: D1.1-D1.4\nFAILED: D1.1 through D1.3", "PASSED: D1.1—D1.4",
      "PASSED: D1.1-D1.4\nMISSING D1.1", "PASSED: D1.1-D1.4\nFAILED: D1.3\nLATER D1.1",
      "PASSED: D1.1-D1.4\nFAILED: D1.3 and everything else on the page",
      "PASSED: D1.1-D1.4\nFAILED: none (but D1.1 is wrong)"].map((answer): [string, Extra, string] => [`the answer ${JSON.stringify(answer)}`, { answer }, "can't be read"]),
    ["a range over two pages", { answer: "PASSED: D1.1-D2.1" }, "can't be read"],
    ["a verdict on a line that wasn't sent", { answer: "PASSED: D1.1, D9.9" }, "which wasn't sent"],
    ["an answer changed after it was saved", { answer: "PASSED: D1.1", sha: 1 }, "different fingerprint"],
    ["no message from Ben", { delivered: { by: "Claude", message: "https://claude.ai/x" } }, "in which Ben handed over the answer, or name the run"],
    ["a writer who compared their own copy", { compared: { by: "Claude writer a", writer: "Claude Writer A" } }, "can't be its writer"],
    ["other files than the ones compared", { compared: { files: ["a", "b"] } }, "fingerprints of the two files"],
    ["a comparison before the answer", { compared: { at: "2026-12-23T09:00:00Z" } }, "needs the time it was compared"],
    ["lines numbered like findings", { sent: `${SENT}[J1] Hold.\n[J3] Stop.\n`, answer: "PASSED: D1.1, J1-J3\nFAILED: J1-3" }, "kept for finding numbers"],
    ["a reconciled line that wasn't sent", { compared: { reconciled: { "D9.9": "It is about another page." } } }, "reconciles D9.9"],
    ["no time of answering", { answeredAt: "2026-12-23" }, "needs answeredAt"],
  ])("fails with %s", (_name, extra, reason) => {
    record("one", extra);
    if ("sha" in extra) put("docs/astra/originals/one.answer.md", "PASSED: D1.1-D1.4");
    expect(check()).toContain(reason);
  });

  it("reads one job from a file that holds several, with the lists as Astra writes them", () => {
    const sent = `## Job 1\n[E1] Something else.\n# JOB 2: Guides\n### Page E1: /guides/example\n[E1] (title) Open Settings, then choose Family.\n`;
    const answer = "## Job 1\nLINE RECORD\nPASSED: none\nFAILED: E1 (J01-1)\nNOT CHECKED: none\n\n## Job 2\nLINE RECORD\n- **PASSED** (1): E1.\n- **FAILED:** none\n- **NOT CHECKED:** none.\n\nMISSING: nothing\n";
    record("one", { sent, answer, job: 2, ...lines(line(wording, "E1")) });
    expect(check()).toContain("verdicts in Job 1 that no record covers");
    const two = { sent, answer, job: 1, claims: [] };
    record("two", two);
    expect(check()).toContain("one.answer.md has verdicts in Job 1");
    // Both records name the same two files.
    const saved = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    put("docs/astra/two.json", JSON.stringify({ ...saved, job: 1, claims: [] }));
    for (const kind of ["sent", "answer"]) rmSync(join(root, `docs/astra/originals/two.${kind}.md`));
    expect(check()).toBe("");
    rmSync(join(root, "docs/astra/two.json"));
    record("one", { sent, answer, job: 1, ...lines(line(wording, "E1")) });
    expect(check()).toContain("line E1 of the text sent is not");
    record("one", { sent, answer, job: 3, ...lines(line(wording, "E1")) });
    expect(check()).toContain('must name one job');
    record("one", { sent, answer, ...lines(line(wording, "E1")) });
    expect(check()).toContain("it has no lists");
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

  it("is spotted when the job joined words that the claim holds apart, or the claim has a gap", () => {
    const sent = `### Page D1: /guides/example\n[D1.1] ${wording}\n[D1.2] Stop more being spent Two quick changes, so it can't happen again.\n[D1.3] Your notes stay on this device. They aren't sent to KeepWise, but a backup may hold them.\n[D1.4] Step 2\n`;
    record("two", { sent, answer: "FAILED: D1.2-D1.4", answeredAt: "2026-12-23T09:00:00Z", claims: [] });
    const mine = { approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined };
    expect(check({ ...mine, lines: ["Stop more being spent", "Two quick changes, so it can't happen again."] })).toContain("Astra failed D1.2");
    expect(check({ ...mine, lines: ["They aren't sent to …, but a backup may hold them."] })).toContain("Astra failed D1.3");
    expect(check({ ...mine, lines: ["Step 2 shows where."] })).toBe(""); // Too short to say it is the same line.
    expect(check({ ...mine, lines: ["Stop more being spent"], benOverrules: ["docs/astra/two.json"] })).toBe("");
  });

  it("is spotted when the claim holds the number as a link", () => {
    failed("2026-12-23T09:00:00Z");
    const tagged = 'In an emergency, call <Tel n="999" />.';
    put("guide.mdx", tagged);
    expect(check({ ...byBen, astraReview: undefined, wording: tagged, approvedOn: "2026-12-20" })).toContain("Astra failed D1.3");
  });

  it("can be overruled by Ben on a claim approved before the answer, without a new approval day", () => {
    failed("2026-12-23T09:00:00Z");
    const older = { ...byBen, astraReview: undefined, approvedOn: "2026-12-20", wording: `${urgent} Then hang up.`, benOverrules: ["docs/astra/two.json"] };
    put("guide.mdx", older.wording);
    approvedEarlier(older);
    expect(check({ ...older, benOverrules: undefined })).toContain("Astra failed D1.3");
    expect(check(older)).toContain("must be an earlier file");
    expect(check({ ...older, overruledOn: "2026-12-24" })).toBe("");
    for (const overruledOn of ["2026-12-22", "2026-12-19", "2026-12-27", "soon"]) expect(check({ ...older, overruledOn })).not.toBe("");
    expect(check({ ...older, benOverrules: undefined, overruledOn: "2026-12-24" })).toContain("beside benOverrules");
  });

  it("doesn't pass when an answer to a question names it, until the reviewer says why it still passes", () => {
    const answer = "ANSWERS\n1. Yes, D1.1 is clear.\nLINE RECORD: three lines\nPASSED: D1.1-D1.4";
    record("one", { answer });
    expect(check()).toContain("Astra did not pass D1.1");
    record("one", { answer, compared: { reconciled: { "D1.1": "The answer says that it is clear." } } });
    expect(check()).toBe("");
  });

  it("blocks Ben's approval too, unless Ben overrules it by name", () => {
    failed("2026-12-23T09:00:00Z");
    record("one", { claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line(urgent, "D1.3")] }] });
    expect(check(byBen)).toContain("Astra failed D1.3");
    expect(check({ ...byBen, benOverrules: ["docs/astra/two.json"] })).toBe("");
    expect(check({ ...byBen, astraReview: undefined, benOverrules: ["docs/astra/two.json"] })).toBe("");
    expect(check({ ...byBen, astraReview: undefined, lines: [price], benOverrules: ["docs/astra/two.json"] })).toContain("astraReview must name");
    const extra = { ...byBen, astraReview: undefined, benOverrules: ["docs/astra/two.json"] };
    expect(check({ ...extra, wording: `${urgent} Then hang up.` })).toContain("astraReview must name");
    expect(check({ ...extra, surfaces: ["/guides/never-sent"] })).toContain("astraReview must name");
    expect(check({ benOverrules: ["docs/astra/two.json"] })).toContain("only a claim Ben approved");
  });
});

describe("ways round the check that Astra found on 26 December", () => {
  const two = (sent: string, answer: string, rest: Extra = {}) => record("two", { sent, answer, answeredAt: "2026-12-23T09:00:00Z", claims: [], ...rest });
  const mine = { approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined };

  it("ties an answer to the one text it answers, and a text to one answer", () => {
    record("two", { claims: [] });
    const saved = (name: string) => JSON.parse(readFileSync(join(root, `docs/astra/${name}.json`), "utf8"));
    const [one, other] = [saved("one"), saved("two")];
    put("docs/astra/two.json", JSON.stringify({ ...other, answer: one.answer, compared: { ...other.compared, files: [other.sent.sha256, one.answer.sha256] } }));
    expect(check()).toContain("pairs an answer with a second text sent");
    record("two", { answer: "PASSED: D1.2", claims: [] });
    const again = saved("two");
    put("docs/astra/two.json", JSON.stringify({ ...again, sent: one.sent, compared: { ...again.compared, files: [one.sent.sha256, again.answer.sha256] } }));
    expect(check()).toContain("pairs a job sent with a second answer");
  });

  it("accepts the run's own log in place of Ben's message, only when it ties these two files together", () => {
    const { sent, answer } = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    const row = { run: "A01", sent: sent.sha256, answer: answer.sha256 };
    const deliver = (runs: object[], change: object = {}) => {
      const text = JSON.stringify({ runs });
      put("docs/astra/originals/one.log.json", text);
      record("one", { delivered: { by: "Codex run", run: "A01", log: { file: "docs/astra/originals/one.log.json", sha256: sha(text), ...change } } });
      return check();
    };
    expect(deliver([row, { run: "A02", sent: "a", answer: "b" }])).toBe("");
    for (const runs of [[], [{ ...row, sent: "a" }], [{ ...row, answer: "a" }], [row, { ...row, run: "A02" }], [{ ...row, run: "A02" }]]) expect(deliver(runs)).toContain("must name the run log");
    expect(deliver([{ ...row, sent: "a", sentCommon: sent.sha256 }])).toBe("");
    expect(deliver([{ ...row, sentCommon: "a" }])).toContain("must name the run log");
    expect(deliver([row], { sha256: "a" })).toContain("must name the run log");
  });

  it("needs the time when Ben decides on the day of the answer", () => {
    two(SENT, "PASSED: D1.1\nFAILED: D1.3");
    const overrule = { ...byBen, approvedOn: "2026-12-23", astraReview: undefined, benOverrules: ["docs/astra/two.json"] };
    expect(check(overrule)).toContain("the time of Ben's decision");
    expect(check({ ...overrule, approvedAt: "2026-12-23T08:59:00Z" })).toContain("the time of Ben's decision");
    expect(check({ ...overrule, approvedAt: "2026-12-23T09:01:00Z" })).toBe("");
    expect(check({ ...overrule, overruledOn: "2026-12-23", overruledAt: "2026-12-23T10:00:00Z" })).toBe("");
  });

  it("knows a number inside a link, and a safety guide by its subject", () => {
    expect(benReads({ ...base, wording: 'Call <Tel n="08001111" />.' })).toBe("it is emergency wording");
    for (const slug of ["guides/spotting-grooming", "library/playbooks/doxxing-swatting", "library/playbooks/livestreaming"]) expect(benReads({ ...base, surfaces: [`/${slug}`] })).toBe("it is child-safety wording");
    const topics = /bullying|harassment|grooming|stranger-contact|coercion|sextortion|blackmail|sexting|nudes|nudify|self-harm|suicide|eating-disorders|pornography|radicalisation|extremism|disclosure|online-harms/;
    for (const dir of ["guides", "platforms", "playbooks"]) for (const name of readdirSync(`content/${dir}`).filter((one) => one.endsWith(".mdx"))) {
      const listed = /^topics: (.*)$/m.exec(readFileSync(`content/${dir}/${name}`, "utf8"))?.[1] ?? "";
      if (topics.test(listed)) expect([name, benReads({ ...base, surfaces: [`/library/${dir}/${name.slice(0, -4)}`] })]).toEqual([name, "it is child-safety wording"]);
    }
  });

  it("needs a pass for the same words on every page the claim lists", () => {
    const surfaces = ["/guides/example", "/guides/other"];
    const entry = (...items: string[]) => record("one", { claims: [{ id: "CLM-1234", surfaces, scope: base.scope, lines: [line(price, ...items)] }] });
    entry("D1.2");
    expect(check({ wording: price, surfaces })).toContain(`"${price}" has no pass on /guides/other`);
    entry("D1.2", "D2.1");
    expect(check({ wording: price, surfaces })).toBe("");
  });

  it("never skips a failure Ben didn't overrule", () => {
    put("guide.mdx", "Pay £9.99 now.");
    two("### Page D1: /guides/example\n[D1.1] Pay £999 now.\n", "FAILED: D1.1");
    const paid = { ...mine, wording: "Pay £9.99 now.", benOverrules: ["docs/astra/two.json"] };
    expect(check(paid)).toContain("Astra failed D1.1");
    two("### Page D1: /guides/other\n[D1.1] Pay £9.99 now.\n", "FAILED: D1.1");
    expect(check(paid)).toContain("Astra failed D1.1");
    two("### Page D1: /guides/example\n[D1.1] Pay £9.99 now.\n", "FAILED: D1.1");
    expect(check(paid)).toBe("");
  });

  it("counts a line that passes and is also named in a finding as failed, until the reviewer explains it", () => {
    const answer = "FINDINGS\nJ01-1 blocker, D1.1: wrong menu.\n\nLINE RECORD\nPASSED: D1.1-D1.4";
    two(SENT, answer);
    expect(check()).toContain("Astra failed D1.1 in docs/astra/two.json");
    two(SENT, answer, { compared: { reconciled: { "D1.1": "It is about the menu on another page." } } });
    expect(check()).toBe("");
  });

  it.each([
    "VERDICT: FIX FIRST\n\n### Previous findings\n| J01-2 | NOT FIXED | D1.1 names the wrong menu |\n\n### FINDINGS\nJ01-3 other.\n",
    "VERDICT: FIX FIRST\n\n## NEW FINDINGS\nD1.1 names the wrong menu.\n",
    "## ANSWERS\n### 1. Fine?\nYes.\n\n## BLOCKERS\nD1.1 names the wrong menu.\n",
    "## ANSWERS\n### 1. Fine?\nNo. D1.1 names the wrong menu.\n",
    "## LATER\nShorter lines.\n\n## One more fault\nD1.1 names the wrong menu.\n",
    "## NEW FINDINGS\nJ01-1 the menu.\nSources: https://example.com\n\nJ01-2 blocker, D1.1: wrong menu.\n",
    "## ANSWERS\n1. Yes.\nSources:\nhttps://example.com\n2. No. D1.1 is wrong.\n",
    "## ANSWERS\n1. Yes.\nLater: shorter lines.\n2. No. D1.1 is wrong.\n",
    "VERDICT: FIX FIRST\nVERSION CHECKED: abc\nD1.1 is wrong.\n",
    "## FINDINGS\nD1.0-D1.2 clash.\n",
    "LATER\nShorter lines.\n\n**BLOCKERS**\nD1.1 is wrong.\n",
  ])("reads a fault wherever the answer puts it: %j", (text) => {
    record("one", { answer: `${text}\nLINE RECORD\nPASSED: D1.1-D1.4` });
    expect(check()).toContain("Astra did not pass D1.1");
  });

  it.each([
    "LINE RECORD\nPASSED: D1.1-D1.4\nFAILED:\n- D1.3 (J01-1)\n  Sources: https://example.com\n- D1.1 (J01-2)\nNOT CHECKED: none",
    "LINE RECORD\nPASSED: D1.1-D1.4\nFAILED: none\nNOT CHECKED: none\n\nSources: x\nD1.1 is wrong.",
    "LINE RECORD\nD1.1 is wrong.\n\nPASSED: D1.1-D1.4\nFAILED: none\nNOT CHECKED: none",
  ])("reads what stands beside the lists: %j", (answer) => {
    record("one", { answer });
    expect(check()).not.toBe("");
  });

  it("still leaves out an idea for later", () => {
    record("one", { answer: "## FINDINGS\nNone.\n\nLATER\nD1.1 could be shorter.\n\nLINE RECORD\nPASSED: D1.1-D1.4" });
    expect(check()).toBe("");
  });

  it("stops at a page heading it can't read, or a line numbered for another page", () => {
    record("one", { sent: SENT.replace("### Page D2: ", "### Page D2 - ") });
    expect(check()).toContain("a page heading that can't be read");
    record("one", { sent: SENT.replace("### Page D2: /guides/other\n", "") });
    expect(check()).toContain("sent D2.1 under the heading of page D1");
  });

  it("counts a lettered line inside a failed range", () => {
    record("one", { sent: SENT.replace("[D1.2]", "[D1.1a] A late line.\n[D1.2]"), answer: "PASSED: D1.1a, D1.3\nFAILED: D1.1-D1.2", claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line("A late line.", "D1.1a")] }] });
    put("guide.mdx", "A late line.");
    expect(check({ wording: "A late line." })).toContain("Astra did not pass D1.1a");
  });

  it("stays quick with hundreds of failures", () => {
    two(`### Page D1: /guides/example\n${Array.from({ length: 700 }, (_, i) => `[D1.${i + 1}] Line ${i} says … and then … some more words about setting ${i}.`).join("\n")}\n`, "FAILED: D1.1-D1.700");
    const claims = Array.from({ length: 650 }, (_, i) => ({ ...base, ...mine, id: `CLM-${2000 + i}`, lines: [`Another line, number ${i}. It has two sentences.`] }));
    const from = performance.now();
    checkRegister({ claims }, { root, today: "2026-12-26" });
    expect(performance.now() - from).toBeLessThan(4000);
  }, 20000);

  it("never takes raised or lowered text for ordinary digits", () => {
    put("guide.mdx", "Wait 2<sup>3</sup> days.");
    const raised = { wording: "Wait 2<sup>3</sup> days." };
    record("one", lines(line(raised.wording, "D1.4")));
    expect(check(raised)).toBe("");
    record("one", { sent: SENT.replace("2³", "23"), ...lines(line(raised.wording, "D1.4")) });
    expect(check(raised)).toContain("line D1.4 of the text sent is not");
  });

  it("spots a short line with a value left out, and lets a pass say that an opposite line is another line", () => {
    put("guide.mdx", "Pay £… now.\nDo not share your password.");
    two("### Page D1: /guides/example\n[D1.1] Pay £99 now.\n[D1.2] Share your password.\n", "FAILED: D1.1, D1.2");
    expect(check({ ...mine, wording: "Pay £… now." })).toContain("Astra failed D1.1");
    const not = "Do not share your password.";
    const pass = (distinct?: object[]) => record("one", { sent: `### Page D1: /guides/example\n[D1.1] ${not}\n`, answer: "PASSED: D1.1", claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line(not, "D1.1")], distinct }] });
    pass();
    expect(check({ wording: not })).toContain('say under "distinct"');
    pass([{ file: "docs/astra/two.json", item: "D1.2", why: "That line says to share it. This one says not to." }]);
    expect(check({ wording: not })).toBe("");
    pass([{ file: "docs/astra/two.json", item: "D1.2", why: "Fine." }]);
    expect(check({ wording: not })).toContain("distinct must name");
  });

  it("only takes files named as sent, as an answer or as a log", () => {
    put("docs/astra/originals/loose.md", "FAILED: D1.1");
    expect(check()).toContain("loose.md must end");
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
    const old = { ...byBen, approvedOn: "2026-12-22", astraReview: undefined };
    expect(check(old)).toContain("astraReview must name"); // An early day alone proves nothing.
    approvedEarlier(old);
    expect(check(old)).toBe("");
    for (const use of [{ surfaces: [...base.surfaces, "/guides/other"] }, { scope: "Everything." }]) expect(check({ ...old, ...use })).toContain("astraReview must name");
    put("guide.mdx", `${wording} In an emergency, call 999 now.`);
    expect(check({ ...old, wording: "In an emergency, call 999 now." })).toContain("astraReview must name");
    expect(check({ approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined })).toBe("");
  });
});

it("fails when an answer was saved but no record names it", () => {
  put("docs/astra/originals/three.answer.md", "PASSED: none\nFAILED: D1.1\nNOT CHECKED: none\n");
  expect(check()).toContain("three.answer.md is not named by any record");
});

it("needs the age-group review as well for a course line, for every age it lists", () => {
  const course = { surfaces: ["/course/one"], astraReview: ["docs/astra/one.json", "docs/astra/two.json"] };
  const job = (name: string, role: string) => record(name, { role, answer: `${role}\n\nPASSED: D1.1`, sent: SENT.replace("/guides/example", "/course/one"), claims: [{ id: "CLM-1234", surfaces: ["/course/one"], scope: base.scope, lines: [line(wording, "D1.1")] }] });
  job("one", "safety");
  job("two", "teaching");
  expect(check(course)).toContain("course claims are held");
  const review = { area: "course", audience: ["8-11"], review: "docs/reviews/course-one.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
  const passed = (ages: string) => put("docs/reviews/course-one.md", `Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course ${ages}: ${wording}\n`);
  passed("8-11");
  expect(check({ ...course, audienceReviews: [review] })).toBe("");
  expect(check({ ...course, audienceReviews: [review], approvedBy: "Ben" })).toBe("");
  expect(check({ ...course, audienceReviews: [review], approvedBy: "Ben", astraReview: undefined })).toContain("astraReview must name");
  job("two", "safety");
  expect(check({ ...course, audienceReviews: [review] })).toContain('"safety" and "teaching"');
  job("two", "teaching");
  expect(check({ ...course, astraReview: "docs/astra/one.json", audienceReviews: [review] })).toContain("two of Astra's jobs");
  expect(check({ ...course, astraReview: ["docs/astra/one.json", "docs/astra/one.json"], audienceReviews: [review] })).toContain("two of Astra's jobs");
  expect(check({ ...course, audienceReviews: [{ ...review, on: "2026-12-25" }] })).toContain("Astra's approval must come after the review");
  expect(check({ ...course, audienceReviews: [{ ...review, audience: ["8-11", "adults"] }] })).toContain("for ages adults");
  passed("8-11, adults");
  expect(check({ ...course, audienceReviews: [{ ...review, audience: ["8-11", "adults"] }] })).toBe("");
});

it("spots a record that was edited or removed, but not a new one", () => {
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8" });
  put("docs/astra-before.json", "{}");
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "one");
  record("two");
  git("add", ".");
  git("commit", "-qm", "two");
  expect(changedHistory(root, "HEAD^1")).toEqual([]);
  rmSync(join(root, "docs/astra/originals/two.answer.md"));
  put("docs/astra/one.json", "{}");
  put("docs/astra-before.json", '{"CLM-1":"a"}');
  git("add", ".");
  git("commit", "-qm", "three");
  expect(changedHistory(root, "HEAD^1")).toEqual(["docs/astra-before.json", "docs/astra/one.json", "docs/astra/originals/two.answer.md"]);
});
