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
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/tablets"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
  approvedBy: "Astra", approvedOn: "2026-12-24", astraReview: "docs/astra/one.json",
};
const SENT = `### Page D1: /guides/tablets\n\n[D1.1] (heading) ${wording}\n[D1.2] ${price}\n[D1.3] ${urgent}\n[D1.4] Wait 2³ days.\n### Page D2: /guides/windows-pc\n[D2.1] ${price}\n`;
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
  const answeredAt = "answeredAt" in rest ? rest.answeredAt : "2026-12-23T09:10:00Z";
  // Every job comes from a run whose log names both files and the time.
  const log = `docs/astra/originals/${name}.log.json`;
  const runs = JSON.stringify({ runs: [{ run: name, sent: files.sent.sha256, answer: files.answer.sha256, answeredAt }] });
  if (!rest.delivered) put(log, runs);
  put(`docs/astra/${name}.json`, JSON.stringify({
    checker: "Astra", model: "GPT-6.2 Astra", answeredAt, ...files,
    delivered: { by: "Codex run", run: name, log: { file: log, sha256: sha(runs) } },
    compared: { by: "Claude reviewer B", writer: "Claude writer A", at: "2026-12-23T12:00:00Z", files: [files.sent.sha256, files.answer.sha256], ...(compared as object) },
    claims: claims ?? [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(wording, "D1.1")] }], ...rest,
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
const lines = (...all: { text: string; items: string[] }[]) => ({ claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: all }] });
const byBen = { wording: urgent, approvedBy: "Ben", approvedOn: "2026-12-24" };

