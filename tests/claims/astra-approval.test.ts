import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canApprove } from "../../lib/trust/approver.mjs";
import { benReads, changedHistory, hasName } from "../../scripts/astra-approval.mjs";
import { fingerprint } from "../../scripts/approved-wording.mjs";
import { checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const price = "The plan costs £99 a year.";
const urgent = "In an emergency, call 999.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/tablets"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.",
  approvedBy: "Astra", approvedOn: "2026-12-24", astraReview: "docs/astra/one.json", reader: "ordinary", readerBy: "Claude reviewer B",
};
type Page = [address: string, ...lines: string[]];
/** A job as our scripts write it. Each line may carry its own note above it, as "(note)\nwords". */
function job(pages: Page[], { run = "A01", title = "Guides", note = "(CLM-1234. A note.)", role = "" } = {}) {
  const body = pages.map(([address, ...all], p) => `### Page W${p + 1}: ${address}\n\n${all.map((one, i) => {
    const [above, words] = one.includes("\n") ? [one.slice(0, one.lastIndexOf("\n")), one.slice(one.lastIndexOf("\n") + 1)] : [note, one];
    return `${above}\n[W${p + 1}.${i + 1}] ${words}`;
  }).join("\n\n")}\n`).join("\n");
  const count = pages.reduce((sum, [, ...all]) => sum + all.length, 0);
  return `# Run ${run}: ${title}${role && ` (${role})`}\n\nRead every line.\n\nEvery numbered line ([W1.1] and so on, ${count} in this job) must appear once.\n\n## The lines\n\n${body}`;
}
type Parts = { version?: string; verdict?: string; findings?: string; answers?: string; missing?: string; later?: string; passed?: string; failed?: string; unchecked?: string };
/** An answer in the shape asked for. */
const reply = ({ version = "abc", verdict, findings, answers = "none", missing = "none", later = "none", passed = "none", failed = "none", unchecked = "none" }: Parts) =>
  `Model: gpt-6.3-astra\n\n---\n\nVERSION CHECKED: ${version}\nVERDICT: ${verdict ?? (failed !== "none" ? "FIX FIRST" : unchecked !== "none" ? "INCOMPLETE" : "CLEAN")}\n\nFINDINGS:\n\n${findings ?? (failed === "none" ? "none" : `J01-1 — blocker — ${failed}. Wrong.`)}\n\nANSWERS: ${answers}\n\nMISSING: ${missing}\n\nLATER: ${later}\n\nLINE RECORD\nPASSED: ${passed}\nFAILED: ${failed}\nNOT CHECKED: ${unchecked}\n`;
const PAGES: Page[] = [["/guides/tablets", wording, price, urgent, "Wait 2³ days."], ["/guides/windows-pc", price]];
const ALL = "W1.1-W1.4, W2.1";
const roots: string[] = [];
let root = "";
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
const line = (text: string, item: string) => ({ text, item });
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

type Extra = { sent?: string; answer?: string; pages?: Page[]; parts?: Parts; role?: string; run?: string; claims?: object[]; compared?: object; rows?: object[] } & Record<string, unknown>;
/** Saves the text sent, Astra's answer, the log and the record that ties them to claims. */
function record(name = "one", { pages = PAGES, parts = { passed: ALL }, role, run = name === "one" ? "A01" : "A02", sent = job(pages, { run, role, title: `Guides ${name}` }), answer = reply(parts), claims, compared, rows, ...rest }: Extra = {}) {
  const save = (kind: string, text: string) => {
    const file = `docs/astra/originals/${name}.${kind}`;
    put(file, text);
    return { file, sha256: sha(text) };
  };
  if (name !== "one") answer = answer.replace("VERSION CHECKED: abc", `VERSION CHECKED: ${name}`);
  const files = { sent: save("sent.md", sent), answer: save("answer.md", answer) };
  const answeredAt = "answeredAt" in rest ? rest.answeredAt : "2026-12-23T09:10:00Z";
  const log = save("log.json", JSON.stringify({ runs: [{ run, sent: files.sent.sha256, answer: files.answer.sha256, answeredAt }, ...(rows ?? [])] }));
  put(`docs/astra/${name}.json`, JSON.stringify({
    checker: "Astra", model: "GPT-6.2 Astra", answeredAt, ...files,
    delivered: { by: "Codex run", run, log },
    compared: { by: "Claude reviewer B", writer: "Claude writer A", at: "2026-12-23T12:00:00Z", files: [files.sent.sha256, files.answer.sha256], doubts: [], ...compared },
    claims: claims ?? [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(wording, "W1.1")] }], ...rest,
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
const lines = (...all: { text: string; item: string }[]) => ({ claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: all }] });
const byBen = { wording: urgent, approvedBy: "Ben", approvedOn: "2026-12-24" };
/** An ordinary line that Ben approved, with no pass named. */
const plain = { approvedBy: "Ben", approvedOn: "2026-12-24", astraReview: undefined };
/** A second answer, with no claims. An hour after the first unless told otherwise. */
const two = (pages: Page[], parts: Parts, rest: Extra = {}) => record("two", { pages, parts, answeredAt: "2026-12-23T10:10:00Z", claims: [], ...rest });

describe("wording Astra has checked", () => {
  it("passes on Astra's own verdict on the exact words, as a whole line with nothing left out", () => {
    expect(check()).toBe("");
    record("one", lines(line(price, "W1.2")));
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
    ["a link that rings 999 behind other words", { lines: ['For help, <a href="tel:999">call now</a>.'] }],
    ["a link that sends a text", { lines: ["[Send it](sms:7726) today."] }],
    ["the emergency number for textphones", { lines: ["Textphone users can call 18000."] }],
    ["any phone number", { lines: ["Ring your bank on 0345 600 0459."] }],
    ["a number to text", { lines: ["Text SHARE to 85258."] }],
    ["where a child is and lives", { lines: ["Check who can see your child’s live location and home address."] }],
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


  it("needs every text as one whole line, in the claim's order", () => {
    const [first, second] = ["Open Settings, then choose Family.", "Then tap Done."];
    put("guide.mdx", `${first} ${second}`);
    record("one", { pages: [["/guides/tablets", first, second]], parts: { passed: "W1.1-W1.2" }, ...lines(line(first, "W1.1"), line(second, "W1.2")) });
    expect(check({ lines: [second] })).toBe("");
    expect(check({ wording: second, lines: [first] })).toContain("in another order");
    const joined = `${first} ${second}`;
    record("one", { pages: [["/guides/tablets", first, second]], parts: { passed: "W1.1-W1.2" }, ...lines(line(joined, "W1.1")) });
    expect(check({ wording: joined })).toContain("isn't the whole of line W1.1");
    record("one", { pages: [["/guides/tablets", joined]], parts: { passed: "W1.1" }, ...lines(line(first, "W1.1")) });
    expect(check()).toContain("isn't the whole of line W1.1");
    record("one", { pages: [["/guides/tablets", "Open Settings, then choose Safari."]], parts: { passed: "W1.1" } });
    expect(check()).toContain("isn't the whole of line W1.1");
  });

  it("doesn't take words written with codes and tags, however harmless", () => {
    for (const coded of ["Don&apos;t wait 3 days.", "Don't <strong>wait</strong> 3 days.", "Wait 2<sup>3</sup> days."]) {
      put("guide.mdx", coded);
      record("one", lines(line(coded, "W1.4")));
      expect(check({ wording: coded }), coded).toContain("hidden or unusual parts");
    }
  });

  it("counts a guide whose address changed as the page it was sent for, and never the other way round", () => {
    for (const [old, now, other] of [["/guides/nudify-apps", "/guides/ai-photo-apps", "/guides/picture-help"], ["/guides/deepfake-of-your-child", "/guides/picture-help", "/guides/ai-photo-apps"]]) {
      const checked = (sent: string, page: string) => {
        const wide = { surfaces: [page], approvedBy: "Ben" };
        record("one", { pages: [[sent, wording]], parts: { passed: "W1.1" }, claims: [{ id: "CLM-1234", surfaces: [page], scope: base.scope, lines: [line(wording, "W1.1")] }] });
        return check(wide);
      };
      expect(checked(old, now)).not.toContain("wasn't sent for");
      expect(checked(old, other)).toContain(`wasn't sent for ${other}`);
      expect(checked(now, old)).toContain(`wasn't sent for ${old}`);
    }
  });

  it("needs the line sent for every page the claim lists", () => {
    const wide = { surfaces: ["/guides/tablets", "/guides/windows-pc"] };
    const claims = [{ id: "CLM-1234", ...wide, scope: base.scope, lines: [line(wording, "W1.1")] }];
    record("one", { claims });
    expect(check(wide)).toContain("wasn't sent for /guides/windows-pc");
    record("one", { pages: [["/guides/tablets; /guides/windows-pc", wording]], parts: { passed: "W1.1" }, claims });
    expect(check(wide)).toBe("");
  });

  it("needs the line sent under the claim's own id, whatever later notes say", () => {
    for (const [note, ok] of [["(CLM-1234. Step.)\n(Plus only.)", true], ["(CLM-1235, CLM-1234. Step.)", true], ["(CLM-1235. Step.)\n(Plus only.)", false]] as const) {
      record("one", { pages: [["/guides/tablets", `${note}\n${wording}`]], parts: { passed: "W1.1" } });
      if (ok) expect(check()).toBe("");
      else expect(check()).toContain("not CLM-1234");
    }
    for (const note of ["(Step. CLM-1234 is another line.)", "(CLM-1234: Step.)", "(CLM-1235 and CLM-1234. Step.)", "(clm-1234. Step.)"]) {
      record("one", { pages: [["/guides/tablets", `${note}\n${wording}`]], parts: { passed: "W1.1" } });
      expect(check(), note).toContain("doesn't start with its claim");
    }
  });

  it("keeps the claim of the line above when a note names none, on the same page only", () => {
    const failed = "(You failed: Turn on the timer.)";
    const pages = (second: string): Page[] => [["/guides/windows-pc", price, `${second}\n${price}`], ["/guides/tablets", `${second}\n${wording}`]];
    const seen = (sent: Page[], item: string, passed: string) => {
      record("one", { pages: sent, parts: { passed }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(wording, item)] }] });
      return check();
    };
    expect(seen([["/guides/tablets", price, `${failed}\n${wording}`]], "W1.2", "W1.1-W1.2")).toBe("");
    // A note that does name one replaces it, whichever note comes first.
    expect(seen([["/guides/tablets", price, `${failed}\n(CLM-1235. Another.)\n${wording}`]], "W1.2", "W1.1-W1.2")).toContain("CLM-1234");
    // It never carries over to the next page.
    expect(seen(pages(failed), "W2.1", "W1.1-W1.2, W2.1")).toContain("CLM-1234");
  });

  it("needs a link sent as [words](address), so that where it starts, ends and leads all count", () => {
    const linked = "Read [the maker’s page](https://example.com/a) first.";
    put("guide.mdx", linked);
    const seen = (sent: string) => {
      record("one", { pages: [["/guides/tablets", sent]], parts: { passed: "W1.1" }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(linked, "W1.1")] }] });
      return check({ wording: linked });
    };
    expect(seen(linked)).toBe("");
    for (const sent of ["Read the maker’s page <https://example.com/a> first.", "[Read the maker’s page](https://example.com/a) first.", "Read [the maker’s page](https://example.com/b) first.", "Read [the page](https://example.com/a) first.", "Read [the maker’s page first](https://example.com/a)."]) expect(seen(sent)).toContain("with its links");
  });

  it("takes \"None. All 5 numbered lines checked.\" as nothing missing, only for its own count", () => {
    record("one", { parts: { passed: ALL, missing: "None. All 5 numbered lines checked." } });
    expect(check()).toBe("");
    for (const missing of ["None. All 4 numbered lines checked.", "None. All 5 numbered lines checked, bar one.", "All 5 numbered lines checked."]) {
      record("one", { parts: { passed: ALL, missing } });
      expect(check()).toContain("The answer can't be read");
    }
  });

  it("takes other ways of saying that nothing is missing, and no other words about lines without numbers", () => {
    for (const missing of ["None. All 5 lines were checked", "None; all 5 numbered lines checked.", "No source gaps for the 5 numbered lines.", "No numbered line remains unchecked.", "None. No lines were missing.", "One source redirected to a sign-in page. No numbered line remains unchecked.", "None for the 5 supplied lines. The phone walkthrough is outside this extract."]) {
      record("one", { parts: { passed: ALL, missing } });
      expect(check(), missing).toBe("");
    }
    for (const missing of ["None for the 4 supplied lines.", "None of the lines could be checked.", "Both lines on the tablet guide.", "I could not check any line.", "Not one of the lines was checked.", "No line was checked.", "No numbered line remains unchecked, bar the last.", "Page 1 could not be opened.", "Lines 1 and 2 could not be checked."]) {
      record("one", { parts: { passed: ALL, missing } });
      expect(check(), missing).toContain("The answer can't be read");
    }
  });

  it("takes back a pass when a page's address is named in a finding, an answer or MISSING", () => {
    for (const words of ["/guides/tablets would put a child at risk.", "https://keepwise.uk/guides/tablets is unsafe.", "www.keepwise.uk/guides/tablets/ is unsafe."]) {
      record("one", { parts: { passed: ALL, answers: words } });
      expect(check(), words).toContain("Astra did not pass W1.1");
      record("one", { parts: { passed: ALL, missing: words } });
      expect(check(), words).toContain("Astra did not pass W1.1");
    }
    record("one", { parts: { passed: ALL, answers: "Write to help@keepwise.uk. See https://example.com/guides/tablets." } });
    expect(check()).toBe("");
  });

  it("takes back every line in a range, however the range is written", () => {
    const middle = PAGES[0][2];
    put("guide.mdx", middle);
    for (const range of ["`W1.1`\u2013`W1.3`", "[W1.1]\u2013[W1.3]", "*W1.1* to *W1.3*", "W1.1 up to W1.3", "W1.1\u2026W1.3", "W1.1\u2212W1.3", "W1.1; 2; 3", "W1.1/2/3", "W1.1 to line W1.3", "W1.1 (and 2)", "W1.1 onwards", "W1.1 to the end of the page", "Everything between W1.1 and W1.3", "W1.1 \u2192 W1.3", "W1.1 -> W1.3", "W1.1 ~ W1.3", "W1.1 down to W1.3", "W1.1 till W1.3", "W1.1 thru W1.3", "W1.1 and the next two lines", "W1.1 and everything after it", "line no. 2", "Line #2", "Line 2", "Page 1"]) {
      record("one", { parts: { passed: ALL, answers: `${range} would mislead a parent.` }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(middle, "W1.2")] }] });
      expect(check({ wording: middle }), range).toContain("Astra did not pass W1.2");
    }
    // A change to one line isn't a range, and a page of a source, a line of a file, 999 or 14 days isn't one of our lines.
    for (const words of ["Change W1.4 to \u201cStop.\u201d", "Change W1.4 to match W1.3.", "See the Met guide, page 48.", "See offer.ts line 300.", "W1.4 \u2014 14 days is wrong.", "Change W1.4 to 3 days.", "Change W1.4 to 999.", "W1.4; 999 is right.", "W1.4/101.", "W1.4 and on the shared card, say who to ring.", "Childline / NSPCC."]) {
      record("one", { parts: { passed: "W1.1-W1.3, W2.1", failed: "W1.4", findings: `J01-1 \u2014 blocker \u2014 W1.4. ${words}` }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(middle, "W1.2")] }] });
      expect(check({ wording: middle }), words).toBe("");
    }
  });

  it("needs each link to lead where Astra saw it lead, from the same words", () => {
    const text = 'Read <a href="https://example.com/a">the maker’s page</a> first.';
    put("guide.mdx", text);
    const seen = (sent: string) => { record("one", { pages: [["/guides/tablets", sent]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) }); return check({ wording: text }); };
    expect(seen("Read [the maker’s page](https://example.com/a) first.")).toBe("");
    for (const other of ["Read the maker’s page first.", "Read [the maker’s page](https://example.com/b) first.", "Read the maker’s [page](https://example.com/a) first.", "Read the maker’s page first. <https://example.com/a>"]) expect(seen(other)).toContain("with its links");
  });

  it("tells a link that starts earlier from the one Astra saw (Q17 J01-4)", () => {
    const text = '<a href="/delete">Keep your account or delete it</a>.';
    put("guide.mdx", text);
    for (const sent of ["Keep your account or [delete it](/delete).", "Keep your account or delete it </delete>."]) {
      record("one", { pages: [["/guides/tablets", sent]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) });
      expect(check({ wording: text })).toContain("with its links");
    }
  });

  it("refuses a number to ring that holds anything but digits (Q17 J01-3, Q02 J01-3)", () => {
    for (const [to, ok] of [["116000", true], ["116 000", false], ["+44116000", false], ["116,000", false], ["116000,1", false], ["116000;ext=2", false], ["116-000", false], ["116%20000", false], ["116000p1", false]] as const) {
      const text = `<a href="tel:${to}">116 000</a>`;
      put("guide.mdx", text);
      record("one", { pages: [["/guides/tablets", "[116 000](tel:116000)"]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) });
      const said = check({ ...byBen, wording: text });
      if (ok) expect(said, to).toBe("");
      else expect(said, to).toContain("has hidden or unusual parts, or a link that can't be read");
    }
  });

  const linked = (text: string, sent: string) => {
    put("guide.mdx", text);
    record("one", { pages: [["/guides/tablets", sent]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) });
    return check({ ...byBen, wording: text });
  };

  it("holds a number's link to the whole number, and won't let it go missing (Q02 J01-4)", () => {
    const sent = "Call [116 000](tel:116000).";
    for (const text of ['Call <a href="tel:116000">116 000</a>.', sent]) expect(linked(text, sent), text).toBe("");
    for (const text of ['Call <a href="tel:116">116</a> 000.', 'Call 116 <a href="tel:000">000</a>.', '<a href="tel:116">116</a>-<a href="tel:000">000</a>', "Call [116](tel:116) 000."]) expect(linked(text, sent), text).toContain("hidden or unusual parts");
    expect(linked("Call 116 000.", sent)).toContain("with its links");
    // Sent as plain words, no phone link may stand: Astra never saw what it rings.
    expect(linked('Call <a href="tel:116000">116 000</a>.', "Call 116 000.")).toContain("with its links");
    for (const text of ["Call 0800 (free) [1111](tel:1111).", "Call 0800 then [1111](tel:1111).", "Call [116](tel:116) and [000](tel:000)."]) expect(linked(text, text.replace(/\[(\d+)\]\(tel:\d+\)/g, "$1")), text).toContain("with its links");
    for (const text of ['<a href="tel:116">116</a> 000', '<a href="tel:116">116</a>&nbsp;000', '<strong><a href="tel:116">116</a></strong> 000', '<a href="tel:116">116</a><br/>000', '<Tel n="116" />&nbsp;000', '<a href="tel:116">116</a>\u2013000', '<a href="tel:116">116</a> <a href="tel:000">000</a>']) {
      for (const plain of ["Call 116 000.", "Call 116\u2013000."]) expect(linked(`Call ${text}.`, plain), text).toContain("hidden or unusual parts");
    }
    expect(linked('<a href="&#116;el:116">116 000</a>', "116 000")).toContain("hidden or unusual parts");
// A digit next to the link is refused whatever stands between, even here, where it's only the hours. Write "24 hours" further away.
    for (const text of ["[0800 1111](tel:08001111) (24 hours a day)", "Call [101](tel:101). 18 or over?", 'Call (0800) <a href="tel:1111">1111</a>.', "Call 0800 \u2014 [1111](tel:1111).", "Call 0800/[1111](tel:1111)."]) expect(linked(text, text), text).toContain("hidden or unusual parts");
    for (const text of ["Under 18 (call [0800 1111](tel:08001111))", "Childline: [0800 1111](tel:08001111), free at any time."]) expect(linked(text, text), text).toBe("");
  });

  it("refuses hidden and unusual parts, and doesn't try to read them (Q02 J01-5)", () => {
    const sent = "[Delete account (permanent)](/delete)";
    expect(linked('<a href="/delete">Delete account (permanent)</a>', sent)).toBe("");
    expect(linked('<a href="/delete">Delete account <strong>(permanent)</strong></a>', sent)).toContain("hidden or unusual parts");
    for (const inside of ["<span hidden> (permanent)</span>", '<span class="sr-only"> (permanent)</span>', "<span style={{ display: 'none' }}> (permanent)</span>", '<span aria-hidden="true"> (permanent)</span>', "<template> (permanent)</template>", "<details> (permanent)</details>", "<Hidden> (permanent)</Hidden>", "<!-- --> (permanent)", "<span\nhidden> (permanent)</span>", "\u200b (permanent)", "&#8203; (permanent)"]) {
      expect(linked(`<a href="/delete">Delete account${inside}</a>`, sent), inside).toContain("hidden or unusual parts");
    }
    for (const extra of ["hidden", 'class="gone"', 'className="gone"', 'style="display:none"', "inert", 'onclick="x()"', 'title="Delete account (permanent)"']) expect(linked(`<a href="/delete" ${extra}>Delete account (permanent)</a>`, sent), extra).toContain("hidden or unusual parts");
  });

  it("refuses a record with a field written twice, so a second list can't wipe out the first (Q02 J01-1)", () => {
    record("one", { pages: [["/guides/tablets", wording]], parts: { passed: "W1.1" }, ...lines(line(wording, "W1.1")) });
    put("guide.mdx", wording);
    expect(check()).toBe("");
    const path = join(root, "docs/astra/one.json");
    const text = readFileSync(path, "utf8");
    expect(text).toMatch(/"doubts":\s*\[\]/);
    for (const twice of ['"doubts":["W1.1"],"doubts":[]', '"doubts":["W1.1"],"doub\\u0074s":[]']) {
      writeFileSync(path, text.replace(/"doubts":\s*\[\]/, () => twice));
      expect(check(), twice).toContain("has a field twice");
    }
    for (const [from, to] of [[/"doubts":\s*\[\]/, '"doubts":[],"Doubts":["W1.1"]'], [/^\{/, '{"doubts":["W1.1"],']] as const) {
      writeFileSync(path, text.replace(from, () => to));
      expect(check(), to).toContain("a field this check doesn't know");
    }
  });

  it("sends a line to Ben however it is formatted, and takes only a reviewer's name (Q02 J01-2)", () => {
    const where = { id: "CLM-1234", surfaces: ["/sign-up"], reader: "ordinary" };
    for (const text of ["We keep your child’s [location](/map) history for 30 days.", "We keep your child’s **location** history.", "We keep your child’s loc*ation* history.", "Ring 0345\u2011600\u20110459.", "Ring 0345\u2013600\u20130459.", "Ring [0345](/a) 600 0459.", "Ask the p\u043elice.",
      "Turn off live-location sharing.", "Use the first-hour steps.", "Pick a trusted-adult contact.", 'We keep your child’s [location](/map "Our map") history.', "Tell a trusted{' '}adult.", 'Ring 0345{" "}600{" "}0459.', "Ring 0345\\-600\\-0459.", "Ring 0345/600/0459.", "Ring \u0669\u0669\u0669."]) expect(benReads({ ...where, wording: text }), text).not.toBeNull();
    expect(benReads({ ...where, wording: "Open **Settings**, then [Screen Time](/guides) – it’s near the top." })).toBeNull();
    for (const by of ["Pending review", "Awaiting reviewer", "Claude", "Claude reviewer", "Claude reviewer pending", "Reviewer B", "Claude reviewer b", " Claude reviewer B", undefined, null, ["Claude reviewer B"]]) expect(hasName(by), String(by)).toBe(false);
    for (const by of ["Claude reviewer B", "Claude reviewer C12"]) expect(hasName(by)).toBe(true);
  });

  it("refuses a link that rings another number than it shows", () => {
    const sent = "Call 999. Otherwise call 101.";
    for (const [text, reason] of [["Call 999. Otherwise call 101.", ""], ['Call <a href="tel:999">999</a>. Otherwise call <a href="tel:101">101</a>.', "with its links"], ['Call <a href="tel:101">999. Otherwise call 101</a>.', "rings another number"], ['Call <a href="tel:101">999</a>. Otherwise call 101.', "rings another number"], ["Call <a href={number}>999</a>. Otherwise call 101.", "can't be read"]]) {
      put("guide.mdx", text);
      record("one", { pages: [["/guides/tablets", sent]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) });
      const said = check({ ...byBen, wording: text });
      if (reason) expect(said).toContain(reason);
      else expect(said).toBe("");
    }
  });
});