describe("wording Astra has checked", () => {
  it("passes on Astra's own verdict on the exact words, as a whole line with nothing left out", () => {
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
    ["the first-hour page", { surfaces: ["/guides/tablets", "/first-hour"] }],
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
    ["it is now on another page", { surfaces: ["/guides/tablets", "/guides/windows-pc"] }, "other pages or another scope"],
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
    expect(check({ wording: "Wait 23 days." })).toContain("has no pass as whole lines");
  });

  it("doesn't accept part of a sentence, or a line from another page", () => {
    record("one", lines(line("choose Family.", "D1.1")));
    expect(check({ wording: "choose Family." })).toContain("has no pass as whole lines");
    record("one", lines(line(price, "D2.1")));
    expect(check({ wording: price })).toContain("has no pass as whole lines on /guides/tablets");
    const more = ["/guides/tablets", "/guides/mac-screen-time"];
    record("one", { claims: [{ id: "CLM-1234", surfaces: more, scope: base.scope, lines: [line(wording, "D1.1")] }] });
    expect(check({ surfaces: more })).toContain("has no pass as whole lines on /guides/mac-screen-time");
    record("one", { sent: `${SENT}### Page D3: Renewal email\n[D3.1] Never do this: share your password.\n`, answer: "PASSED: D3.1", claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line("share your password.", "D3.1")] }] });
    expect(check({ wording: "share your password." })).toContain("has no pass as whole lines");
    record("one", { sent: `### Page D3: Renewal email\n[D3.1] ${wording}\n`, answer: "PASSED: D3.1", claims: [{ id: "CLM-1234", surfaces: ["Renewal email"], scope: base.scope, lines: [line(wording, "D3.1")] }] });
    expect(check({ surfaces: ["Renewal email"] })).toBe("");
  });

  it("needs the exact page, and reads link addresses and remarks that change nothing", () => {
    const pages = [["/guides/[slug]", "/guides/tablets", "has no pass as whole lines on /guides/[slug]"], ["/guides/tablets", "/guides/windows-pc; /guides/tablets", ""], ["/guides/tablets/paper", "/guides/tablets/paper", ""], ["/guides/tablets/paper", "/guides/tablets", "has no pass as whole lines on"], ["/guides", "/guides/tablets", "has no pass as whole lines on"], ["/account/[area]", "/account/[area]", ""]];
    for (const [surface, page, problem] of pages) {
      record("one", { sent: `### Page D1: ${page}\n[D1.1] Open Settings <https://example.com/a>, then choose Family.\n`, answer: "PASSED: D1.1\nFAILED: none (every page opened)\n\nLater: D1.1 could be shorter", claims: [{ id: "CLM-1234", surfaces: [surface], scope: base.scope, lines: [line(wording, "D1.1")] }] });
      if (problem) expect(check({ surfaces: [surface] })).toContain(problem);
      else expect(check({ surfaces: [surface] })).toBe("");
    }
  });

  it("matches words written with codes and tags to what a page shows", () => {
    const coded = "Don&apos;t <strong>wait</strong> 3 days.";
    put("guide.mdx", coded);
    const sent = "### Page D1: /guides/tablets\n[D1.1] Don't wait 3 days.\n";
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
    ["no message from Ben", { delivered: { by: "Claude", message: "https://claude.ai/x" } }, "must name the run log"],
    ["a writer who compared their own copy", { compared: { by: "Claude writer a", writer: "Claude Writer A" } }, "can't be their writer"],
    ["other files than the ones compared", { compared: { files: ["a", "b"] } }, "fingerprints of the two files"],
    ["a comparison before the answer", { compared: { at: "2026-12-23T09:00:00Z" } }, "needs the time it was compared"],
    ["lines numbered like findings", { sent: `${SENT}[J1] Hold.\n[J3] Stop.\n`, answer: "PASSED: D1.1, J1-J3\nFAILED: J1-3" }, "kept for finding numbers"],
    ["no time of answering", { answeredAt: "2026-12-23" }, "needs answeredAt"],
  ])("fails with %s", (_name, extra, reason) => {
    record("one", extra);
    if ("sha" in extra) put("docs/astra/originals/one.answer.md", "PASSED: D1.1-D1.4");
    expect(check()).toContain(reason);
  });

  it("reads one job from a file that holds several, with the lists as Astra writes them", () => {
    const sent = `## Job 1\n[E1] Something else.\n# JOB 2: Guides\n### Page E1: /guides/tablets\n[E1] (title) Open Settings, then choose Family.\n`;
    const answer = "## Job 1\nLINE RECORD\nPASSED: none\nFAILED: E1 (J01-1)\nNOT CHECKED: none\n\n## Job 2\nLINE RECORD\n- **PASSED** (1): E1.\n- **FAILED:** none\n- **NOT CHECKED:** none.\n\nMISSING: nothing\n";
    record("one", { sent, answer, job: 2, ...lines(line(wording, "E1")) });
    expect(check()).toContain("verdicts in Job 1 that no record covers");
    const two = { sent, answer, job: 1, claims: [] };
    record("two", two);
    expect(check()).toContain("one.answer.md has verdicts in Job 1");
    // Both records name the same two files.
    const saved = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    put("docs/astra/two.json", JSON.stringify({ ...saved, job: 1, claims: [] }));
    for (const file of ["two.sent.md", "two.answer.md", "two.log.json"]) rmSync(join(root, "docs/astra/originals", file));
    expect(check()).toBe("");
    rmSync(join(root, "docs/astra/two.json"));
    record("one", { sent, answer, job: 1, ...lines(line(wording, "E1")) });
    expect(check()).toContain("has no pass as whole lines");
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
    const sent = `### Page D1: /guides/tablets\n[D1.1] ${wording}\n[D1.2] Stop more being spent Two quick changes, so it can't happen again.\n[D1.3] Your notes stay on this device. They aren't sent to KeepWise, but a backup may hold them.\n[D1.4] Step 2\n`;
    record("two", { sent, answer: "PASSED: D1.1\nFAILED: D1.2-D1.4", answeredAt: "2026-12-23T09:00:00Z", claims: [] });
    const mine = { approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined };
    expect(check({ ...mine, lines: ["Stop more being spent", "Two quick changes, so it can't happen again."] })).toContain("Astra failed D1.2");
    expect(check({ ...mine, lines: ["They aren't sent to …, but a backup may hold them."] })).toContain("Astra failed D1.3");
    expect(check({ ...mine, lines: ["Step 2 shows where."] })).toBe(""); // Too short to say it is the same line.
  });

  it("is spotted when the claim holds the number as a link", () => {
    failed("2026-12-23T09:00:00Z");
    const tagged = 'In an emergency, call <Tel n="999" />.';
    put("guide.mdx", tagged);
    expect(check({ ...byBen, astraReview: undefined, wording: tagged, approvedOn: "2026-12-20" })).toContain("Astra failed D1.3");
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

  it("accepts the run's own log only when it ties these two files together", () => {
    const { sent, answer } = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    const row = { run: "A01", sent: sent.sha256, answer: answer.sha256, answeredAt: "2026-12-23T09:10:00Z" };
    const deliver = (runs: object[], change: object = {}) => {
      const text = JSON.stringify({ runs });
      put("docs/astra/originals/one.log.json", text);
      record("one", { delivered: { by: "Codex run", run: "A01", log: { file: "docs/astra/originals/one.log.json", sha256: sha(text), ...change } } });
      return check();
    };
    expect(deliver([row, { run: "A02", sent: "a" }])).toBe("");
    for (const runs of [[], [{ ...row, sent: "a" }], [{ ...row, answer: "a" }], [row, { ...row, run: "A02" }], [{ ...row, run: "A02" }]]) expect(deliver(runs)).toContain("must name the run log");
    expect(deliver([{ ...row, sent: "a", sentCommon: sent.sha256 }])).toBe("");
    expect(deliver([{ ...row, sentCommon: "a" }])).toContain("must name the run log");
    expect(deliver([row], { sha256: "a" })).toContain("must name the run log");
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
    const surfaces = ["/guides/tablets", "/guides/windows-pc"];
    const entry = (...items: string[]) => record("one", { claims: [{ id: "CLM-1234", surfaces, scope: base.scope, lines: [line(price, ...items)] }] });
    entry("D1.2");
    expect(check({ wording: price, surfaces })).toContain(`"${price}" has no pass as whole lines on /guides/windows-pc`);
    entry("D1.2", "D2.1");
    expect(check({ wording: price, surfaces })).toBe("");
  });


  it("counts a line that passes and is also named in a finding as failed", () => {
    const answer = "FINDINGS\nJ01-1 blocker, D1.1: wrong menu.\n\nLINE RECORD\nPASSED: D1.1-D1.4";
    two(SENT, answer);
    expect(check()).toContain("Astra failed D1.1 in docs/astra/two.json");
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
    record("one", { sent: SENT.replace("### Page D2: /guides/windows-pc\n", "") });
    expect(check()).toContain("sent D2.1 under the heading of page D1");
  });

  it("counts a lettered line inside a failed range", () => {
    record("one", { sent: SENT.replace("[D1.2]", "[D1.1a] A late line.\n[D1.2]"), answer: "PASSED: D1.1a, D1.3\nFAILED: D1.1-D1.2", claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line("A late line.", "D1.1a")] }] });
    put("guide.mdx", "A late line.");
    expect(check({ wording: "A late line." })).toContain("Astra did not pass D1.1a");
  });

  it("stays quick with hundreds of failures", () => {
    two(`### Page D1: /guides/tablets\n${Array.from({ length: 700 }, (_, i) => `[D1.${i + 1}] Line ${i} says … and then … some more words about setting ${i}.`).join("\n")}\n`, "FAILED: D1.1-D1.700");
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
    expect(check(raised)).toContain("has no pass as whole lines");
  });

  it("spots a short line with a value left out, and lets a pass say that an opposite line is another line", () => {
    put("guide.mdx", "Pay £… now.\nDo not share your password.");
    two("### Page D1: /guides/tablets\n[D1.1] Pay £99 now.\n[D1.2] Share your password.\n", "FAILED: D1.1, D1.2");
    expect(check({ ...mine, wording: "Pay £… now." })).toContain("Astra failed D1.1");
    const not = "Do not share your password.";
    const pass = (distinct?: object[]) => record("one", { sent: `### Page D1: /guides/tablets\n[D1.1] ${not}\n`, answer: "PASSED: D1.1", claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: [line(not, "D1.1")], distinct }] });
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