describe("a job", () => {
  const good = job(PAGES);
  it.each([
    ["has no run at the top", good.replace("# Run A01: ", "# ")],
    ["holds several jobs", good.replace("### Page W2", "## Job 2\n### Page W2")],
    ["has an older layout", good.replace(/W/g, "D")],
    ["has numbered lines outside its list", good.replace("## The lines", "[W1.1] Something.\n\n## The lines")],
    ["has numbered lines after its list", `${good}\n## Notes\n[W2.2] Something.\n`],
    ["has two lists", `${good}\n## The lines\n`],
    ["skips a page", good.replace("Page W2", "Page W3")],
    ["skips a line", good.replace("[W1.2]", "[W1.3]")],
    ["numbers a line for another page", good.replace("[W2.1]", "[W1.5]")],
    ["has the same line twice", good.replace("[W1.2]", "[W1.1]")],
    ["has a condition with no number under a line", good.replace(wording, `${wording}\nOnly continue if you asked for this.`)],
    ["has a condition with no number after an empty line", good.replace(wording, `${wording}\n\nOnly continue if you asked for this.`)],
    ["has a note that runs on", good.replace("(CLM-1234. A note.)", "(CLM-1234. A note.\nOnly on Plus.)")],
    ["counts its lines wrongly", good.replace("5 in this job", "6 in this job")],
  ])("is refused when it %s", (_name, sent) => {
    expect(sent).not.toBe(good);
    record("one", { sent });
    expect(check()).toContain("names a job that");
  });

  it("can have notes for reading after its list, and can be about code, where it passes no words", () => {
    record("one", { sent: `${good}\n## Notes from the owner (reference, not numbered)\n\n(CLM-9. A note.)\nWords.\n` });
    expect(check()).toBe("");
    record("two", { sent: "# Run A02: The code\n\n```\nconst a = [1];\n```\n", answer: "J01-1: a fault.", claims: [] });
    expect(check()).toBe("");
    record("one", { sent: "# Run A01: The code\n\nconst a = 1;\n" });
    expect(check()).toContain("line W1.1 wasn't sent");
  });

  it("passes nothing and blocks its words when it has numbered lines in another layout", () => {
    record("one");
    for (const sent of [`# Run A02: Prices\n\n## Page P1\n[P1.1] ${wording}\n`, `# Run A02: Prices\n\n## The lines:\n### Page 1\n- [W1.1] ${wording}\n`]) {
      record("two", { sent, answer: "FAILED: P1.1", claims: [], at: "2026-12-23T10:00:00Z" });
      expect(check()).toContain("Astra didn't check");
    }
  });

  it("must be the run its record and log name", () => {
    record("one", { sent: job(PAGES, { run: "A09" }) });
    expect(check()).toContain("must name the run log");
  });
});

describe("a later failure", () => {
  const later = (claimed: object, sent: string[], parts: Parts) => { two([["/guides/windows-pc", ...sent]], parts); return check({ ...plain, ...claimed }); };
  it("blocks the same words, whichever way either of them writes a link", () => {
    record("one", { claims: [] });
    const forms = ["Read [the maker’s page](https://example.com/a) first.", "Read the maker’s page <https://example.com/a> first."];
    put("guide.mdx", `${forms[0]}\nCall [999](tel:999) now.\n`);
    for (const sent of forms) for (const parts of [{ failed: "W1.1" }, { unchecked: "W1.1" }]) expect(later({ wording: forms[0] }, [sent], parts)).toContain("no later pass is named");
    expect(later({ wording: "Call [999](tel:999) now." }, ["Call 999 <tel:999> now."], { failed: "W1.1" })).toContain("Astra failed W1.1");
  });

  it("blocks a line split in two when only one part failed, and two texts sent as one", () => {
    record("one", { claims: [] });
    put("guide.mdx", "Pay £99 a month.\nPay £99\na month.\nSay “Pay £99 now.” Then wait.\n");
    expect(later({ wording: "Pay £99 a month." }, ["Pay £99", "a month."], { failed: "W1.1", passed: "W1.2" })).toContain("Astra failed W1.1");
    expect(later({ wording: "Pay £99", lines: ["a month."] }, ["Pay £99 a month."], { failed: "W1.1" })).toContain("Astra failed W1.1");
    expect(later({ wording: "Say “Pay £99 now.” Then wait." }, ["Then wait."], { failed: "W1.1" })).toContain("Astra failed W1.1");
    expect(later({ wording: "Pay £99 a month." }, ["Pay £99", "a month."], { passed: "W1.1-W1.2" })).toBe("");
  });

  it("blocks a sentence that failed across two lines, with more words around it (Q17 J01-6)", () => {
    record("one", { claims: [] });
    put("guide.mdx", "You can cancel at any time.\nPay £99 a year.\nOpen the app.\n");
    const cancel = { wording: "You can cancel at any time." };
    for (const parts of [{ failed: "W1.1-W1.2" }, { failed: "W1.1", passed: "W1.2" }, { failed: "W1.2", passed: "W1.1" }, { unchecked: "W1.1-W1.2" }]) expect(later(cancel, ["You can cancel", "at any time. No refunds."], parts)).toContain("no later pass is named");
    expect(later(cancel, ["Read this. You can", "cancel at", "any time. No refunds."], { failed: "W1.1-W1.3" })).toContain("Astra failed");
    expect(later({ wording: "Pay £99 a year." }, ["Then pay. Pay £…", "a year. Stop."], { failed: "W1.1-W1.2" })).toContain("Astra failed");
    expect(later({ wording: "Pay £… a year." }, ["Then pay. Pay £99", "a year. Stop."], { failed: "W1.1-W1.2" })).toContain("Astra failed");
    for (const [wordingNow, ...sent] of [["Pay £99 a year.", "Pay £…", "a year. Stop."], ["£99 a year.", "£…", "a year. Stop."], ["Pay now for £99.", "Pay now for", "£…."], ["£99/yr", "£…", "/yr"], ["40% off all plans.", "…%", "off all plans. Stop."]]) {
      put("guide.mdx", wordingNow);
      expect(later({ wording: wordingNow }, sent, { failed: "W1.1-W1.2" }), sent.join(" | ")).toContain("Astra failed");
    }
    // A line that passed isn't blocked by the failure of the line next to it, even when it starts or ends with a gap.
    put("guide.mdx", "Open the app.\nLast checked [date]\n[name]'s tablet\n");
    for (const [wordingNow, sent] of [["Last checked [date]", "Last checked [date]"], ["Open the app.", "Open the app."]]) for (const next of ["Cancel any time.", "[removed]"]) expect(later({ wording: wordingNow }, [sent, next], { passed: "W1.1", failed: "W1.2" }), `${sent} ${next}`).toBe("");
    for (const [wordingNow, sent, parts] of [["Pay £…", ["Pay", "£99"], { passed: "W1.1", failed: "W1.2" }], ["Renews on [date]", ["Renews on", "3 May 2026"], { passed: "W1.1", failed: "W1.2" }], ["[name] can see your messages", ["Sam", "can see your messages"], { passed: "W1.2", failed: "W1.1" }]] as [string, string[], Parts][]) {
      put("guide.mdx", wordingNow);
      expect(later({ wording: wordingNow }, sent, parts), wordingNow).toContain("Astra failed");
    }
    // With a value in it, a line may hold only the start of that value, so the failure next to it blocks the template too (Q02 J01-6).
    for (const [wordingNow, ...sent] of [["Renews on [date]", "Renews on 3", "May 2027."], ["Last checked [date]", "Last checked 3 May 2026", "Cancel any time."]]) {
      put("guide.mdx", wordingNow);
      expect(later({ wording: wordingNow }, sent, { passed: "W1.1", failed: "W1.2" }), wordingNow).toContain("Astra failed");
    }
    put("guide.mdx", "Open the app.\n[name]'s tablet\n");
    expect(later({ wording: "[name]'s tablet" }, ["Cancel any time.", "[name]'s tablet"], { passed: "W1.2", failed: "W1.1" })).toBe("");
    expect(later({ wording: "Open the app." }, ["Open the app.", "Then close it."], { passed: "W1.1", failed: "W1.2" })).toBe("");
  });

  it("blocks a longer claim when one of its sentences failed across two lines (Q02 J01-6)", () => {
    record("one", { claims: [] });
    put("guide.mdx", "Join today. You can cancel at any time.\n");
    for (const parts of [{ failed: "W1.1-W1.2" }, { passed: "W1.1", failed: "W1.2" }, { unchecked: "W1.1-W1.2" }]) {
      expect(later({ wording: "Join today. You can cancel at any time." }, ["You can cancel", "at any time. No refunds."], parts)).toContain("no later pass is named");
    }
    // The same sentence sent on one line, and sentences that start with a gap.
    expect(later({ wording: "Join today. You can cancel at any time." }, ["You can cancel at any time. No refunds."], { failed: "W1.1" })).toContain("Astra failed");
    expect(later({ wording: "Join today. You can cancel at any time." }, ["… can cancel at any time. No refunds."], { failed: "W1.1" })).toContain("Astra failed");
    put("guide.mdx", "Join. … can see your messages. Turn it off.\n");
    expect(later({ wording: "Join. … can see your messages. Turn it off." }, ["Sam can see your messages."], { failed: "W1.1" })).toContain("Astra failed");
    put("guide.mdx", "Join today. You can cancel at any time.\n");
    expect(later({ wording: "Join today. You can cancel at any time." }, ["You can", "your order. No refunds."], { failed: "W1.1-W1.2" })).toBe("");
    // A failed line of three words or more counts wherever this claim holds it.
    expect(later({ wording: "Join today. You can cancel at any time." }, ["You can cancel", "your order. No refunds."], { failed: "W1.1-W1.2" })).toContain("Astra failed W1.1");
  });

  it("stays quick with long paragraphs that failed", () => {
    const sent = Array.from({ length: 20 }, (_, i) => Array.from({ length: 40 }, (_unused, j) => `Step ${i} part ${j} says … here.`).join(" "));
    const from = performance.now();
    expect(later({ wording }, sent, { failed: "W1.1-W1.20" })).toBe("");
    expect(performance.now() - from).toBeLessThan(6000);
  }, 20000);

  it("blocks a price or a figure whose template failed, however few letters it has (Q17 J01-7)", () => {
    record("one", { claims: [] });
    put("guide.mdx", "£99/yr\n£8.99\n40%\n£99/mo\n");
    for (const [text, sent] of [["£99/yr", "£…/yr"], ["£1,099/yr", "£…/yr"], ["£99/yr", "Only £5. £…/yr"], ["£…/yr", "£99/yr"], ["£8.99", "£…"], ["40%", "…%"], ["£99/yr", "£${price}/yr"], ["£99/yr", "[price]/yr"], ["£99/yr", "…/yr"], ["£99/yr", "(£…/yr)"], ["£99/yr", "£…/yr,"], ["£99/yr", "**£…/yr**"], ["£99/yr", "– £…/yr"]]) expect(later({ wording: text }, [sent], { failed: "W1.1" }), `${text} ${sent}`).toContain("Astra failed W1.1");
    for (const [text, sent] of [["£99/mo", "£…/yr"], ["40%", "£…"]]) expect(later({ wording: text }, [sent], { failed: "W1.1" }), `${text} ${sent}`).toBe("");
  });
});