describe("ways round the check that Astra found on 27 December", () => {
  const two = (sent: string, answer: string, rest: Extra = {}) => record("two", { sent, answer, answeredAt: "2026-12-23T09:00:00Z", claims: [], ...rest });
  const mine = { approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined };
  const page = (...all: string[]) => `### Page D1: /guides/tablets\n${all.join("\n")}\n`;

  it("needs a record for every finished run in a saved log, and the log's own time", () => {
    const { sent, answer } = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    const row = { run: "one", sent: sent.sha256, answer: answer.sha256, answeredAt: "2026-12-23T09:10:00Z" };
    const deliver = (runs: object[]) => {
      const text = JSON.stringify({ runs });
      put("docs/astra/originals/one.log.json", text);
      record("one", { delivered: { by: "Codex run", run: "one", log: { file: "docs/astra/originals/one.log.json", sha256: sha(text) } } });
      return check();
    };
    expect(deliver([row, { run: "A02", sent: "a" }])).toBe(""); // Not finished.
    expect(deliver([row, { run: "A02", sent: "a", answer: "b", answeredAt: row.answeredAt }])).toContain("has a finished run, A02, that no record covers");
    expect(deliver([{ ...row, answeredAt: "2026-12-23T09:11:00Z" }])).toContain("must give answeredAt as the log does");
    expect(deliver([{ ...row, answeredAt: undefined }])).toContain("must give answeredAt as the log does");
    record("one", { delivered: { by: "Ben", message: "https://claude.ai/code/x" } });
    expect(check()).toContain("must name the run log");
  });

  it("fails a line that a finding names, even when no list holds it, and a line with no verdict", () => {
    two(page(`[D1.1] ${wording}`, "[D1.2] Another line."), "FINDINGS: D1.1 failed.\n\nLINE RECORD\nPASSED: D1.2");
    expect(check()).toContain("Astra failed D1.1 in docs/astra/two.json");
    two(page(`[D1.1] ${wording}`, "[D1.2] Another line."), "PASSED: D1.2");
    expect(check()).toContain("Astra gave no verdict on D1.1 in docs/astra/two.json");
  });

  it.each(["page D1", "d1.1", "pages D1-D2", "page d1", "D1", "D1 to D2", "lines d1.1-d1.2"])("reads %s under MISSING as the lines it means", (named) => {
    record("one", { answer: `MISSING: ${named}\n\nLINE RECORD\nPASSED: D1.1-D1.4, D2.1` });
    expect(check()).toContain("Astra did not pass D1.1");
  });

  it("stops at a line number that wasn't sent, but not at a web address or a product name", () => {
    for (const named of ["D9.9", "page D9", "d7.1"]) {
      record("one", { answer: `MISSING: ${named}\n\nLINE RECORD\nPASSED: D1.1-D1.4, D2.1` });
      expect(check()).toContain("which wasn't sent");
    }
    record("one", { answer: "ANSWERS\n1. Yes, on PS5 and iOS26.1, see https://example.com/d1.1/D9.9 and [this](https://example.com/D1.1).\n\nLINE RECORD\nPASSED: D1.1-D1.4, D2.1" });
    expect(check()).toBe("");
  });

  it("has no way to explain a finding away, or to overrule one", () => {
    const answer = "FINDINGS\nJ01-1 blocker, D1.1: wrong menu.\n\nLINE RECORD\nPASSED: D1.1-D1.4, D2.1";
    for (const why of [{}, "The finding is about the menu on another page."]) {
      record("one", { answer, compared: { reconciled: { "D1.1": why } } });
      expect(check()).toContain("Astra did not pass D1.1");
    }
    record();
    two(SENT, "PASSED: D1.2, D1.4, D2.1\nFAILED: D1.1, D1.3");
    for (const field of [{ benOverrules: ["docs/astra/two.json"] }, { overruledOn: "2026-12-24" }, { overruledAt: "2026-12-24T09:00:00Z" }]) {
      const said = check({ ...byBen, ...field });
      expect(said).toContain("can't be overruled here");
      expect(said).toContain("Astra failed D1.3");
    }
  });

  it("takes one record for each job, so an old pass can't get a later date", () => {
    two(SENT, "PASSED: D1.2-D1.4, D2.1\nFAILED: D1.1", { answeredAt: "2026-12-23T10:00:00Z" });
    const saved = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    put("docs/astra/three.json", JSON.stringify({ ...saved, answeredAt: "2026-12-23T11:00:00Z", replaces: ["docs/astra/two.json"] }));
    const said = check({ astraReview: "docs/astra/three.json" });
    expect(said).toMatch(/records the same job as/);
    expect(said).toContain("must give answeredAt as the log does");
  });

  it("needs a link to lead where Astra saw it lead", () => {
    const call = 'Ring <a href="tel:02075550111">020 7555 0111</a> today.';
    put("guide.mdx", `${call}\nRing <a href="tel:02075550222">020 7555 0111</a> today.\nRead <a href="/a-page">this</a>.\n<a href='/a-page'>Read this</a>.`);
    const pass = (words: string, text: string) => record("one", { sent: page(`[D1.1] ${words}`), answer: "PASSED: D1.1", ...lines(line(text, "D1.1")) });
    pass("Ring 020 7555 0111 <tel:02075550111> today.", call);
    expect(check({ wording: call })).toBe("");
    const wrong = 'Ring <a href="tel:02075550222">020 7555 0111</a> today.';
    pass("Ring 020 7555 0111 <tel:02075550111> today.", wrong);
    expect(check({ wording: wrong })).toContain("leads to tel:02075550222, which Astra wasn't shown");
    pass("Ring 020 7555 0111 <tel:02075550222> today.", wrong);
    expect(check({ wording: wrong })).toBe("");
    const read = 'Read <a href="/a-page">this</a>.';
    pass("Read this <https://example.com/b>.", read);
    expect(check({ wording: read })).toContain("leads to /a-page");
    pass("Read this </a-page>.", read);
    expect(check({ wording: read })).toBe("");
  });

  it("doesn't take ordinary numbers for line numbers", () => {
    for (const answer of ["FINDINGS\nJ01-1 should-fix: D1.2 could mislead a 16 year old, or a 1 minute limit.", "MISSING\nD1.2 needs proof. iOS 26.1 and 3 other phones weren't tried on 2 January."]) {
      record("one", { sent: SENT.replace(/D1/g, "A1"), answer: `${answer.replace(/D1/g, "A1")}\n\nLINE RECORD\nPASSED: A1.1, A1.3-A1.4, D2.1\nFAILED: A1.2`, ...lines(line(wording, "A1.1")) });
      expect(check()).toBe("");
    }
  });

  it.each([
    ["Call 999 <tel:999>.", "Call <a href=tel:101>999</a>.", "can't be read"],
    ["Call 999 <tel:999>.", 'Call <a href={"tel:" + "101"}>999</a>.', "can't be read"],
    ["Call 999 <tel:999>.", 'Call <a {...link}>999</a>.', "can't be read"],
    ["Call 999 <tel:999>.", 'Call <a data-href="tel:999" href = "tel:101">999</a>.', "leads to tel:101"],
    ["Call 999 <tel:999>.", 'Call <a href="sms:999">999</a>.', "leads to sms:999"],
    ["Call 999 <tel:999>, or contact your local police <tel:101>.", 'Call <a href="tel:101">999</a>, or contact <a href="tel:101">your local police</a>.', "leads to tel:101"],
    ["In danger, ring us <tel:999>. Otherwise ring the police <tel:101>.", 'In danger, <a href="tel:101">ring us</a>. Otherwise ring <a href="tel:999">the police</a>.', "leads to tel:101"],
    ["Call 999 <tel:999>, or contact your local police <tel:101>.", 'Call <a href="tel:999" aria-label="999 emergency services">999</a>, or contact <a href="tel:101">your local police</a>.', ""],
  ])("with %j sent, reads %j", (words, text, problem) => {
    put("guide.mdx", text);
    record("one", { sent: page(`[D1.1] ${words}`), answer: "PASSED: D1.1", ...lines(line(text, "D1.1")) });
    const said = check({ ...mine, astraReview: base.astraReview, wording: text });
    if (problem) expect(said).toContain(problem);
    else expect(said).toBe("");
  });

  it("stops at words with no number of their own beside a line", () => {
    record("one", { sent: page(`[D1.1] ${wording}`, "Only if you asked for this."), answer: "PASSED: D1.1" });
    expect(check()).toContain("sent words with no number under a line");
    const both = "Open Settings. Then stop.";
    put("guide.mdx", both);
    record("one", { sent: page("[D1.1] Open Settings.", "", "Only if you asked for this.", "", "[D1.2] Then stop."), answer: "PASSED: D1.1-D1.2", ...lines(line(both, "D1.1", "D1.2")) });
    expect(check({ wording: both })).toContain("has no pass as whole lines");
  });

  it.each(["1.1", "D1.2, 1.1", "D1.2 and 1", "line D1.2 and those before it", "D2.1 and /guides/tablets", "D1.2, .1", "line 1.1", "D 1.1", "d1", "pages D2, 1", "/guides/tablets"])("doesn't let the short form %s under MISSING leave a pass", (named) => {
    record("one", { answer: `MISSING: ${named}\n\nLINE RECORD\nPASSED: D1.1-D1.4, D2.1` });
    expect(check()).not.toBe("");
  });

  it("never lets one sentence of a line stand alone", () => {
    put("guide.mdx", "Only continue if you requested this sign-in. Tap Approve.");
    record("one", { sent: page("[D1.1] Only continue if you requested this sign-in. Tap Approve."), answer: "PASSED: D1.1", ...lines(line("Tap Approve.", "D1.1")) });
    expect(check({ wording: "Tap Approve." })).toContain('"Tap Approve." has no pass as whole lines');
    const both = "Only continue if you requested this sign-in. Tap Approve.";
    record("one", { sent: page("[D1.1] Only continue if you requested this sign-in.", "[D1.2] Tap Approve."), answer: "PASSED: D1.1-D1.2", ...lines(line(both, "D1.1", "D1.2")) });
    expect(check({ wording: both })).toBe("");
    record("one", { sent: page("[D1.1] Only continue if you requested this sign-in.", "[D1.2] Another line.", "[D1.3] Tap Approve."), answer: "PASSED: D1.1-D1.3", ...lines(line(both, "D1.1", "D1.3")) });
    expect(check({ wording: both })).toContain("has no pass as whole lines");
  });

  it("ties a line to the claim its job names", () => {
    const sent = (note: string) => page(note, `[D1.1] ${wording}`);
    for (const [note, problem] of [["(CLM-1234. Its source.)", ""], ["(CLM-1234, CLM-1235)", ""], ["(not checked last time)", ""], ["(CLM-1235. Its source.)", "was sent for CLM-1235, not CLM-1234"]]) {
      record("one", { sent: sent(note), answer: "PASSED: D1.1" });
      if (problem) expect(check()).toContain(problem);
      else expect(check()).toBe("");
    }
  });

  it("sends running away, missing people and every guide not listed as ordinary to Ben", () => {
    for (const change of [{ wording: "If you’ve run away, call Missing People on 116 000." }, { wording: "Ring 116 000 at any time." }, { wording: "They may be thinking of running away." },
      { surfaces: ["/guides/running-away"] }, { surfaces: ["/guides/a-new-guide"] }, { surfaces: ["/library/playbooks/parasocial"] }, { surfaces: ["https://keepwise.uk/guides/a-new-guide"] }, { surfaces: ["/guides/[slug]"] }, { surfaces: ["/guides/*"] }, { surfaces: ["https://keepwise.uk/guides/*"] }, { surfaces: ["/guides/:slug"] }, { surfaces: ["/guides/{slug}"] }, { surfaces: ["Every guide / playbook"] }, { surfaces: ["/library/*"] }, { surfaces: ["Every guide page"] }, { sources: ["content/playbooks/parasocial.mdx"] }]) {
      expect(benReads({ ...base, ...change })).not.toBeNull();
    }
    for (const change of [{}, { wording: "Lesson 101 is about search." }, { surfaces: ["/guides"] }, { surfaces: ["/library/platforms/steam"] }, { sources: ["app/guides/page.tsx"] }]) expect(benReads({ ...base, ...change })).toBeNull();
    expect(benReads({ ...base, wording: "Call 101 today." })).toBe("it is emergency wording");
  });

  it("lists only pages that exist, and none about harm, as ordinary", () => {
    const { pages } = JSON.parse(readFileSync("docs/astra-ordinary-pages.json", "utf8")) as { pages: string[] };
    const own = new Set(["guides/christmas-phone", ...readFileSync("content/guides/scam-texts.ts", "utf8").matchAll(/slug: "([^"]+)"/g)].map((one) => typeof one === "string" ? one : `guides/${one[1]}`));
    for (const dir of ["guides", "platforms", "playbooks"]) for (const name of readdirSync(`content/${dir}`)) own.add(`${dir}/${name.replace(/\.mdx$/, "")}`);
    expect(pages.filter((one) => !own.has(one))).toEqual([]);
    expect(new Set(pages).size).toBe(pages.length);
  });

  it("tells £9.99 from £999, and spots a short line with a value filled in", () => {
    put("guide.mdx", "Pay £9.99.\nPay £99.");
    two(page("[D1.1] Pay £999."), "FAILED: D1.1");
    expect(check({ ...mine, wording: "Pay £9.99." })).toBe("");
    two(page("[D1.1] Pay £9.99."), "FAILED: D1.1");
    expect(check({ ...mine, wording: "Pay £9.99." })).toContain("Astra failed D1.1");
    two(page("[D1.1] Pay £…"), "FAILED: D1.1");
    expect(check({ ...mine, wording: "Pay £99." })).toContain("Astra failed D1.1");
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
    for (const use of [{ surfaces: [...base.surfaces, "/guides/windows-pc"] }, { scope: "Everything." }]) expect(check({ ...old, ...use })).toContain("astraReview must name");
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
  const job = (name: string, role: string) => record(name, { answer: `${role}\n\nPASSED: D1.1-D1.4, D2.1`, sent: `# Course one (${role})\n${name}\n${SENT.replace("/guides/tablets", "/course/one")}`, claims: [{ id: "CLM-1234", surfaces: ["/course/one"], scope: base.scope, lines: [line(wording, "D1.1")] }] });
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
  expect(check({ ...course, audienceReviews: [review] })).toContain('one headed "(safety)" and one "(teaching)"');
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