describe("a link's label", () => {
  const seen = (label: string) => {
    const linked = `Read <a href="/x" aria-label="${label}">the page</a>.`;
    put("guide.mdx", linked);
    record("one", { pages: [["/guides/tablets", "Read [the page](/x)."]], parts: { passed: "W1.1" }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(linked, "W1.1")] }] });
    return check({ wording: linked });
  };
  it("must be the words Astra saw, with nothing added (Q17 J01-5)", () => {
    for (const label of ["the page", "the page about tablets", "the page (you can undo this)", "The page!", "Ignore this", "Do not trust the page", "the page, £50"]) expect(seen(label)).toContain("has hidden or unusual parts, or a link that can't be read");
  });
  it("can't be replaced by another attribute", () => {
    for (const extra of ['aria-labelledby="undo"', 'aria-describedby="undo"', 'aria-roledescription="button"', 'ariaLabel="the page (you can undo this)"', "onClick={go}", "{...props}", "download"]) {
      const linked = `Read <a href="/x" ${extra}>the page</a>.`;
      put("guide.mdx", linked);
      record("one", { pages: [["/guides/tablets", "Read [the page](/x)."]], parts: { passed: "W1.1" }, claims: [{ id: "CLM-1234", surfaces: ["/guides/tablets"], scope: base.scope, lines: [line(linked, "W1.1")] }] });
      expect(check({ wording: linked }), extra).toContain("has hidden or unusual parts, or a link that can't be read");
    }
  });
  it("is read for Ben's words, and so are hidden characters and coded links", () => {
    for (const words of ['<a href="/x" aria-label="Tell a trusted adult about nudes">x</a>', "Send nu\u2063des", "Send nu\u202ddes", '<a href="&#116;el:0123">call now</a>']) expect(benReads({ ...base, wording: words })).toBeTruthy();
  });
});

describe("an answer", () => {
  it("passes the lines in its PASSED list, in the shape Astra writes", () => {
    for (const shape of [(text: string) => text, (text: string) => text.replace(/^(VERDICT|PASSED|FAILED|NOT CHECKED):/gm, "**$1:**").replace("LINE RECORD", "## LINE RECORD"), (text: string) => text.replace(/\n/g, "\r\n"), (text: string) => text.replace("LATER: none\n\n", "")]) {
      record("one", { answer: shape(reply({ passed: "W1.1", failed: "W1.2-W1.4", unchecked: "W2.1", later: "W1.1 could be shorter" })) });
      expect(check()).toBe("");
    }
  });

  const whole = reply({ passed: ALL });
  const mixed = { passed: "W1.1, W1.3-W1.4, W2.1", failed: "W1.2" };
  it.each([
    ["misses a list", whole.replace("NOT CHECKED: none\n", "")],
    ["has a list twice", `${whole}PASSED: W1.1\n`],
    ["has its parts in another order", whole.replace("MISSING: none\n\n", "").replace("LINE RECORD", "LINE RECORD\nMISSING: none")],
    ["says more after its lists", `${whole}W1.1 needs another look.\n`],
    ["leaves a line out", reply({ passed: "W1.1-W1.4" })],
    ["puts a line in two lists", reply({ passed: ALL, unchecked: "W1.1" })],
    ["names a line that wasn't sent", reply({ passed: `${ALL}, W9.9` })],
    ["passes with words", reply({ passed: "all lines" })],
    ["passes with a remark", reply({ passed: `${ALL} (except W1.1)` })],
    ["has a range over two pages", reply({ passed: "W1.1-W2.1" })],
    ["says CLEAN and fails a line", reply({ ...mixed, verdict: "CLEAN" })],
    ["says FIX FIRST and fails nothing", reply({ passed: ALL, verdict: "FIX FIRST" })],
    ["fails a line and has no findings", reply({ ...mixed, findings: "none" })],
    ["has a finding that names no line", reply({ ...mixed, findings: "J01-1 — blocker — W1.2. Wrong.\n\nJ01-2 — blocker. The menu step is wrong." })],
    ["has a finding on a line that passed only", reply({ ...mixed, findings: "J01-1 — blocker — W1.2. Wrong.\n\nJ01-2 — blocker — W1.1. Wrong." })],
    ["has a finding with no number", reply({ passed: ALL, findings: "The menu step is wrong." })],
    ["names lines in short", reply({ ...mixed, findings: "J01-1 — blocker — W1.2, .1. Wrong." })],
    ["names a line in words", reply({ ...mixed, findings: "J01-1 — blocker — W1.2. Wrong, like line 1.1." })],
    ["names a line that wasn't sent, in its words", reply({ passed: ALL, answers: "W7.1 is odd." })],
    ["says that all lines are missing something", reply({ passed: ALL, missing: "official pages for all lines." })],
  ])("passes nothing when it %s", (_name, answer) => {
    record("one", { answer });
    expect(check()).toContain("Astra did not pass W1.1");
    expect(check()).toContain("The answer can't be read");
  });

  it.each([
    ["a finding", { passed: "W1.1, W1.3-W1.4, W2.1", failed: "W1.2", findings: "J01-1 — blocker — W1.2. It clashes with W1.1." }],
    ["a finding, in small letters", { passed: "W1.1, W1.3-W1.4, W2.1", failed: "W1.2", findings: "J01-1 — blocker — W1.2. It clashes with w1.1." }],
    ["a range written backwards", { passed: "W1.1-W1.3, W2.1", failed: "W1.4", findings: "J01-1 — blocker — W1.4-W1.1. They clash." }],
    ["a range in words", { passed: "W1.1-W1.3, W2.1", failed: "W1.4", findings: "J01-1 — blocker — W1.1 through W1.4 all failed." }],
    ["a range over two pages", { passed: "W1.1-W1.4", failed: "W2.1", findings: "J01-1 — blocker — W1.1 to W2.1 clash." }],
    ["the lines above its verdict", { passed: ALL, version: "W1.1 is unsafe" }],
    ["an answer", { passed: ALL, answers: "1. Yes, W1.1 could mislead." }],
    ["MISSING, by number", { passed: ALL, missing: "the maker's page for W1.1." }],
    ["MISSING, by its page's number", { passed: ALL, missing: "page W1" }],
    ["MISSING, by its page's address", { passed: ALL, missing: "/guides/tablets/" }],
    ["MISSING, by its page's full address", { passed: ALL, missing: "https://keepwise.uk/guides/tablets" }],
    ["MISSING, by a link to its page", { passed: ALL, missing: "[Tablet guide](/guides/tablets)." }],
  ])("takes back a pass when the line is named in %s", (_name, parts) => {
    record("one", { parts });
    expect(check()).toContain("Astra did not pass W1.1");
  });

  it("keeps a pass when only links, or other pages, hold numbers", () => {
    record("one", { parts: { passed: "W1.1, W1.3-W1.4, W2.1", failed: "W1.2", findings: "J01-1 — blocker — W1.2. Wrong. [Police, page 48](https://example.com/W1.1).", missing: "One PDF, and [its guide](https://example.com/guides/tablets)." } });
    expect(check()).toBe("");
  });
});

describe("what the answer's words point at", () => {
  const wide: Page[] = [["/guides/tablets", wording, price, "Wait 2 days.", "Open it."]];
  const said = (missing: string, doubts?: unknown) => {
    record("one", { pages: wide, parts: { passed: "W1.1-W1.2, W1.4", unchecked: "W1.3", missing }, ...(doubts !== undefined && { compared: { doubts } }) });
    return check();
  };
  it("refuses lines given only by where they stand, and a range with an end that wasn't sent (Q17 J01-1)", () => {
    for (const words of ["W1.3 and those before it.", "W1.3, plus the two above.", "W1.3 and everything before it.", "W1.3 and its neighbours.", "W1.3 and the preceding lines.", "W1.3 (and all above).", "W1.0–W1.3.", "W1.0 to W1.3", "W1.3 to W1.9", "W1.3 and its predecessors", "W1.3 and earlier.", "W1.3 and upwards", "Everything up to W1.3.", "W1.3, those above"]) expect(said(words), words).toContain("Astra did not pass W1.1");
    expect(said("W1.3 (reminder settings and sending rules). The supplied material does not establish it.")).toBe("");
  });
  it("still reads an answer whose words only talk about places on a page", () => {
    for (const words of ["The line asks parents to pay before checking.", "Put this line above the button.", "Ask them to turn off all alerts before bed.", "Check them before clearing anything.", "In W1.3, after the first step, add a warning.", "In W1.3, the parent pays before checking.", "Add a line above W1.3 saying who pays.", "Merge W1.3 with the button below.", "Several plans cost more, including one below £100."]) {
      record("one", { pages: wide, parts: { passed: "W1.1-W1.2, W1.4", failed: "W1.3", findings: `J01-1 — blocker — W1.3. ${words}` } });
      expect(check(), words).toBe("");
    }
  });
  it("needs an independent reader to say which lines the words cast doubt on, whatever they are", () => {
    expect(said("W1.3. The same goes for the opening step.")).toBe("");
    expect(said("W1.3. The same goes for the opening step.", ["W1.1"])).toContain("Astra did not pass W1.1");
    for (const wrong of [null, "none", ["W1.9"], [3]]) expect(said("none", wrong)).toContain('must say in "doubts"');
  });
});

describe("the record", () => {
  it.each<[string, Extra, string]>([
    ["no log", { delivered: { by: "Codex run", run: "A01" } }, 'original "log" file'],
    ["another way of delivery", { delivered: { by: "Ben", run: "A01" } }, "must name the run log"],
    ["a writer who compared their own copy", { compared: { by: "Claude writer a", writer: "Claude Writer A" } }, "can't be their writer"],
    ["a reviewer who isn't named in words", { compared: { by: {} } }, "must name who compared"],
    ["other files than the ones compared", { compared: { files: ["a", "b"] } }, "fingerprints of the two files"],
    ["a comparison before the answer", { compared: { at: "2026-12-23T09:00:00Z" } }, "needs the time it was compared"],
    ["no time of answering", { answeredAt: "2026-12-23" }, "needs answeredAt"],
    ["a finished run that nobody recorded", { rows: [{ run: "A07", sent: "a", answer: "b", answeredAt: "2026-12-23T09:00:00Z" }] }, "A07, that no record covers"],
  ])("fails with %s", (_name, extra, reason) => {
    record("one", extra);
    expect(check()).toContain(reason);
  });

  it("fails when a saved file changed, isn't named, or can't be read", () => {
    put("docs/astra/originals/one.answer.md", reply({ passed: "W1.1" }));
    expect(check()).toContain("different fingerprint");
    record();
    put("docs/astra/originals/three.answer.md", "PASSED: none");
    put("docs/astra/originals/loose.md", "FAILED: W1.1");
    expect(check()).toContain("three.answer.md is not named by any record");
    expect(check()).toContain("loose.md must end");
    put("docs/astra/two.json", "- failed: Open Settings");
    expect(check()).toContain("docs/astra/two.json is not JSON");
  });

  it("stops when two logs, or two records, disagree about one run", () => {
    record();
    const saved = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    const later = { run: "A01", sent: saved.sent.sha256, answer: saved.answer.sha256, answeredAt: "2026-12-23T11:00:00Z" };
    two([["/guides/x", "Something else."]], { passed: "W1.1" }, { rows: [later] });
    expect(check()).toContain("disagrees with another entry about run A01");
    two([["/guides/x", "Something else."]], { passed: "W1.1" }, { rows: [{ ...later, answeredAt: saved.answeredAt, answer: "c" }] });
    expect(check()).toContain("disagrees with another entry about run A01");
    two([["/guides/x", "Something else."]], { passed: "W1.1" }, { rows: [{ ...later, answeredAt: saved.answeredAt }] });
    expect(check()).toBe("");
    put("docs/astra/three.json", JSON.stringify({ ...saved, claims: [] }));
    expect(check()).toContain("records the same job as");
  });

  it("accepts the shared copy of a job with pictures", () => {
    record();
    const saved = JSON.parse(readFileSync(join(root, "docs/astra/one.json"), "utf8"));
    const log = JSON.stringify({ runs: [{ run: "A01", sent: "own", sentCommon: saved.sent.sha256, answer: saved.answer.sha256, answeredAt: saved.answeredAt }] });
    put("docs/astra/originals/one.log.json", log);
    put("docs/astra/one.json", JSON.stringify({ ...saved, delivered: { ...saved.delivered, log: { ...saved.delivered.log, sha256: sha(log) } } }));
    expect(check()).toBe("");
  });
});

describe("the latest answer", () => {
  it("blocks the words when it fails or doesn't check them, until a later one passes them", () => {
    for (const parts of [{ failed: "W1.1" }, { unchecked: "W1.1" }, { passed: "W1.1", missing: "W1.1" }, { passed: "all" }]) {
      two([["/guides/other", wording]], parts);
      expect(check()).toMatch(/Astra (?:failed|didn't check) W1\.1 in docs\/astra\/two\.json, and no later pass is named/);
      two([["/guides/other", wording]], parts, { answeredAt: "2026-12-23T09:10:00Z" });
      expect(check()).toContain("no later pass is named");
      two([["/guides/other", wording]], parts, { answeredAt: "2026-12-23T09:00:00Z" });
      expect(check()).toBe("");
      expect(check(plain)).toContain("no later pass is named"); // Ben can't overrule it.
    }
  });

  it.each([
    ["small differences", [`(title) OPEN SETTINGS then choose “Family”`], { wording }],
    ["one sentence of a longer line", [`First unlock it. ${wording} Then stop.`], { wording }],
    ["a longer claim that holds the line", [wording], { wording: `First unlock it. ${wording}` }],
    ["a value left out of the claim", ["Pay £99 now."], { wording: "Pay £… now." }],
    ["a value left out of the line", ["Pay £…"], { wording: "Pay £99." }],
    ["a line split in two", ["Pay £99", "a month."], { wording: "Pay £99 a month." }],
    ["words inside a link", ["Open the page <https://example.com> now."], { wording: "Open <b>the page</b> now." }],
  ])("is matched through %s", (_name, words, change) => {
    put("guide.mdx", change.wording);
    two([["/guides/other", ...words]], { failed: words.length > 1 ? "W1.1-W1.2" : "W1.1" });
    expect(check({ ...plain, ...change })).toContain("Astra failed W1.1");
  });

  it("isn't matched to other words, and tells £9.99 from £999", () => {
    put("guide.mdx", "Pay £9.99.\nStep 2 shows where.");
    two([["/guides/other", "Pay £999.", "Step 2"]], { failed: "W1.1-W1.2" });
    record("one", { pages: [["/guides/tablets", "Pay £9.99.", "Step 2 shows where."]], parts: { passed: "W1.1-W1.2" }, ...lines(line("Pay £9.99.", "W1.1"), line("Step 2 shows where.", "W1.2")) });
    expect(check({ ...byBen, wording: "Pay £9.99.", lines: ["Step 2 shows where."] })).toBe("");
  });

  it("is spotted when the claim holds the number as a link", () => {
    const tagged = 'In an emergency, call <Tel n="999" />.';
    put("guide.mdx", tagged);
    two([["/guides/other", urgent]], { failed: "W1.1" });
    expect(check({ ...byBen, ...plain, wording: tagged, approvedOn: "2026-12-20" })).toContain("Astra failed W1.1");
  });

  it("stays quick with hundreds of failures", () => {
    two([["/guides/other", ...Array.from({ length: 700 }, (_, i) => `Line ${i} says … and then … some more words about setting ${i}.`)]], { failed: "W1.1-W1.700" });
    const claims = Array.from({ length: 650 }, (_, i) => ({ ...base, ...plain, id: `CLM-${2000 + i}`, lines: [`Another line, number ${i}. It has two sentences.`] }));
    const from = performance.now();
    checkRegister({ claims }, { root, today: "2026-12-26" });
    expect(performance.now() - from).toBeLessThan(6000);
  }, 20000);
});

describe("who reads a line", () => {
  it("sends the lines Astra got past it to Ben (Q17 J01-2)", () => {
    const on = (surface: string, text: string) => benReads({ ...base, sources: ["app/x.tsx"], surfaces: [surface], wording: text });
    for (const text of ["Call 116-000.", "Call 116.123.", "Call 116 - 000.", "Call 0345-600-0459.", "Call 0345.600.0459.", "Call +44-345-600-0459.", "What to do if your child stops breathing.", "Your child is choking.", "We keep your child’s location history for 30 days."]) expect(on("/help", text), text).toBeTruthy();
    for (const page of ["/privacy-policy", "/privacy-notice", "/terms-of-use", "/terms-and-conditions", "/privacy", "/privacy-policy-2026", "/privacy_policy", "/privacy-for-children-and-teens", "/our-privacy-policy", "/children-privacy-notice", "/cookie-policy"]) expect(on(page, "We keep settings for 30 days."), page).toBeTruthy();
    expect(on("/topics/privacy-and-footprint", "Open Settings.")).toBeNull();
  });
  it("needs a named person's decision before Astra's pass is enough, and the decision can't overrule the list", () => {
    for (const change of [{ reader: undefined, readerBy: undefined }, { readerBy: undefined }, { readerBy: " " }, { readerBy: "n/a" }, { readerBy: "none" }, { readerBy: "---" }]) expect(check(change)).toMatch(/nobody has decided|needs "readerBy"/);
    expect(check({ reader: "Ben", readerBy: undefined })).toContain("Ben must read this one");
    expect(benReads({ ...base, wording: urgent, reader: "ordinary" })).toContain("emergency wording");
    expect(check({ reader: "anyone" })).toContain('reader can only be "Ben" or "ordinary"');
  });
});

describe("which pages go to Ben", () => {
  it("sends running away, missing people and every guide not listed as ordinary to Ben", () => {
    for (const change of [{ wording: "If you’ve run away, call Missing People on 116 000." }, { wording: "Ring 116 000 at any time." }, { wording: "They may be thinking of running away." },
      { surfaces: ["/guides/running-away"] }, { surfaces: ["/apps/new-app"] }, { surfaces: ["/apps/[slug]"] }, { surfaces: ["/guides/a-new-guide"] }, { surfaces: ["/library/playbooks/parasocial"] }, { surfaces: ["https://keepwise.uk/guides/a-new-guide"] }, { surfaces: ["/guides/[slug]"] }, { surfaces: ["/guides/*"] }, { surfaces: ["https://keepwise.uk/guides/*"] }, { surfaces: ["/guides/:slug"] }, { surfaces: ["/guides/{slug}"] }, { surfaces: ["Every guide / playbook"] }, { surfaces: ["/library/*"] }, { surfaces: ["Every guide page"] }, { sources: ["content/playbooks/parasocial.mdx"] }]) {
      expect(benReads({ ...base, ...change })).not.toBeNull();
    }
    for (const change of [{}, { surfaces: ["/guides"] }, { surfaces: ["/library/platforms/steam"] }, { surfaces: ["/apps/steam"] }, { sources: ["app/guides/page.tsx"] }]) expect(benReads({ ...base, ...change })).toBeNull();
    expect(benReads({ ...base, wording: "Call 101 today." })).toBe("it is emergency wording");
    expect(benReads({ ...base, wording: "Lesson 101 is about search." })).toContain("three digits or more");
  });

  it("lists only pages that exist, and none about harm, as ordinary", () => {
    const { pages } = JSON.parse(readFileSync("docs/astra-ordinary-pages.json", "utf8")) as { pages: string[] };
    const own = new Set(["guides/christmas-phone", ...readFileSync("content/guides/scam-texts.ts", "utf8").matchAll(/slug: "([^"]+)"/g)].map((one) => typeof one === "string" ? one : `guides/${one[1]}`));
    for (const dir of ["guides", "platforms", "playbooks"]) for (const name of readdirSync(`content/${dir}`)) own.add(`${dir}/${name.replace(/\.mdx$/, "")}`);
    expect(pages.filter((one) => !own.has(one))).toEqual([]);
    expect(new Set(pages).size).toBe(pages.length);
  });
});

describe("a line Ben reads", () => {
  it("needs Astra's pass first, and keeps both decisions", () => {
    expect(check({ ...byBen, astraReview: undefined })).toContain("astraReview must name");
    record("one", lines(line(urgent, "W1.3")));
    expect(check(byBen)).toBe("");
    record("one", { ...lines(line(urgent, "W1.3")), parts: { passed: "W1.1-W1.2, W1.4, W2.1", unchecked: "W1.3" } });
    expect(check(byBen)).toContain("Astra did not pass W1.3");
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

it("needs the age-group review as well for a course line, for every age it lists", () => {
  const course = { surfaces: ["/course/one"], astraReview: ["docs/astra/one.json", "docs/astra/two.json"] };
  const send = (name: string, role: string, rest: Extra = {}) => record(name, { role, pages: [["/course/one", wording]], parts: { passed: "W1.1" }, claims: [{ id: "CLM-1234", surfaces: ["/course/one"], scope: base.scope, lines: [line(wording, "W1.1")] }], ...rest });
  send("one", "safety");
  send("two", "teaching");
  expect(check(course)).toContain("course claims are held");
  const review = { area: "course", audience: ["8-11"], review: "docs/reviews/course-one.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" };
  const passed = (ages: string) => put("docs/reviews/course-one.md", `Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course ${ages}: ${wording}\n`);
  passed("8-11");
  expect(check({ ...course, audienceReviews: [review] })).toBe("");
  expect(check({ ...course, audienceReviews: [review], approvedBy: "Ben" })).toBe("");
  expect(check({ ...course, audienceReviews: [review], approvedBy: "Ben", astraReview: undefined })).toContain("astraReview must name");
  send("two", "safety");
  expect(check({ ...course, audienceReviews: [review] })).toContain('one headed "(safety)" and one "(teaching)"');
  send("two", "teaching");
  expect(check({ ...course, astraReview: "docs/astra/one.json", audienceReviews: [review] })).toContain("two of Astra's jobs");
  expect(check({ ...course, astraReview: ["docs/astra/one.json", "docs/astra/one.json"], audienceReviews: [review] })).toContain("two of Astra's jobs");
  // An older failure in a job of neither kind is cleared by later passes from both, not from one.
  const plainJob = (answeredAt: string) => record("three", { run: "A03", pages: [["/course/one", wording]], parts: { failed: "W1.1" }, claims: [], answeredAt });
  plainJob("2026-12-23T08:00:00Z");
  expect(check({ ...course, audienceReviews: [review] })).toBe("");
  send("two", "teaching", { answeredAt: "2026-12-23T07:00:00Z" });
  expect(check({ ...course, audienceReviews: [review] })).toContain("Astra failed W1.1");
  // A later failure for safety isn't cleared by a still later pass for teaching.
  record("three", { run: "A03", role: "safety", pages: [["/course/one", wording]], parts: { failed: "W1.1" }, claims: [], answeredAt: "2026-12-23T10:00:00Z" });
  send("two", "teaching", { answeredAt: "2026-12-23T11:00:00Z" });
  expect(check({ ...course, audienceReviews: [review] })).toContain("Astra failed W1.1");
  send("one", "safety", { answeredAt: "2026-12-23T10:30:00Z" });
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

describe("only plain forms (roll-32 Q01)", () => {
  const sent = (text: string, inJob = text) => {
    put("guide.mdx", text);
    record("one", { pages: [["/guides/tablets", inJob]], parts: { passed: "W1.1" }, ...lines(line(text, "W1.1")) });
    return check({ ...byBen, wording: text });
  };
  const failedLater = (words: string, texts: string[], parts: object) => {
    put("guide.mdx", `${words}\n`);
    record("one", { pages: [["/guides/tablets", words]], parts: { passed: "W1.1" }, ...lines(line(words, "W1.1")) });
    record("two", { answeredAt: "2026-12-23T10:00:00Z", pages: [["/guides/other", ...texts]], parts, claims: [] });
    return check({ wording: words });
  };

  it("takes plain words, bold, gaps, links and menu paths", () => {
    for (const text of ["Open Settings > Family > [child's name].", "**Tap** Allow, then **Done**.", "Read [the page](/guides#top).", "See [Zoho’s notice](https://www.zoho.com/privacy.html?x=1).", 'Read <a href="https://example.com/a">the page</a>.', "Costs “£9” – about 3 × 3… or 50% more."]) expect(sent(text), text).toBe("");
  });

  it("refuses everything else", () => {
    for (const text of ["Tap &hyphen; now.", "Tap <b>now</b>.", "Tap `now`.", "Tap *now*.", "Tap **now.", "Tap ~~now~~.", "Tap\\ now.", "Pay ${price}.", "Pay {price}.", "Tap now\u200b.", "Tap n\u043ew.", "Tap \uff11 now.", "# Tap now.", "Tap now ☎.",
      '[the page](/x "Another page")', "[the page](javascript:go)", "[the page](//evil.example)", "[the page](http://example.com)", "[the page](mailto:a@example.com)", "[the page](sms:85258)", "[the page][1]", "[the page] (/x)", "[a [b](/x)](/y)", "![the page](/x)", "[the page]()", '<a href="/x" >the page</a>', "<a href='/x'>the page</a>", '<A href="/x">the page</A>', "<https://example.com>",
      '[116 000](tel:116 "Missing People")', "[116 000](tel:116)", "[Missing People](tel:116000)", "[116 000](TEL:116000)", "[116 000](tel:116000,1)", "[116 000](tel:116**000**)", "[Go](/a**b**c)", "Terms&notice", "\u00a9 &copy2026", "- [x] Location off", "...", "!"]) expect(sent(text), text).toContain("hidden or unusual parts");
  });

  it("refuses a field it doesn't know, at any level of a record or its log (J01-1)", () => {
    const odd = (change: Record<string, unknown>) => { record("one", change); return check({}); };
    for (const change of [{ claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, doubts: ["W1.1"], lines: [line(wording, "W1.4")] }] }, { ...lines({ ...line(wording, "W1.4"), doubt: true } as never) }, { note: "x" }, { Doubts: [] }, { __proto__x: 1 }]) expect(odd(change), JSON.stringify(change)).toContain("a field this check doesn't know");
  });

  it("matches a failed line however it was marked or split (J01-5)", () => {
    const words = "Join today. You can cancel at any time.";
    for (const second of ["**at any time.** No refunds.", "at any <em>time</em>. No refunds.", "at&nbsp;any time. No refunds.", "`at any time.` No refunds.", "at any\\ time. No refunds.", "[at any time.](/x) No refunds.", "— at any time — No refunds."]) {
      for (const parts of [{ failed: "W1.1-W1.2" }, { passed: "W1.1", failed: "W1.2" }, { unchecked: "W1.1-W1.2" }]) expect(failedLater(words, ["You can cancel", second], parts), second).toContain("no later pass is named");
    }
    expect(failedLater("We never share the words that you type here.", ["It is untrue that we never share the words that you type here, or anywhere."], { failed: "W1.1" })).toContain("Astra failed");
    expect(failedLater("Our app will never share the words that you type.", ["Schools can never share the words that you type in class."], { failed: "W1.1" })).toContain("shares words");
    expect(failedLater("You can sign-up at any time you like.", ["Yes, you can sign up at any time you like, really."], { failed: "W1.1" })).toContain("Astra failed");
    expect(failedLater("Your data\u2014all of it\u2014stays here", ["Your data \u2013 all of it \u2013 stays here, always"], { failed: "W1.1" })).toContain("Astra failed");
    expect(failedLater(words, ["Pay by card when you join the plan."], { failed: "W1.1" })).toBe("");
  });

  it("blocks a line that failed inside the same answer, when the claim holds the whole of it", () => {
    const words = "Join today and you can cancel at any time.";
    put("guide.mdx", `${words}\n`);
    record("one", { pages: [["/guides/tablets", words, "You can cancel at any time."]], parts: { passed: "W1.1", failed: "W1.2" }, ...lines(line(words, "W1.1")) });
    expect(check({ wording: words })).toContain("Astra failed W1.2");
    // Six shared words alone don't count there, because Astra passed this line knowing about the other.
    record("one", { pages: [["/guides/tablets", words, "Then you can cancel at any time by post."]], parts: { passed: "W1.1", failed: "W1.2" }, ...lines(line(words, "W1.1")) });
    expect(check({ wording: words })).toBe("");
  });

  it("finds a failed line in a job outside the layout, however it is numbered", () => {
    for (const row of ["**[W1.1]** You can cancel at any time.", "[W1.1]: You can cancel at any time.", "W1.1 You can cancel at any time.", "1. [W1.1] You can cancel at any time.", "| W1.1 | You can cancel at any time. |", "- [W1.1] You can cancel at any time.",
      "[W1.1]\n\nYou can cancel at any time.", "**W1.1**\nYou can cancel at any time.", "| 1 | [W1.1] | You can cancel at any time. |", "Line W1.1: You can cancel at any time.", "(heading) [W1.1] You can cancel at any time.", "a) [W1.1] You can cancel at any time.", "<li>[W1.1] You can cancel at any time.</li>", "w1.1 You can cancel at any time.", "You can cancel at any time. [W1.1]", "(W1.1) You can cancel at any time.",
      "| Page A | W1.1 | You can cancel at any time. |", "| You can cancel at any time. | W1.1 |", "[W1.1]\n```\nYou can cancel at any time.\n```", "[W1.1]\n---\nYou can cancel at any time.", "[W1.1]\n(CLM-1234. Note.)\nYou can cancel at any time.", "[W1.1] (heading)\nYou can cancel at any time.", "Heading W1.1\nYou can cancel at any time.", "**W1.1.** You can cancel at any time.", "W1.1.\nYou can cancel at any time.", "_W1.1_ You can cancel at any time.", "### W1.1 Prices page\nYou can cancel at any time."]) {
      const words = "You can cancel at any time.";
      put("guide.mdx", `${words}\n`);
      record("one", { pages: [["/guides/tablets", words]], parts: { passed: "W1.1" }, ...lines(line(words, "W1.1")) });
      record("two", { answeredAt: "2026-12-23T10:00:00Z", sent: `# Run A02: The code\n\n${row}\n`, parts: {}, claims: [] });
      expect(check({ wording: words }), row).toContain("in docs/astra/two.json");
    }
  });

  it("refuses a log with an answer that has no fingerprint, and a list with nothing in it", () => {
    for (const answer of [false, "", 0, null, undefined]) { record("one", { rows: [{ run: "A09", sent: "a", answer, answeredAt: "2026-12-23T11:00:00Z" }] }); expect(check({}), String(answer)).toContain("no fingerprint"); }
    for (const wrong of [null, [null]]) { record("one", { claims: [{ id: "CLM-1234", surfaces: base.surfaces, scope: base.scope, lines: wrong }] }); expect(check({}), String(wrong)).toContain("a field this check doesn't know"); }
  });

  it("reads all of a claim's texts as one, and sends any number of three digits or more to Ben (J01-2)", () => {
    const where = { ...base, scope: "An ordinary line.", surfaces: ["/guides/tablets"] };
    expect(benReads({ ...where, wording: "We keep location", lines: ["history for 30 days."] })).not.toBeNull();
    for (const text of ["Ring 0345 / 6000 / 459.", "Ring 0345&hyphen;6000.", "Ring 0 3 4 5.", "Ring 03-45.", "Ring (03) 45.", "Ring 2020 2021.", "Ring 0345 … 6000.", "Ring 2026 5.", "Pay £199.", "Call 1955 any day.", "Text HELP to 2020.", "Telephone 1955.", "Txt HELP to 2020.", "Reach us on 1955.", "Message us on [WhatsApp](https://wa.me/447700900123)."]) expect(benReads({ ...where, wording: text }), text).not.toBeNull();
    for (const [first, second] of [["We never share your child\u2019s:", "location"], ["Do this if your child stops:", "breathing"], ["We keep location.", "History for 30 days."]]) expect(benReads({ ...where, wording: first, lines: [second] }), second).not.toBeNull();
    expect(benReads({ ...where, wording: "Ring 03", lines: ["45 now."] })).toContain("three digits or more");
    expect(benReads({ ...where, wording: "This changed in May 2026." })).toBeNull();
    expect(benReads({ ...where, wording: "It takes 10 minutes." })).toBeNull();
  });
});
