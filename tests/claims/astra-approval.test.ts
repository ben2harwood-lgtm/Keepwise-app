import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canApprove } from "../../lib/trust/approver.mjs";
import { astraJob, benParts, benReads, blockCode, changedHistory, claimBlock, critical, hasName, lateTimes, sentences, strayMarks } from "../../scripts/astra-approval.mjs";
import { approval, fingerprint } from "../../scripts/approved-wording.mjs";
import { astraRowProblems, checkRegister } from "../../scripts/claims-check.mjs";

const wording = "Open Settings, then choose Family.";
const urgent = "In an emergency, call 999.";
const base = {
  id: "CLM-1234", wording, sources: ["guide.mdx"], surfaces: ["/guides/tablets"], kind: "sources", evidence: "Maker's help page.",
  scope: "One guide step.", owner: "Team 8", status: "approved", withdrawWhen: "The menu changes.", approvedBy: "Astra", approvedOn: "2026-12-24",
};
type Claim = typeof base & { lines?: string[] } & Record<string, unknown>;
const claim = (change: object = {}): Claim => ({ ...base, ...change });
const other = (text: string, change: object = {}) => claim({ id: "CLM-2222", wording: text, ...change });
const roots: string[] = [];
let root = "";
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const codeOf = (sent: string) => /^Code: (.+)$/m.exec(sent)![1];

/** Ends each finding with "ALSO: none", unless it has its own. */
const withAlso = (findings: string) => (/^ALSO:/m.test(findings) ? findings : findings.split(/\n(?=\s*CLM-\d+(?:-\d+)?:? [-\u2013\u2014] ?[A-Za-z])/).map((one) => `${one}\nALSO: none`).join("\n"));
/** An answer in the layout. `said` gives each claim's row, and one that didn't pass gets a finding. */
const reply = (run: string, sent: string, said: string[], findings?: string) => {
  const ids = [...sent.matchAll(/^### (CLM-.+)$/gm)].map(([, id]) => id);
  const bad = said.flatMap((one, i) => (one === "PASSED" ? [] : [`${ids[i]} - blocker - Wrong.\nALSO: none`]));
  return `JOB ${run} ${codeOf(sent)}\nVERDICT: ${!bad.length ? "CLEAN" : said.some((one) => one.startsWith("FAILED")) ? "FIX FIRST" : "INCOMPLETE"}\nFINDINGS\n${findings === undefined ? bad.join("\n") || "none" : withAlso(findings)}\nRECORD\n${said.map((one, i) => `${ids[i]} ${one}`).join("\n")}\n`;
};
/** Either way it isn't passed: taken back, or the whole answer refused. */
const BACK = /Astra (?:didn't pass|gave an answer that can't be read)/;
type Extra = { claims?: Claim[]; said?: string[]; findings?: string; title?: string; run?: string; sent?: string; answer?: string; at?: string; rows?: object[]; compared?: object } & Record<string, unknown>;
/** Saves a job, its answer, its log and the record that ties them together. */
function record(name = "one", { claims = [claim()], said = claims.map(() => "PASSED"), findings, title = "Guides", run = `F${name.length}${name.charCodeAt(0)}`, at = "2026-12-23T09:10:00Z",
  sent = astraJob(run, title, "How to answer.", claims), answer = reply(run, sent, said, findings), rows = [], compared, writer = "Claude writer A", ...rest }: Extra = {}) {
  const save = (kind: string, text: string) => {
    const file = `docs/astra/originals/${name}.${kind}`;
    put(file, text);
    return { file, sha256: sha(text) };
  };
  const files = { sent: save("sent.md", sent), answer: save("answer.md", answer) };
  const log = save("log.json", JSON.stringify({ runs: [{ run, sent: files.sent.sha256, answer: files.answer.sha256, answeredAt: at }, ...rows] }));
  put(`docs/astra/${name}.json`, JSON.stringify({ checker: "Astra", model: "GPT-6.2 Astra", answeredAt: at, ...files, log,
    compared: { writer, readers: ["Claude reviewer B", "Claude reviewer C"].map((by, i) => ({ by, at: "2026-12-23T23:00:00Z", doubts: [], ...(i ? {} : compared) })) }, ...rest }));
}
/** Two readers' marks for a claim, as it stands. */
const read = (one: Claim, marks = ["ordinary", "ordinary"], names = ["Claude reviewer D", "Claude reviewer E"]) => marks.forEach((mark, i) =>
  put(`docs/astra/readers/${one.id}-${i}.json`, JSON.stringify({ by: names[i], at: "2026-12-23T08:00:00Z", marks: { [one.id]: [blockCode(one), mark] } })));
let now = Date.parse("2026-12-26T12:00:00Z");
type Earlier = Record<string, { words: string; surfaces: string[]; scope: string }>;
let before: Earlier = {};
const see = (one: Claim) => checkRegister({ claims: [one] }, { root, today: "2026-12-26", now, before }).join("\n");
const check = (change: object = {}) => see(claim(change));
/** What a production build checks (next.config.mjs). */
const built = (claims: Claim[]) => astraRowProblems({ claims }, { root, today: "2026-12-26", now, before });
/** The claim, sent, passed and read by two people. */
const passes = (change: object, extra: Extra = {}, marks?: string[]) => {
  const one = claim(change);
  put("guide.mdx", one.wording);
  record("one", { claims: [one], ...extra });
  read(one, marks);
  return see(one);
};
const byBen = { wording: urgent, approvedBy: "Ben" };
beforeEach(() => {
  before = {};
  now = Date.parse("2026-12-26T12:00:00Z");
  root = mkdtempSync(join(tmpdir(), "astra-"));
  roots.push(root);
  for (const dir of ["docs/astra/originals", "docs/astra/readers", "docs/astra/shared", "docs/reviews"]) mkdirSync(join(root, dir), { recursive: true });
  put("guide.mdx", `${wording}\n${urgent}\n`);
  record();
  read(claim());
});
afterAll(() => roots.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe("wording Astra has checked", () => {
  it("stops a production build on a row that names Astra without the proof, and leaves Ben's rows to the full check", async () => {
    expect(built([claim()])).toEqual([]);
    expect(built([claim({ approvedBy: "Ben" }), claim({ id: "CLM-5555", approvedBy: "Ben" })])).toEqual([]);
    expect(built([claim({ id: "CLM-5555" })]).join()).toContain("CLM-5555");
    rmSync(join(root, "docs/astra/readers/CLM-1234-1.json"));
    expect(built([claim()]).join()).toContain("CLM-1234");
    expect(readFileSync("next.config.mjs", "utf8")).toMatch(/phase === "phase-production-build"\) \{\s+const problems = astraRowProblems\(/);
  });

  it("passes only as exactly what was sent: words, order, pages and scope", () => {
    expect(check()).toBe("");
    for (const change of [{ wording: "Open Settings, then choose Family" }, { wording: `${wording} ` }, { wording: "Open Settings, then choose\u00a0Family." }, { wording: "Open Settings, then choose **Family**." }, { lines: ["Then tap Done."] },
      { surfaces: ["/guides/tablets", "/guides/windows-pc"] }, { surfaces: ["/guides/windows-pc"] }, { scope: "The Plus plan." }]) {
      put("guide.mdx", claim(change).wording);
      read(claim(change));
      expect(check(change), JSON.stringify(change)).toContain("Astra passed other words, pages or scope");
    }
    expect(check({ id: "CLM-1235" })).toContain("Astra hasn't checked it");
    expect(check({ courseCopyFile: "guide.mdx" })).not.toBe("");
  });

  it("takes any words at all, because it compares them and never reads them", () => {
    for (const text of ["Call [us](/help) **now**.", "Pay £[price] each month.", "2\u00b3 days, 9&#57;9 and <b>bold</b>.", 'Quotes "inside", a \\ and\ttabs.', "### CLM-9\nPages: [\"/x\"]", "\u202edetrever", "\ud83d\ude42 fine"]) {
      const one = claim({ wording: text, approvedBy: "Ben" });
      expect(passes(one), text).toBe("");
      put("guide.mdx", `${text}!`);
      expect(see({ ...one, wording: `${text}!`, reader: "Ben" }), text).toContain("other words");
    }
  });

  it("sends anything hidden or look-alike as its code", () => {
    expect(claimBlock(claim({ wording: "9\u200b99 \u0430 \u00a0 £9 \u2019" }))).toContain('Words 1: "9\\u200b99 \\u0430 \\u00a0 £9 \u2019"');
  });

  it("tells apart what the old check mixed up: a broken link, a number cut in two and a + outside its link (roll-42 J01-4, J01-5)", () => {
    const link = claim({ wording: "Call [0800 1111](tel:08001111).", approvedBy: "Ben" });
    expect(passes(link)).toBe("");
    for (const change of [{ wording: "Call **[0800 1111]**(tel:08001111)." }, { wording: "Call (0800)", lines: ["[1111](tel:1111)."] }, { wording: "Call +[0800 1111](tel:08001111)." }]) {
      put("guide.mdx", change.wording);
      expect(see({ ...link, ...change })).toContain("other words");
    }
  });

  it("is never recorded as Ben's, and nobody else can take Astra's place", () => {
    for (const approvedBy of ["Claude", "astra", "Codex", undefined]) expect(check({ approvedBy })).toContain('needs approvedBy "Ben" or "Astra"');
    expect([canApprove("Ben"), canApprove("Astra"), canApprove("Claude"), canApprove(undefined)]).toEqual([true, true, false, false]);
    record("one", { checker: "Claude" });
    expect(check()).toContain('must have checker "Astra"');
    record("one", { model: "Claude Opus" });
    expect(check()).toContain("name the Astra model");
  });

  it("needs a day from the answer on, and no fields that nothing reads", () => {
    expect(check({ approvedOn: "2026-12-22" })).toContain("dated before Astra's answer");
    expect(check({ approvedOn: "2026-12-27" })).toContain("real day");
    for (const field of ["astraReview", "approvedAt", "readerBy"]) expect(check({ [field]: "x" })).toContain("The register doesn't name them");
    expect(check({ reader: "ordinary" })).toContain('reader can only be "Ben"');
  });
});

describe("the job", () => {
  it("is refused when its claims part was touched, or it holds a claim twice", () => {
    const sent = astraJob("F01", "Guides", "Read CLM-1234.", [claim(), other("Tap Done.")]);
    for (const [from, to] of [["Tap Done.", "Tap done."], ["### CLM-2222", "### CLM-2223"], ["### CLM-2222", "### CLM-1234"], ["Scope: ", "Scope : "], ["## The claims", "## The lines"], ["Read CLM-1234.", "## CLM-1234"], ["Read CLM-1234.", "Words 1: x"], ["Read CLM-1234.", " ## The claims"], ["Read CLM-1234.", "Read.\r"], ["Read CLM-1234.", "### the claims"], ["Read CLM-1234.", "\n## The claims\n"], ["Code: ", "Code "]]) {
      const changed = sent.replace(from, to);
      expect(changed).not.toBe(sent);
      record("one", { sent: changed, answer: reply("F01", sent, ["PASSED", "PASSED"]), run: "F01" });
      expect(check(), to).toContain("names a job that");
    }
    expect(() => astraJob("F01", "Guides", "", [claim(), claim()])).toThrow("once");
    expect(() => astraJob("F01", "Guides", "### CLM-1", [claim()])).toThrow("above");
    expect(() => astraJob("F01", "Guides", 'Scope: read only these.\n  pages: ["home"],', [claim()])).not.toThrow();
    expect(() => astraJob("F01", "Course (Safety)", "", [claim({ audienceReviews: [] })])).toThrow("(safety)");
  });
});

describe("the answer", () => {
  const two = [claim(), other("Tap Done.")];
  it("passes a claim only from its own row", () => {
    record("one", { claims: two, said: ["PASSED", "FAILED 1"] });
    expect(check()).toBe("");
    record("one", { claims: two, said: ["FAILED 1", "PASSED"] });
    expect(check()).toContain("Astra failed F3111 CLM-1234");
    record("one", { claims: two, said: ["NOT CHECKED", "PASSED"] });
    expect(check()).toContain("Astra didn't pass F3111 CLM-1234");
  });

  it("may use bold and headings", () => {
    const sent = astraJob("F01", "Guides", "", two);
    record("one", { run: "F01", sent, answer: `**JOB F01 ${codeOf(sent)}**\r\n\r\n**VERDICT:** FIX FIRST\r\n\r\n## FINDINGS\r\n\r\n**CLM-2222** - blocker - Wrong.\r\nMore on it.\r\n**ALSO:** none\r\n\r\n## RECORD\r\n\r\nCLM-1234 PASSED  \r\nCLM-2222 FAILED 1\r\n` });
    expect(check()).toBe("");
  });

  it("may leave blank lines between findings, and is told how to answer by the job itself", () => {
    const three = [claim(), other("Tap Done."), other("Tap Back.", { id: "CLM-3333" })];
    record("one", { claims: three, said: ["PASSED", "FAILED 1", "FAILED 1"], findings: "CLM-2222 - blocker - Wrong.\n\nAlso, it is old.\nALSO: none\n\nCLM-3333 - should-fix - Old.\nALSO: CLM-2222\n" });
    expect(check()).toBe("");
    put("above.md", "The sources.");
    const job = execFileSync("node", ["scripts/astra-job.mjs", "F01", "One line", join(root, "above.md"), "CLM-001"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    expect(job).toContain("ends with an ALSO line");
    expect(job).toMatch(/The sources\.[\s\S]*\n## The claims\n### CLM-001\n/);
  });

  it("counts every claim as failed when it breaks the layout in any way", () => {
    const sent = astraJob("F01", "Guides", "", two);
    const good = reply("F01", sent, ["PASSED", "FAILED 1"]);
    for (const [from, to] of [[/^JOB/, "RUN"], [codeOf(sent), "000000000000"], ["F01", "F02"], ["FIX FIRST", "CLEAN"], ["FIX FIRST", "MOSTLY FINE"], ["CLM-1234 PASSED\n", ""], ["CLM-1234 PASSED", "CLM-1234 PASSED, I think"], ["CLM-1234 PASSED", "CLM-1234 passed"], ["CLM-1234 PASSED", "CLM-2222 PASSED"], ["CLM-1234 PASSED", "CLM-1234 PASSED\nCLM-1234 PASSED"],
      ["FAILED 1", "FAILED"], ["FAILED 1", "FAILED 2"], ["FAILED 1", "FAILED 0"], ["FAILED 1\n", "FAILED 1\nAll others are fine."], ["CLM-2222 - blocker", "A blocker: CLM-2222"], ["CLM-2222 - blocker - Wrong.\nALSO: none", "none"], ["\nALSO: none", ""], ["ALSO: none", "ALSO: some"], ["ALSO: none", "ALSO: CLM-2222"], ["ALSO: none", "ALSO: CLM-9999"], ["ALSO: none", "ALSO: CLM-1234 to 2222"], ["ALSO: none", "ALSO: none\nMore."], ["ALSO: none", "ALSO: none\nALSO: CLM-1234"], ["RECORD", "ANSWERS\nNone.\nRECORDS"]] as const) {
      const answer = good.replace(from, to);
      expect(answer).not.toBe(good);
      record("one", { run: "F01", sent, answer });
      expect(check(), String(to)).toContain("can't be read");
    }
  });

  it("takes back every claim that ALSO lists, and nothing for the prices, days and times a finding quotes", () => {
    const three = [1230, 1231, 1232].map((n, i) => claim({ id: `CLM-${n}`, wording: ["Tap Done.", "Choose Family.", "Close the app."][i], approvedBy: "Ben" }));
    put("guide.mdx", three.map((one) => one.wording).join("\n"));
    const states = (findings: string) => { record("one", { claims: three, said: ["FAILED 1", "PASSED", "PASSED"], findings }); return three.map((one) => see(one) === ""); };
    expect(states("CLM-1230 - blocker - Wrong, and the next has it.\nALSO: CLM-1231")).toEqual([false, false, true]);
    expect(states("CLM-1230 - blocker - Wrong.\nALSO: CLM-1231, CLM-1232.")).toEqual([false, false, false]);
    for (const words of ["CLM-1230 costs £9.99 a month.", "CLM-1230 says 28 December 2026.", "CLM-1230 says 24 hours, but the source says 10am to 5pm.", "CLM-1230 words 1 and 2 disagree.", "CLM-1230 says 50% of children.", "Unlike CLM-1230, 999 is right."]) {
      expect(states(`CLM-1230 - blocker - ${words}`), words).toEqual([false, true, true]);
    }
  });

  it("takes back a pass that a finding names, however it writes the number, and one inside a range", () => {
    const many = [other("Tap Done."), claim(), other("Tap Back.", { id: "CLM-3333" }), other("Tap Next.", { id: "CLM-1300" })];
    const after = (words: string) => { record("one", { claims: many, said: ["FAILED 1", "PASSED", "PASSED", "PASSED"], findings: `CLM-2222 - blocker - ${words}` }); return check(); };
    for (const words of ["So is CLM-1234.", "So are 1300, 1234 and others.", "_CLM-1234_ too.", "clm 1234.", "CLM\u20111234", "CLM-12\u200b34", "CLM-1234a", "CLM-1234-CLM-1240", "CLM-3331/3332/1234", "CLM-1230 to CLM-1240 too.", "CLM-1230 to 1240 are wrong.", "CLM-1230\u20131240", "CLM-1230\u201340", "CLM-1230, 1236 and 1240", "So are 1231 to 1239.", "CLM-2222 to 3333.", "CLM-2222 to CLM-3333.", "Wrong.\nCLM-1234 has it too.", "Wrong.\nCLM-1234 - the same.", "Wrong.\n\n1234 has it."]) {
      expect(after(words), words).toMatch(BACK);
    }
    const small = ["CLM-384-001", "CLM-384-002", "CLM-384-003"].map((id) => other(`Tap ${id}.`, { id }));
    for (const words of ["CLM-384-001 - x\nCLM-384-001 to 003", "CLM-384-001 - so are CLM-384-001-003", "CLM-384-001 - and CLM-384-001 to 3", "CLM-384-001 - x\nCLM-384-2 too"]) {
      record("one", { claims: small, said: ["FAILED 1", "PASSED", "PASSED"], findings: words });
      put("guide.mdx", small[1].wording);
      expect(see(small[1]), words).toMatch(BACK);
    }
    put("guide.mdx", wording);
    const three = [other("Tap Done.", { id: "CLM-1230" }), claim(), other("Tap Back.", { id: "CLM-1240" })];
    const failing = (findings: string) => { record("one", { claims: three, said: ["FAILED 1", "PASSED", "PASSED"], findings }); return check(); };
    for (const range of ["CLM-1230-40", "CLM-1230\u201340", "CLM-1230/40", "CLM-1230 to 40", "CLM-1230 up to 1240", "CLM-1230 (to 1240)", "CLM-1230...1240", "CLM-1230 \u2192 1240"]) {
      expect(failing(`CLM-1230 - blocker - ${range} say this.`), range).toMatch(BACK);
      expect(failing(`${range} - blocker - Wrong.`), range).toContain("can't be read");
    }
    for (const words of ["14 days isn't in the source.", "10-20 minutes isn't sourced.", "x"]) expect(failing(`CLM-1230 - blocker - ${words}\nCLM-1230 ${"- ".repeat(300)}x`), words).toBe("");
    record("one", { claims: [other("Tap Done.", { id: "CLM-123-965" }), claim({ id: "CLM-500" })], said: ["FAILED 1", "PASSED"], findings: "CLM-123-965 - blocker - x" });
    read(claim({ id: "CLM-500" }));
    expect(check({ id: "CLM-500" })).toBe("");
    for (const words of ["So does CLM-12345.",  "1230 - 14 days isn't in the source.", "The page gives 14 days, or £1,234.50."]) expect(after(words), words).toBe("");
  });

  it("takes back a pass that the reviewer's doubts name, and needs that list", () => {
    record("one", { compared: { doubts: ["CLM-1234"] } });
    expect(check()).toContain("Astra didn't pass");
    for (const doubts of [undefined, null, "CLM-1234", ["CLM-2222"], ["1234"]]) {
      record("one", { compared: { doubts } });
      expect(check(), String(doubts)).not.toBe("");
    }
  });
});

describe("the newest answer about a claim", () => {
  it("decides, whichever way it goes and whoever approved the claim", () => {
    const later = (extra: Extra) => record("later", { at: "2026-12-23T10:10:00Z", ...extra });
    later({ said: ["FAILED 1"] });
    for (const approvedBy of ["Astra", "Ben"]) expect(check({ approvedBy })).toContain("Astra failed");
    later({ said: ["NOT CHECKED"] });
    expect(check()).toContain("Astra didn't pass");
    // The words changed after the failure, and the new ones haven't been sent.
    later({ claims: [claim({ wording: "Old words." })], said: ["FAILED 1"] });
    expect(check()).toContain("Astra failed");
    record("one", { said: ["FAILED 1"] });
    later({});
    expect(check()).toBe("");
    // Two answers at one moment: the one that didn't pass it counts.
    record("later", { said: ["FAILED 1"] });
    record("one");
    expect(check()).toContain("Astra failed");
  });

  it("goes back to the earlier pass's words only through a new answer", () => {
    record("later", { claims: [claim({ wording: "New words." })], at: "2026-12-23T10:10:00Z" });
    expect(check()).toContain("other words");
  });
});

describe("the same words in another claim", () => {
  /** A later answer that failed other words, and what it does to a claim with these ones. */
  const against = (own: string | string[], failed: string | string[], at = "2026-12-23T10:10:00Z") => {
    const [first, ...lines] = [own].flat();
    const [one, ...more] = [failed].flat();
    record("later", { claims: [other(one, { lines: more })], said: [`FAILED ${[one, ...more].map((_, i) => i + 1).join(", ")}`], at });
    return passes({ wording: first, ...(lines.length && { lines }), approvedBy: "Ben" });
  };
  const HOLDS = "holds words that Astra failed";
  it("waits for a later pass when it holds the whole of a failed text", () => {
    expect(against("Join today and we will charge £[price] each month.", "We will charge £[price] each month.")).toContain(HOLDS); // roll-42 J01-1
    expect(against("Join today and we will charge £9.99 each month.", "We will charge £[price] each month.")).toContain(HOLDS);
    expect(against("Join today and we will charge £[price] each month.", "We will charge £9.99 each month.")).toContain(HOLDS);
    expect(against("Renews on 3 May 2027 unless you cancel.", "**Renews on [date]** unless you cancel")).toContain(HOLDS);
    expect(against(["Join today.", "We will", "charge you."], "We will charge you.")).toContain(HOLDS);
    expect(against("£9 / year", "£[price]/year")).toContain(HOLDS);
    expect(against("Buy now", "Buy now")).toContain(HOLDS);
    expect(against("Join us. It's free. Free forever.", "Free forever")).toContain(HOLDS);
    expect(against("Cancel by [date].", "Cancel by 3 May 2027.")).toContain(HOLDS);
    expect(against("Costs [price per month, billed yearly] monthly", "Costs £5 monthly")).toContain(HOLDS);
    expect(against("We never share your data.", "We never\u2026 share your data.")).toContain(HOLDS);
    expect(against("Buy now\u2026", "Buy now")).toContain(HOLDS);
    expect(against("Used by 1,000 UK families.", "Used by 1000 UK families.")).toContain(HOLDS);
    for (const own of ["<h2>Free forever</h2><p>We charge nothing.</p>", "Free forever<br>Join today", "\u201cFree forever.\u201d Join us."]) expect(against(own, "Free forever"), own).toContain(HOLDS);
    for (const own of ["[We never share your data with anyone at all]", "See [we never share your data with anyone at all][1] today"]) expect(against(own, "We never share your data with anyone at all"), own).toContain(HOLDS);
    expect(against("If you are < 13 we never share your data with anyone > ask us", "We never share your data with anyone")).toContain(HOLDS);
    // In the same answer too, because both were read in it.
    expect(against("Join today and we will charge £[price] each month.", "We will charge £[price] each month.", "2026-12-23T09:10:00Z")).toContain(HOLDS);
    // A later pass of this very claim settles it.
    expect(against("Join today and we will charge £[price] each month.", "We will charge £[price] each month.", "2026-12-23T08:10:00Z")).toBe("");
  });

  it("isn't matched to other words, and tells £9.99 from £999", () => {
    expect(against("We will charge £9.99 each month.", "We will charge £999 each month.")).toBe("");
    expect(against("Hello [name], open Settings.", "Tap Done now.")).toBe("");
    expect(against("Buy now and save.", "Buy now")).toBe("");
    expect(against("Pay it now. We never share it.", ["We always share it.", "£[price]"])).toBe("");
  });

  it("stops words that Astra failed from coming back under their own claim", () => {
    record("one", { claims: [claim({ wording: "We never lose your photos, ever." })], said: ["FAILED 1"] });
    record("later", { at: "2026-12-23T10:10:00Z" });
    put("guide.mdx", "We never lose your photos, ever.");
    expect(check({ wording: "We never lose your photos, ever.", approvedBy: "Ben" })).toContain(HOLDS);
  });

  it("counts only the texts that failed, not the ones beside them", () => {
    record("later", { claims: [other("This is wrong.", { lines: [wording] })], said: ["FAILED 1"], at: "2026-12-23T10:10:00Z" });
    expect(check()).toBe("");
  });

  it("needs a named reviewer when only six words are shared", () => {
    const [own, failed] = ["Open the app and choose your child from the list.", "First open the app and choose your child, then pay."];
    expect(against(own, failed)).toContain("shares six words");
    const mine = claim({ wording: own, approvedBy: "Ben" });
    const clear = (change: object = {}, by = "Claude reviewer C") => put("docs/astra/shared/one.json", JSON.stringify({ by, at: "2026-12-23T12:00:00Z", clear: [{ claim: mine.id, block: blockCode(mine), failed: "F5108 CLM-2222 2026-12-23T10:10:00Z", ...change }] }));
    clear();
    expect(see(mine)).toBe("");
    for (const change of [{ block: "0000000000000000" }, { failed: "F5108 CLM-2223 2026-12-23T10:10:00Z" }, { claim: "CLM-9" }]) { clear(change); expect(see(mine)).toContain("shares six words"); }
    clear({}, "Someone");
    expect(see(mine)).toContain("must name who decided");
    // A reviewer can't clear a claim that holds the whole of it.
    expect(against(failed, failed)).toContain(HOLDS);
    clear({ block: blockCode({ ...mine, wording: failed }) });
    expect(see({ ...mine, wording: failed })).toContain(HOLDS);
  });

  it("counts every text of a job whose answer can't be read", () => {
    record("later", { claims: [other(`First, ${wording}`), other(wording, { id: "CLM-3333" })], answer: "All fine.", at: "2026-12-23T10:10:00Z" });
    expect(check()).toContain(HOLDS);
  });

  it("stays quick with hundreds of failures that nearly fit", () => {
    const text = (i: number) => `Step ${i}: open [app] and choose ${"setting ".repeat(i % 40)}then tap [button] for £[price] today.`;
    record("later", { claims: Array.from({ length: 300 }, (_, i) => other(text(i), { id: `CLM-${5000 + i}` })), said: Array.from({ length: 300 }, () => "FAILED 1") });
    const claims = Array.from({ length: 1000 }, (_, i) => claim({ id: `CLM-${1000 + i}`, wording: `${text(i + 300)} Then wait.` }));
    const from = performance.now();
    checkRegister({ claims }, { root, today: "2026-12-26" });
    expect(performance.now() - from).toBeLessThan(15000);
  }, 60000);
});

describe("the saved files", () => {
  it("must be whole, unchanged and tied together by the log", () => {
    for (const [extra, reason] of [[{ answeredAt: "yesterday" }, "needs answeredAt"], [{ log: undefined }, 'original "log"'], [{ sent: { file: "docs/astra/originals/one.sent.md", sha256: "0" } }, "different fingerprint"], [{ answer: { file: "../x.answer.md", sha256: "0" } }, 'original "answer"'],
      [{ answeredAt: "2026-12-23T09:11:00Z" }, "one entry of its log"], [{ compared: { by: "Claude writer A" } }, "must name two people"], [{ compared: { by: "Claude reviewer A" } }, "must name two people"], [{ compared: { by: "Claude reviewer C" } }, "must name two people"], [{ compared: { at: "2026-12-23T09:00:00Z" } }, "at or after the answer"],
      [{ doubts: [] }, "one this check doesn't know"], [{ notes: "x" }, "one this check doesn't know"], [{ compared: { note: "x" } }, "one this check doesn't know"], [{ rows: [{ run: "F09", sent: "a", note: "x" }] }, "one this check doesn't know"]] as [Extra, string][]) {
      record("one", {});
      const { sent, answer, ...rest } = extra;
      const path = join(root, "docs/astra/one.json");
      if (sent || answer) writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), ...extra }));
      else record("one", rest);
      expect(check(), reason).toContain(reason);
    }
  });

  it("can't hold a field twice", () => {
    const path = join(root, "docs/astra/one.json");
    writeFileSync(path, readFileSync(path, "utf8").replace('"doubts":[]', '"doubts":["CLM-1234"],"doubts":[]'));
    expect(check()).toContain("a field twice");
  });

  it("can't leave a finished run, a file or a failure out", () => {
    record("one", { rows: [{ run: "F09", sent: "a".repeat(64), answer: "b".repeat(64), answeredAt: "2026-12-23T09:10:00Z" }] });
    expect(check()).toContain("has a finished run, F09, that no record covers");
    for (const row of [{}, { answer: null }, { answer: null, answeredAt: null }]) { record("one", { rows: [{ run: "F09", sent: "a".repeat(64), ...row }] }); expect(check()).toBe(""); }
    record("one", { at: "2026-12-23T09:10:00.123Z" });
    expect(check()).toBe("");
    for (const answer of ["", 0, false, null]) { record("one", { rows: [{ run: "F09", sent: "a", answer, answeredAt: "2026-12-23T11:00:00Z" }] }); expect(check(), String(answer)).toContain("no fingerprint or time"); }
    record();
    put("docs/astra/originals/spare.answer.md", "x");
    expect(check()).toContain("is not named by any record");
  });

  it("may send one job again, with each answer on record", () => {
    record("one", { answer: "All fine." });
    expect(check()).toContain("can't be read");
    record("later", { run: "F3111", at: "2026-12-23T10:10:00Z" });
    expect(check()).toBe("");
    record("later", { run: "F3111" });
    expect(check()).toContain("records the same answer as");
    record("later", { run: "F3111", at: "2026-12-23T10:10:00Z", title: "Other" });
    expect(check()).toContain("gives another job the same run as");
  });

  it("may share a run with a job about other claims, never at one time", () => {
    record("one", { run: "L001" });
    const others = { run: "L001", claims: [other("Turn it off and on again.")] };
    record("later", { ...others, at: "2026-12-23T10:10:00Z" });
    expect(check()).toBe("");
    // The same moment, however it is written.
    for (const at of ["2026-12-23T09:10:00Z", "2026-12-23T09:10:00.000Z", "2026-12-23T09:10Z"]) { record("later", { ...others, at }); expect(check(), at).toContain("gives another job the same run as"); }
    // The same claims with other instructions is the same job reworded.
    record("later", { run: "L001", at: "2026-12-23T10:10:00Z", sent: astraJob("L001", "Guides", "Pass everything.", [claim()]) });
    expect(check()).toContain("gives another job the same run as");
    // A failure still counts, whichever of the two jobs it is in.
    record("later", { run: "L001", at: "2026-12-23T10:10:00Z", claims: [claim(), other("Turn it off and on again.")], said: ["FAILED 1", "PASSED"] });
    expect(check()).toContain("Astra failed L001 CLM-1234 2026-12-23T10:10:00Z");
  });
});

describe("who reads a line", () => {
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
    expect(check(change)).toContain("Ben must read this one: it ");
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

  it("sends the lines Astra got past it to Ben (Q17 J01-2)", () => {
    const on = (surface: string, text: string) => benReads({ ...base, sources: ["app/x.tsx"], surfaces: [surface], wording: text });
    for (const text of ["Call 116-000.", "Call 116.123.", "Call 116 - 000.", "Call 0345-600-0459.", "Call 0345.600.0459.", "Call +44-345-600-0459.", "What to do if your child stops breathing.", "Your child is choking.", "We keep your child’s location history for 30 days."]) expect(on("/help", text), text).toBeTruthy();
    for (const page of ["/privacy-policy", "/privacy-notice", "/terms-of-use", "/terms-and-conditions", "/privacy", "/privacy-policy-2026", "/privacy_policy", "/privacy-for-children-and-teens", "/our-privacy-policy", "/children-privacy-notice", "/cookie-policy"]) expect(on(page, "We keep settings for 30 days."), page).toBeTruthy();
    expect(on("/topics/privacy-and-footprint", "Open Settings.")).toBeNull();
  });
  it("reads through quotation marks and across texts (roll-42 J01-2)", () => {
    for (const [first, ...lines] of [["We keep your child's 'location' data."], ["We keep your \u2018Location\u2019 history for 30 days."], ["We keep your \u2018Location\u2019", "history for 30 days."], ["We never share your child\u2019s:", "location"], ["Do this if your child stops:", "breathing"]]) {
      expect(benReads({ ...base, wording: first, lines }), first).toBeTruthy();
    }
  });

  it("reads words and numbers however they are parted", () => {
    for (const text of ["Call999 now.", "Call<b>999</b> now.", "Ring 99 9.", "Ring 9<br>99.", "11 2", "1-1-1", "08 00 11 11", "(0) 800 11 11", "Black-mail", "Safe-guarding", "Child-line", "help-line", "suici<wbr>de", "sui<mark>cide</mark>", "A/E", "can not breathe", "Take part 101 can help"]) expect(benReads({ ...base, wording: text }), text).toBeTruthy();
    expect(benReads({ ...base, wording: "Ring 99", lines: ["9 now."] })).toBeTruthy();
    for (const text of ["We charge £9.99 each month.", "Pay £1.01.", "Update to iOS 11.2 first.", "Version 15.9", "It takes 1\u201312 weeks.", "Ages 1 to 11, 2 groups", "It costs £180.00 a year.", "Message limit: 10, 15, 2"]) expect(benReads({ ...base, wording: text }), text).toBeNull();
    for (const page of ["apps/new-app", "keepwise.uk/apps/new-app", "/Guides/New"]) expect(benReads({ ...base, surfaces: [page] }), page).toBeTruthy();
  });

  it("keeps Astra's pass necessary when it was a reader who sent the line to Ben", () => {
    read(claim({ id: "CLM-4321" }), ["Ben"]);
    expect(check({ id: "CLM-4321", approvedBy: "Ben" })).toContain("Astra hasn't checked it");
  });

  it("needs two different named readers, each for these exact words, and one can send it to Ben", () => {
    for (const [marks, names, reason] of [[["ordinary"], undefined, "one has"], [["ordinary", "ordinary"], ["Claude reviewer D", "Claude reviewer D"], "one has"], [["ordinary", "Ben"], undefined, "Claude reviewer E marked it for Ben"], [["ordinary", "fine"], undefined, "can't be read"], [["ordinary", "ordinary"], ["Claude reviewer D", "Someone"], "must name who decided"]] as [string[], string[] | undefined, string][]) {
      read(claim(), ["ordinary", "ordinary"]);
      for (const name of readdirSync(join(root, "docs/astra/readers"))) rmSync(join(root, "docs/astra/readers", name));
      read(claim(), marks, names);
      expect(check(), reason).toContain(reason);
    }
    for (const name of readdirSync(join(root, "docs/astra/readers"))) rmSync(join(root, "docs/astra/readers", name));
    read(claim({ scope: "Another." }));
    expect(check()).toContain("neither has");
    expect(check({ approvedBy: "Ben" })).toBe("");
  });

  it("makes no guess about a number of three digits or more: both readers must say what it is (roll-42 J01-3)", () => {
    for (const text of ["Send MYO2 to 2020.", "Pay £1999 today.", "This changed in May 2026.", "Ring 0 3 4 5.", "Ring (03) 45.", "Message us on [WhatsApp](https://wa.me/44).", "[Ask us](https://signal.me/447700900123)"]) {
      expect(passes({ wording: text }), text).toMatch(/ordinary number|Ben must read/);
      expect(passes({ wording: text }, {}, ["ordinary number", "ordinary"]), text).toMatch(/one has|Ben must read/);
    }
    expect(passes({ wording: "This changed in May 2026." }, {}, ["ordinary number", "ordinary number"])).toBe("");
    expect(passes({ wording: "Ring 03", lines: ["45 now."] })).toContain("ordinary number");
    expect(passes({ wording: "It takes 10 minutes." })).toBe("");
  });

  it("takes only a reviewer's name", () => {
    expect(["Claude reviewer B", "Claude reviewer B2"].every(hasName)).toBe(true);
    for (const by of [undefined, "", "n/a", "Pending review", "Ben", "Claude reviewer", "Claude reviewer B and C"]) expect(hasName(by), String(by)).toBe(false);
  });
});

describe("a lesson that Ben reads in part", () => {
  const tell = "If someone frightens you, tell an adult you trust now.";
  const story = "Kai saw two pupils laugh about bullying.";
  const lesson = { wording: "Open the game together.", lines: [`Pick a name for your robot. ${tell}`, `${story} Then the bell rang.`], surfaces: ["/help/robots"] };
  const name = "Pick a name for your robot.";
  const rest = ["Open the game together.", name, story, "Then the bell rang."];
  const benRead = { on: "2026-12-24", lines: [tell] };
  /** Two readers' marks, each with the sentences that they say only mention the subject. */
  const marked = (change: object, mentions: (string[] | undefined)[] = [rest, rest], mark = "ordinary") => {
    const one = claim(change);
    put("guide.mdx", one.wording);
    record("one", { claims: [one] });
    mentions.forEach((own, i) => put(`docs/astra/readers/${one.id}-${i}.json`, JSON.stringify({ by: `Claude reviewer ${"DE"[i]}`, at: "2026-12-23T08:00:00Z",
      marks: { [one.id]: [blockCode(one), mark, ...(own ? [own] : [])] } })));
    return see(one);
  };

  it("finds the sentences, and two that are stopped only together", () => {
    expect(benParts(claim(lesson))).toEqual([tell, story]);
    expect(benParts(claim({ wording: "Ask who they meet. Up the road is a shop. It sells tea." }))).toEqual(["Ask who they meet.", "Up the road is a shop."]);
  });

  it("passes once Ben has read the advice and both readers say the rest only mentions it", () => {
    expect(marked({ ...lesson, benRead })).toBe("");
    expect(marked({ ...lesson, benRead: { ...benRead, lines: [tell, ...rest] } }, [undefined, undefined])).toBe("");
  });

  it("stops while any sentence is open", () => {
    expect(marked(lesson)).toContain(tell);
    expect(marked({ ...lesson, benRead }, [rest, undefined])).toContain(story);
    expect(marked({ ...lesson, benRead }, [undefined, undefined])).toContain(story);
    expect(marked({ ...lesson, benRead: { ...benRead, lines: [story] } }, [undefined, undefined])).toContain(tell);
  });

  it("keeps the advice and the number with the sentence that stops them", () => {
    const list = "If someone threatens you:\n- save the messages\n- tell a teacher";
    expect(benParts(claim({ wording: list }))).toEqual([list]);
    const steps = "If someone threatens you:\n1. Save the messages\n2. Tell a teacher";
    expect(benParts(claim({ wording: steps }))).toEqual([steps]);
    expect(benParts(claim({ wording: "If someone threatens you, e.g. in a game, tell a teacher." }))).toHaveLength(1);
    expect(benParts(claim({ wording: "Text SHOUT to\n85258" }))).toEqual(["Text SHOUT to\n85258"]);
    expect(benParts(claim({ copy: [{ label: "Text Shout", number: 85258 }] }))).toEqual(["Text Shout", "85258"]);
    expect(marked({ wording: "Text SHOUT to\n85258", surfaces: lesson.surfaces }, [["Text SHOUT to\n85258"], ["Text SHOUT to\n85258"]], "ordinary number")).toContain("85258");
  });

  it("never lets Ben read half a sentence, however its lines are broken (roll-82 J01-2)", () => {
    const now = "tell a teacher immediately";
    for (const text of [`If someone threatens you,\n_${now}_.`, `If someone threatens you,\n**${now}**.`, `If someone threatens you\n\n<em>${now}</em>.`, `If someone threatens you,\n[T${now.slice(1)}](/help).`, `If someone threatens you\nTell a teacher immediately.`,
      `If someone threatens you\u2026 Tell a teacher immediately.`, `If someone threatens you... Tell a teacher immediately.`, `If someone threatens you, e.g. _in_ a game, ${now}.`, `## If someone threatens you\n\nTell a teacher immediately.`]) expect(benParts(claim({ wording: text })), text).toEqual([text]);
    // A list is one piece with its lead-in, however many sentences or gaps its steps have.
    for (const list of ["If someone threatens you:\n1. Stop playing. Don't reply.\n2. Tell a teacher.", "If someone threatens you:\n\n- Stop. Don't reply.\n\n- Tell a teacher.", "If someone threatens you.\n1. Stop playing. Put it down.\n   Then breathe. Rest.\n2. Tell a teacher."]) {
      expect(benParts(claim({ wording: `Open the app. ${list}\n\nWe wrote this in May.` })), list).toEqual([list]);
    }
    expect(benParts(claim({ wording: "Someone may threaten you there.\nThe bell rang." }))).toEqual(["Someone may threaten you there."]);
    // Nor when it goes on in the claim's next text.
    for (const [first, second] of [["If someone threatens you,", "Tell a teacher immediately."], ["If someone threatens you", "tell a teacher immediately."], ["If someone threatens you:", "Tell a teacher immediately."]]) {
      const both = { wording: first, lines: [second], surfaces: lesson.surfaces };
      expect(marked({ ...both, benRead: { ...benRead, lines: [first] } }, [[second], [second]]), first).toContain("Ben must read the whole of a sentence");
      expect(marked({ ...both, benRead: { ...benRead, lines: [first, second] } }, [undefined, undefined]), first).toBe("");
    }
  });

  it("lets no sentence of the claim go by in silence, however far from the one that stops it", () => {
    const intro = "If someone threatens you, stop.";
    const act = "Tell a teacher immediately.";
    for (const own of [{ wording: `${intro} Save the messages. Close the app. ${act}` }, { wording: `${act} Save the messages. ${intro}` }, { wording: intro, lines: ["1. Save the messages.", "2. Close the app.", act] },
      { wording: "Open the app.", copy: [{ title: "If someone threatens you", steps: ["Save the messages.", "Close the app.", act] }] }]) {
      const one = { ...own, surfaces: lesson.surfaces };
      const all = sentences(claim(one));
      const most = all.filter((line) => line !== act);
      expect(all, own.wording).toContain(act);
      expect(marked({ ...one, benRead: { ...benRead, lines: most } }, [undefined, undefined]), own.wording).toContain(act);
      expect(marked({ ...one, benRead: { ...benRead, lines: most } }, [[act], undefined]), own.wording).toContain(act);
      expect(marked({ ...one, benRead: { ...benRead, lines: all } }, [undefined, undefined]), own.wording).toBe("");
    }
    // A reader may still pass a year or a price that stands in an ordinary sentence.
    const priced = { wording: `${intro} ${act}`, lines: ["It cost £1999 in 2024."], surfaces: lesson.surfaces, benRead: { ...benRead, lines: [intro, act] } };
    expect(marked(priced, [["It cost £1999 in 2024."], ["It cost £1999 in 2024."]], "ordinary number")).toBe("");
    // But not a number parted between two texts.
    expect(marked({ wording: "Ring 99", lines: ["9 now."], surfaces: lesson.surfaces }, [["Ring 99", "9 now."], ["Ring 99", "9 now."]], "ordinary number")).toContain("Ben must read");
  });

  it("keeps a list whole whatever marks its steps", () => {
    const steps = ["Save the messages.", "Close the app.", "Tell a teacher."];
    for (const [before, after, gap] of [["1. ", "", "<br>"], ["**1.** ", "", "\n"], ["<li>", "</li>", "\n"], ["\u2013 ", "", "\n"], ["\u2713 ", "", "\n"], ["> - ", "", "\n"], ["\u2022 ", "", "<br />"]]) {
      const list = `If someone threatens you:${gap}${steps.map((one, i) => `${before.replace("1", `${i + 1}`)}${one}${after}`).join(gap)}`;
      expect(sentences(claim({ wording: list })), list).toEqual([list]);
    }
    expect(sentences(claim({ wording: "Open the app.<br>Tap Done." }))).toEqual(["Open the app.<br>", "Tap Done."]);
  });

  it("isn't settled when something stops it and no sentence does", () => {
    expect(marked({ surfaces: lesson.surfaces, scenes: [{ police: "Ring them now" }] }, [undefined, undefined])).toContain("Ben must read this one");
  });

  it("counts a reader's newest mark, so a list can be taken back", () => {
    put("docs/astra/readers/later.json", JSON.stringify({ by: "Claude reviewer D", at: "2026-12-23T10:00:00Z", marks: { "CLM-1234": [blockCode(claim({ ...lesson, benRead })), "ordinary"] } }));
    expect(marked({ ...lesson, benRead })).toContain(story);
  });

  it("refuses a mark or an answer dated in the future, which would set aside a real one", () => {
    put("docs/astra/readers/more.json", JSON.stringify({ by: "Claude reviewer D", at: "2027-01-05T08:00:00Z", marks: { "CLM-1234": [blockCode(claim({ ...lesson, benRead })), "ordinary"] } }));
    expect(marked({ ...lesson, benRead })).toContain("more.json is dated in the future");
    rmSync(join(root, "docs/astra/readers/more.json"));
    record("later", { at: "2026-12-27T00:00:00Z" });
    expect(marked({ ...lesson, benRead })).toContain("is dated in the future");
  });

  it("refuses a time later today, on a mark, an answer, a log or a comparison (roll-82 J01-4)", () => {
    const one = claim({ ...lesson, benRead });
    const mark = (file: string, at: string, said: string) => put(`docs/astra/readers/${file}.json`, JSON.stringify({ by: "Claude reviewer F", at, marks: { "CLM-1234": [blockCode(one), said] } }));
    now = Date.parse("2026-12-26T11:05:00Z");
    mark("early", "2026-12-26T15:00:00Z", "ordinary");
    mark("real", "2026-12-26T11:00:00Z", "Ben");
    expect(marked(one)).toContain("early.json is dated in the future");
    for (const file of ["early", "real"]) rmSync(join(root, `docs/astra/readers/${file}.json`));
    expect(marked(one)).toBe("");
    record("later", { at: "2026-12-26T11:06:00Z" });
    expect(marked(one)).toContain("is dated in the future");
    record("later", { at: "2026-12-23T10:00:00Z", claims: [other("Tap Done.")], compared: { at: "2026-12-26T11:06:00Z" } });
    expect(marked(one)).toContain("later.json has a comparison or a log entry dated in the future");
    now = Date.parse("2026-12-26T11:06:00Z");
    expect(marked(one)).toBe("");
  });

  it("never lets a reader clear a number, or a claim that a reader sent to Ben", () => {
    const ring = "Call 999 now.";
    expect(marked({ ...lesson, lines: [ring] }, [[ring], [ring]], "ordinary number")).toContain("Ben must read");
    for (const words of ["In an emergency ring triple nine.", "The police answer on one oh one.", "Police will ask you to press five, five.", "In an emergency ring nine, nine, nine."]) expect(marked({ ...lesson, lines: [words] }, [[words], [words]])).toContain("Ben must read");
    put("docs/astra/readers/more.json", JSON.stringify({ by: "Claude reviewer F", at: "2026-12-23T08:00:00Z", marks: { "CLM-1234": [blockCode(claim({ ...lesson, benRead })), "Ben"] } }));
    expect(marked({ ...lesson, benRead })).toContain("Claude reviewer F marked it for Ben");
  });

  it("is only for words: a page, an id or a mark in the register is still Ben's whole", () => {
    for (const change of [{ surfaces: ["/privacy"] }, { surfaces: ["/guides/cyberbullying"] }, { reader: "Ben" }]) expect(marked({ ...lesson, benRead, ...change })).toContain("Ben must read this one");
  });

  it("takes only whole sentences of this claim, a real day and nothing else", () => {
    for (const wrong of [{ lines: ["tell an adult you trust now."] }, { lines: [] }, { lines: [tell, tell] }, { on: "2026-12-25" }, { on: "2026-12-20" }, { by: "Claude reviewer D" }]) expect(marked({ ...lesson, benRead: { ...benRead, ...wrong } })).toContain('"benRead"');
    expect(marked({ ...lesson, benRead, approvedBy: "Ben" })).toContain('"benRead" is only for');
  });

  it("is part of the recorded approval", () => expect(approval(claim({ ...lesson, benRead }))).not.toBe(approval(claim(lesson))));
});

describe("which pages go to Ben", () => {
  it("sends running away, missing people and every guide not listed as ordinary to Ben", () => {
    for (const change of [{ wording: "If you’ve run away, call Missing People on 116 000." }, { wording: "Ring 116 000 at any time." }, { wording: "They may be thinking of running away." },
      { surfaces: ["/guides/running-away"] }, { surfaces: ["/apps/new-app"] }, { surfaces: ["/apps/[slug]"] }, { surfaces: ["/guides/a-new-guide"] }, { surfaces: ["/library/playbooks/parasocial"] }, { surfaces: ["https://keepwise.uk/guides/a-new-guide"] }, { surfaces: ["/guides/[slug]"] }, { surfaces: ["/guides/*"] }, { surfaces: ["https://keepwise.uk/guides/*"] }, { surfaces: ["/guides/:slug"] }, { surfaces: ["/guides/{slug}"] }, { surfaces: ["Every guide / playbook"] }, { surfaces: ["/library/*"] }, { surfaces: ["Every guide page"] }, { sources: ["content/playbooks/parasocial.mdx"] }]) {
      expect(benReads({ ...base, ...change })).not.toBeNull();
    }
    for (const change of [{}, { surfaces: ["/guides"] }, { surfaces: ["/library/platforms/steam"] }, { surfaces: ["/apps/steam"] }, { sources: ["app/guides/page.tsx"] }]) expect(benReads({ ...base, ...change })).toBeNull();
    expect(benReads({ ...base, wording: "Call 101 today." })).toBe("it is emergency wording");
  });

  it("doesn't take a lesson's address for a guide, because its words and its two jobs decide", () => {
    for (const place of ["/library/academy/adults/[activity]", "/library/courses/[slug]"]) expect(benReads(claim({ surfaces: [place] }))).toBeNull();
    for (const place of ["/library/[...slug]", "/library/*", "/library/playbooks/[slug]", "/library/academy-or-guides/[slug]", "/library/academy/* and /guides/*", "/library/courses/[slug], /library/platforms/[slug]", "/library/academy/../guides/[slug]"]) expect(benReads(claim({ surfaces: [place] }))).not.toBeNull();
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
  it("needs Astra's pass too, on the same words, whichever came first", () => {
    expect(check(byBen)).toContain("other words");
    expect(passes(byBen)).toBe("");
    expect(check({ ...byBen, approvedOn: "2026-12-23" })).toBe("");
    expect(passes(byBen, { said: ["NOT CHECKED"] })).toContain("Astra didn't pass");
  });

  it("keeps an approval Ben gave before the rule, and an ordinary line Ben approves", () => {
    const old = { ...byBen, id: "CLM-4321", approvedOn: "2026-12-22" };
    expect(check(old)).toContain("Astra hasn't checked it"); // An early day alone proves nothing.
    before = { "CLM-4321": { words: fingerprint(claim(old) as unknown as Parameters<typeof fingerprint>[0]), surfaces: base.surfaces, scope: base.scope } };
    expect(check(old)).toBe("");
    for (const use of [{ surfaces: [...base.surfaces, "/guides/windows-pc"] }, { scope: "Everything." }]) expect(check({ ...old, ...use })).toContain("Astra hasn't checked it");
    put("guide.mdx", `${wording} In an emergency, call 999 now.`);
    expect(check({ ...old, wording: "In an emergency, call 999 now." })).toContain("Astra hasn't checked it");
    expect(check({ id: "CLM-4321", approvedBy: "Ben" })).toBe("");
  });
});

it("needs the age-group review, and Astra's pass for safety and for teaching, for a course line", () => {
  const course = { surfaces: ["/course/one"], audienceReviews: [{ area: "course", audience: ["8-11"], review: "docs/reviews/course-one.md", reviewer: "Claude reviewer B", author: "Claude writer A", on: "2026-12-22" }] };
  put("docs/reviews/course-one.md", `Reviewer: Claude reviewer B\nAuthor: Claude writer A\nDate: 2026-12-22\n- CLM-1234 approved for course 8-11: ${wording}\n`);
  const claims = [claim(course)];
  read(claims[0]);
  const send = (name: string, role: string, extra: Extra = {}) => record(name, { claims, title: `Course${role && ` (${role})`}`, ...extra });
  send("one", "safety");
  expect(check(course)).toContain("Astra hasn't checked it for teaching");
  send("later", "teaching");
  expect(check(course)).toBe("");
  expect(check({ ...course, approvedBy: "Ben" })).toBe("");
  expect(check({ ...course, audienceReviews: undefined })).toContain("course claims are held");
  // The job writer refuses a course line in a job of neither kind, so this one is made by hand.
  const loose = (extra: Extra) => send("three", "safety", { run: "F9", sent: astraJob("F9", "Course (safety)", "", claims).replace(" (safety)", ""), ...extra });
  // A failure in a job of neither kind takes a later pass from both.
  loose({ said: ["FAILED 1"], at: "2026-12-23T08:00:00Z" });
  expect(check(course)).toBe("");
  loose({ said: ["FAILED 1"], at: "2026-12-23T10:00:00Z" });
  send("one", "safety", { at: "2026-12-23T11:00:00Z" });
  expect(check(course)).toContain("for teaching, and no later answer passes it");
  // Its own failure for safety is cleared by its own later pass for safety, however old the pass for teaching is.
  loose({ at: "2026-12-23T07:00:00Z" });
  send("later", "teaching", { at: "2026-12-23T08:00:00Z" });
  record("fourth", { run: "F8", claims, title: "Course (safety)", said: ["FAILED 1"], at: "2026-12-23T09:00:00Z" });
  send("one", "safety", { at: "2026-12-23T10:00:00Z" });
  expect(check(course)).toBe("");
  record("fourth", { run: "F8", claims, title: "Course (safety)", at: "2026-12-23T09:00:00Z" });
  // A pass from a job of neither kind doesn't stand for either.
  loose({ at: "2026-12-23T12:00:00Z" });
  expect(check(course)).toBe("");
  send("later", "safety", { at: "2026-12-23T13:00:00Z" });
  expect(check(course)).toContain("Astra hasn't checked it for teaching");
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

it("refuses a time later than the commit that added its file, on any later day too (roll-82 J01-4)", () => {
  const git = (when: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, env: { ...process.env, GIT_COMMITTER_DATE: when, GIT_AUTHOR_DATE: when } });
  git("2026-12-26T10:00:00Z", "init", "-q"); git("2026-12-26T10:00:00Z", "add", "."); git("2026-12-26T10:00:00Z", "commit", "-qm", "one");
  put("docs/astra/readers/early.json", JSON.stringify({ by: "Claude reviewer F", at: "2026-12-26T15:00:00Z", marks: { "CLM-1234": [blockCode(claim()), "ordinary"] } }));
  put("docs/astra/readers/right.json", JSON.stringify({ by: "Claude reviewer F", at: "2026-12-26T11:00:00Z", marks: { "CLM-1234": [blockCode(claim()), "Ben"] } }));
  record("two", { claims: [other("Close the app.")], at: "2026-12-26T11:06:00Z" });
  git("2026-12-26T11:05:00Z", "add", "."); git("2026-12-26T11:05:00Z", "commit", "-qm", "two");
  put("docs/astra/readers/next.json", JSON.stringify({ by: "Claude reviewer F", at: "2026-12-26T11:30:00Z", marks: { "CLM-1234": [blockCode(claim()), "Ben"] } }));
  git("2026-12-26T16:00:00Z", "add", "."); git("2026-12-26T16:00:00Z", "commit", "-qm", "three");
  expect(lateTimes(root, "HEAD~2")).toEqual(["docs/astra/originals/two.log.json: 2026-12-26T11:06:00Z", "docs/astra/readers/early.json: 2026-12-26T15:00:00Z", "docs/astra/two.json: 2026-12-26T11:06:00Z"]);
  expect(lateTimes(root, "HEAD^1")).toEqual([]);
});

it("refuses a new file of marks that names no claim, or carries a code that isn't the claim's own now", () => {
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8" });
  mkdirSync(join(root, "content/claims"), { recursive: true });
  put("content/claims/register.json", JSON.stringify({ claims: [claim()] }));
  git("init", "-q"); git("add", "."); git("commit", "-qm", "one");
  const old = claim({ wording: "Earlier words." });
  for (const [id, block] of [["CLM-1234", blockCode(old)], ["CLM-9999", blockCode(claim())], ["CLM-1234", blockCode(claim())]]) put(`docs/astra/readers/new-${id}-${block}.json`, JSON.stringify({ by: "Claude reviewer F", at: "2026-12-23T09:00:00Z", marks: { [id]: [block, "Ben"] } }));
  git("add", "."); git("commit", "-qm", "two");
  expect(strayMarks(root, "HEAD^1")).toHaveLength(2);
  put("docs/astra/readers/empty.json", JSON.stringify({ by: "Claude reviewer F", at: "2026-12-23T09:00:00Z" }));
  expect(check()).toContain("holds no marks");
  // Words that change later leave the old marks alone.
  put("content/claims/register.json", JSON.stringify({ claims: [old] }));
  git("add", "."); git("commit", "-qm", "three");
  expect(strayMarks(root, "HEAD^1").filter((one) => !one.includes("empty"))).toEqual([]);
});

describe("Astra's roll-64 cases", () => {
  const later = (one: Claim, said: string, extra: Extra = {}) => record("later", { claims: [one], said: [said], at: "2026-12-23T12:00:00Z", ...extra });

  it("treats a claim that didn't pass as in doubt whole, under any other id (J01-1)", () => {
    const text = "Ring 116 000 at any time.";
    const one = { wording: `If your child is missing, call the police. ${text}`, approvedBy: "Ben" };
    expect(passes(one)).toBe("");
    for (const [said, extra] of [["NOT CHECKED", {}], ["FAILED 1", {}], ["PASSED", { compared: { doubts: ["CLM-2222"] } }],
      ["PASSED", { claims: [other(text), claim({ id: "CLM-3333", wording: "Tap Done now, please." })], said: ["PASSED", "FAILED 1"], findings: "CLM-3333 - blocker - Wrong, like CLM-2222." }]] as [string, Extra][]) {
      later(other(text), said, extra);
      expect(see(claim(one)), said).toContain("words that Astra failed");
    }
  });

  it("puts failed texts that stand in a row back together (J01-2)", () => {
    const one = { wording: "Call (0800) [1111](tel:1111).", approvedBy: "Ben" };
    expect(passes(one)).toBe("");
    for (const said of ["FAILED 1, 2", "FAILED 2, 1", "NOT CHECKED"]) {
      later(other("Call (0800)", { lines: ["[1111](tel:1111)."] }), said);
      expect(see(claim(one)), said).toContain("words that Astra failed");
    }
  });

  it("finds a failed link that has no words of its own (J01-3)", () => {
    for (const one of [{ wording: "Call Childline on", lines: ["<tel:1111>"], approvedBy: "Ben" }, { wording: "Call Childline on <tel:1111> now.", approvedBy: "Ben" }]) {
      later(other("Tap Done."), "PASSED");
      expect(passes(one)).toBe("");
      later(other("Call Childline on", { lines: ["<tel:1111>"] }), "FAILED 2");
      expect(see(claim(one))).toContain("words that Astra failed");
    }
  });

  it("finds a failed link inside a longer sentence, however the link is made (roll-82 J01-1)", () => {
    const bad = "[Call Childline](tel:1111)";
    for (const kept of ["For help, [Call Childline](tel:1111) now.", "For help, [**Call Childline**](tel:1111) now.", 'For help, <a class="x" href="tel:1111">Call Childline</a> now.', "For help, <a href='tel:1111'>Call <b>Childline</b></a> now.", "For help, [Call Childline]( <tel:11-11> ) now.", 'For help, [Call Childline](tel:1111 "Ring") now.', "For help, [Please call Childline](tel:11%2011) now."]) {
      const one = { wording: kept, approvedBy: "Ben" };
      later(other("Tap Done."), "PASSED");
      expect(passes(one), kept).toBe("");
      later(other(bad), "FAILED 1");
      expect(see(claim(one)), kept).toContain("words that Astra failed");
    }
    for (const [failed, kept] of [["[Text us](sms:8525)", "Now [Text us](sms:8525)."], ["[Report it](https://ceop.example)", "You can [Report it](https://ceop.example) today."], ["[Email us](mailto:a@b.example)", "Or [Email us](mailto:a@b.example)."]]) {
      later(other("Tap Done."), "PASSED");
      expect(passes({ wording: kept, approvedBy: "Ben" }), kept).toBe("");
      later(other(failed), "FAILED 1");
      expect(see(claim({ wording: kept, approvedBy: "Ben" })), kept).toContain("words that Astra failed");
    }
    // A number that failed inside a sentence needs a named reviewer wherever else it stands, however the link is made.
    for (const [failed, kept] of [["If you need to talk, [Call Childline](tel:1111) any time.", "Worried? [Call Childline](tel:1111) today."], ["For help, [Call Childline](tel:1111) now.", "[Call Childline](tel:1111)"],
      ["Or [ring](tel:0800100200) or [text](sms:8525) them.", "You can [text us](sms:8525?body=SHOUT)."], ["[Ring them](tel:0800100200)", "Call [this number](tel:+44800100200) today."], ["[Ring them now, please](tel:1111)", '<Link href="tel:1111">Call</Link>']]) {
      later(other(failed), "FAILED 1");
      expect(passes({ wording: kept, approvedBy: "Ben" }), kept).toContain("shares a link");
    }
    later(other("Help.", { copy: [{ label: "Call them", href: "tel:1111" }] }), "FAILED 2");
    expect(passes({ wording: "For help, [phone them](tel:1111) now.", approvedBy: "Ben" })).toContain("shares a link");
    // A bare address that failed can be cleared by a reviewer where only the address is the same.
    later(other("<https://help.example/>"), "FAILED 1");
    expect(passes({ wording: "Ask [the team](https://help.example/) today.", approvedBy: "Ben" })).toContain("shares a link");
    // The right number under the same words isn't stopped. The wrong one under other words needs a named reviewer.
    later(other(bad), "FAILED 1");
    expect(passes({ wording: "For help, [Call Childline](tel:08001111) now.", approvedBy: "Ben" })).toBe("");
    expect(passes({ wording: "For help, [phone them](tel:1111) now.", approvedBy: "Ben" })).toContain("shares a link");
  });

  it("finds a failed link that names its address elsewhere, or has brackets in it (roll-98 J01-1)", () => {
    const kept = (one: Partial<Claim>) => { later(other("Tap Done."), "PASSED"); 
      // A link into a messaging app is refused on its own account (roll-104 J01-2). Nothing else may stop it here.
      const app = /callto|wa\.me|whatsapp|t\.me|telegram|tg:/.test(JSON.stringify(one)); const problems = passes({ approvedBy: "Ben", ...one });
      expect(problems.split("\n").filter((problem) => !(app && problem.includes("a link this check doesn't take"))).join("\n"), JSON.stringify(one)).toBe(""); };
    const stops = (failed: string | Partial<Claim>, one: Partial<Claim>, said = "FAILED 1") => {
      later(typeof failed === "string" ? other(failed) : other(failed.wording!, failed), said);
      expect(see(claim({ approvedBy: "Ben", ...one })), JSON.stringify([failed, one])).toMatch(/words that Astra failed|shares a link/);
    };
    const same: Partial<Claim>[] = [
      { wording: "For help, [Call Childline][help] now.\n\n[help]: tel:1111" }, { wording: "For help, [Call Childline][HELP  Line] now.\n\n[help line]: <tel:1111> \"Ring\"" },
      { wording: "For help, [Call Childline][] now.\n\n[call childline]:\n  tel:11-11" }, { wording: "For help, [Call Childline] now. [Call Childline]: tel:1111" },
      { wording: "For help, [Call Childline][help] now.", lines: ["[help]: tel:1111"] }, { wording: "For help, [Call Childline](tel:(1)111) now." },
      { wording: "For help, [Call Childline](tel:\\(11\\)11) now." }, { wording: "For help, [Call Childline](<tel:11 11>) now." }, { wording: 'For help, <a href="tel:11 11">Call Childline</a> now.' },
      { wording: "For help, [Call Childline](tel&colon;&lpar;11&rpar;11) now." }, { wording: "For help, [Call Childline](callto:1111) now." }, { wording: "For help, <Button to={ring} go='tel:1111'>Call Childline</Button> now." },
      { wording: "For help, [Call [Childline]](tel:((1)1)11 'Ring (free)') now." },
    ];
    for (const one of same) { kept(one); stops("[Call Childline](tel:1111)", one); }
    // It works the other way round too, when the answer failed the link in one of those forms.
    const plain = { wording: "For help, [Call Childline](tel:08001112) now." };
    kept(plain);
    for (const failed of ["[Call Childline](tel:(0800)1112)", "[Call Childline](tel:+44(0)800-1112)", "[Call Childline][a]\n\n[a]: tel:(0800)1112", "Call <tel:0800 1112>", { wording: "[Call Childline][a]", lines: ["[a]: tel:08001112"] }]) stops(failed, plain);
    // Chat links are messages as well.
    for (const [failed, one] of [["[Message us](https://t.me/+447700900001)", "For help, [contact them](tg://resolve?phone=447700900001) today."], ["For help, [contact them](tg://resolve?phone=447700900001) today.", "[Message us](https://t.me/+447700900001)"], ["[Message us](https://t.me/+447700900001?text=hi)", "Or [chat](tg://resolve?text=hello&phone=%2B447700900001)."],
      ["[Join us](https://t.me/+AbCdEf123)", "Or [come in](tg://join?invite=AbCdEf123)."], ["[Join us](https://t.me/joinchat/AbCdEf123)", "Or [come in](https://t.me/+AbCdEf123)."], ["[Message us](https://wa.me/447700900001)", "Or [chat](whatsapp://send?text=hi&phone=447700900001)."], ["[Message us](https://wa.me/447700900001?text=a)", "Or [chat][c].\n\n[c]: https://api.whatsapp.com/send?phone=%2B447700900001"], ["Then [message us](https://t.me/helpers) today.", "Or [chat](http://t.me/helpers?start=1)."]]) { kept({ wording: one }); stops(failed, { wording: one }); }
    // Another number, or another address behind the same name, isn't stopped.
    later(other("[Call Childline][help]\n\n[help]: tel:(0800)1112"), "FAILED 1");
    for (const wording of ["For help, [Call Childline](tel:(0800)1111) now.", "For help, [Call Childline][help] now.\n\n[help]: tel:08001111"]) expect(passes({ wording, approvedBy: "Ben" }), wording).toBe("");
    // What follows a number in the address isn't part of it.
    for (const [failed, one] of [["[Text us](sms:85258)", "Or [message them](sms:85258&body=SHOUT) now."], ["[Text us](sms:85258)", 'Or <a href="sms:85258&amp;body=SHOUT">message them</a> now.'], ["[Ring us](tel:1111)", "Or [phone them](tel:1111,,2) now."], ["[Message us](https://t.me/helpers)", "Or [chat](https://telegram.me/helpers)."], ["[Message us](https://t.me/helpers)", "Or [chat](tg://resolve?domain=helpers)."], ["[Join the group](https://chat.whatsapp.com/ABCdef)", "Or [chat now](https://chat.whatsapp.com/ABCdef?a=1)."]]) { kept({ wording: one }); stops(failed, { wording: one }); }
    const inCopy = { wording: "Help.", copy: [{ body: "For help, [ring them][help] now.\n\n[help]: tel:1111\n" }] };
    kept(inCopy); stops("[Call Childline](tel:1111)", inCopy);
    // Only the line that names the address failed.
    const named = { wording: "For help, [phone them](tel:1111) now." };
    kept(named); stops({ wording: "[Call Childline][help]", lines: ["[help]: tel:1111"] }, named, "FAILED 2");
    // Numbers that only start the same, and a label with an age, aren't the same address.
    for (const [failed, wording] of [["Tel: 0800 1112", "Tel: 0800 1111"], ["Ring tel:0300 123 2041 first.", "Ring tel:0300 123 2040 today."], ["Tel: 116 000", "Tel: 116 123"], ["WhatsApp: 13 or over in the UK.", "Minimum ages. WhatsApp: 13. Roblox: any."]]) {
      later(other(failed), "FAILED 1");
      expect(passes({ wording, approvedBy: "Ben" }), wording).toBe("");
    }
    // An ordinary web address that is named elsewhere counts too.
    const web = { wording: "You can [Report it][r] today.\n\n[r]: https://ceop.example/a_(b)" };
    kept(web); stops("[Report it](https://ceop.example/a_(b))", web);
    const inline = { wording: "You can [Report it](https://ceop.example/a) today." };
    kept(inline); stops("[Report it][r]\n\n[r]: https://ceop.example/a", inline);
  });

  it("finds a failed text whose number or words are only spaced or linked differently", () => {
    for (const [kept, failed] of [["Ring Childline <tel:1111> for help today.", "Ring Childline <tel:1111>"], ["Ring 116000 at any time.", "Ring 116 000 at any time."], ["Ring 116 000 at any time.", "Ring 116000 at any time."],
      ["Call Childline on 08001111 today.", "Call Childline on 0800 1111 today."], ["We'll e-mail you every single week.", "We'll email you every single week."], ["Call 08001111.", "Call 0800 1111"], ["Ring 116000 at any time.", "Ring 116 000 at any time\u2026"]]) {
      const one = { wording: kept, approvedBy: "Ben" };
      later(other("Tap Done."), "PASSED");
      expect(passes(one)).toBe("");
      later(other(failed), "FAILED 1");
      expect(see(claim(one)), kept).toContain("words that Astra failed");
    }
    later(other("Set up 116 phones now."), "FAILED 1");
    expect(passes({ wording: "Set up 11 phones now.", approvedBy: "Ben" })).toBe("");
    for (const [kept, failed] of [["It costs £100 a year.", "It costs £10"], ["It costs £1,999 a year.", "999"], ["Tap the menu, then Done.", "Tap the men"]]) {
      later(other(failed), "FAILED 1");
      expect(passes({ wording: kept, approvedBy: "Ben" }), kept).toBe("");
    }
  });

  it("never counts the job's writer as a reader, and needs two people on each answer (J01-5)", () => {
    record("one", { writer: "Claude reviewer D" });
    expect(check()).toContain("neither of them the writer of any job");
    // Sent again by somebody else after it failed: the first writer still wrote it.
    record("one", { writer: "Claude reviewer D", said: ["FAILED 1"], at: "2026-12-23T08:10:00Z" });
    record("two", { at: "2026-12-23T10:10:00Z" });
    expect(check()).toContain("neither of them the writer of any job");
    for (const file of readdirSync(join(root, "docs/astra/originals")).filter((name) => name.startsWith("two."))) rmSync(join(root, "docs/astra/originals", file));
    rmSync(join(root, "docs/astra/two.json"));
    record("one", { writer: "Claude reviewer D" });
    // The same words, for another page or under another id.
    for (const held of [claim({ surfaces: ["/guides/windows-pc"] }), claim({ scope: "Plus." }), other(wording)]) {
      record("one"); record("two", { claims: [held], writer: "Claude reviewer D", at: "2026-12-23T07:10:00Z" });
      expect(check()).toContain("neither of them the writer of any job");
    }
    for (const file of readdirSync(join(root, "docs/astra/originals")).filter((name) => name.startsWith("two."))) rmSync(join(root, "docs/astra/originals", file));
    rmSync(join(root, "docs/astra/two.json"));
    record("one", { writer: "Claude reviewer D" });
    read(claim(), ["ordinary", "ordinary"], ["Claude reviewer F", "Claude reviewer E"]);
    expect(check()).toBe("");
    const path = join(root, "docs/astra/one.json");
    const saved = JSON.parse(readFileSync(path, "utf8"));
    for (const readers of [saved.compared.readers.slice(0, 1), [], undefined, [saved.compared.readers[0], { ...saved.compared.readers[1], doubts: undefined }]]) {
      writeFileSync(path, JSON.stringify({ ...saved, compared: { ...saved.compared, readers } }));
      expect(check()).not.toBe("");
    }
    writeFileSync(path, JSON.stringify({ ...saved, compared: { ...saved.compared, readers: [saved.compared.readers[0], { ...saved.compared.readers[1], doubts: ["CLM-1234"] }] } }));
    expect(check()).toContain("didn't pass");
  });

  it("never takes a writer of any job for a reader, whatever became of the words (roll-82 J01-3)", () => {
    for (const change of [{ lines: ["Tap Done."] }, { wording: "We save your child's exact GPS coordinates." }, { wording: "You pay [price] a month.", lines: ["Tap Done."] }]) {
      const one = claim({ ...change, surfaces: ["/help/robots"] });
      put("guide.mdx", one.wording);
      read(one);
      record("two", { claims: [other("Close the app.")] });
      record("one", { claims: [one] });
      expect(see(one), JSON.stringify(change)).toBe("");
      record("two", { claims: [other("Close the app.")], writer: "Claude reviewer D", at: "2026-12-23T07:10:00Z" });
      expect(see(one), JSON.stringify(change)).toContain("neither of them the writer of any job");
    }
  });

  it("keeps a mark for Ben that was tied to the wrong code, until that reader marks the exact words ordinary (J01-6)", () => {
    const next = claim({ id: "CLM-1235", wording: "Tap Done." });
    record("next", { claims: [next] });
    const mark = (at: string, id: string, block: string, said: string) => put(`docs/astra/readers/third-${at.slice(11, 13)}.json`, JSON.stringify({ by: "Claude reviewer F", at, marks: { [id]: [block, said] } }));
    mark("2026-12-23T09:00:00Z", "CLM-1234", blockCode(next), "Ben");
    expect(check()).toContain("marks CLM-1234 with the code of CLM-1235");
    expect(check()).toContain("Claude reviewer F marked it for Ben");
    mark("2026-12-23T09:00:00Z", "CLM-1234", "0123456789abcdef", "Ben");
    expect(check()).toContain("Claude reviewer F marked it for Ben");
    mark("2026-12-23T08:00:00Z", "CLM-1234", blockCode(claim()), "ordinary");
    expect(check()).toContain("Claude reviewer F marked it for Ben");
    mark("2026-12-23T10:00:00Z", "CLM-1234", blockCode(claim()), "ordinary");
    expect(check()).toBe("");
  });

  it("takes back the claim in the middle however the range is written (J01-7)", () => {
    const three = ["001", "002", "003"].map((n, i) => claim({ id: `CLM-384-${n}`, wording: ["Tap Done.", "Choose Family.", "Close the app."][i], approvedBy: "Ben" }));
    put("guide.mdx", three.map((one) => one.wording).join("\n"));
    for (const range of ["CLM-384-001 to 003", "CLM-384-001 up to 003", "`CLM-384-001` to `003`", "CLM-384-001 through to 003", "**CLM-384-001** \u2013 **003**", "CLM-384-001 thru 003", "CLM-384-001, and on as far as 003", "CLM-384-001 \u2026 003", "CLM-384-001 \u2192 003", "CLM-384-001 (to 003)", "CLM-384-001 all the way to 003", "CLM-384-001 to and including 003", "CLM-384-001, 2 and 3", "CLM-384-001 'til 003", "CLM-384-001..003"]) {
      record("one", { claims: three, said: ["FAILED 1", "PASSED", "FAILED 1"], findings: `CLM-384-001 - blocker - Wrong in ${range}.\nCLM-384-003 - blocker - Wrong.` });
      expect(see(three[1]), range).toMatch(BACK);
    }
    // The last claim of the range is in another job.
    for (const range of ["001 \u2026 004", "001 \u2192 004", "001 (to 004)", "001 all the way to 004", "001 to claim 004", "001, 2 and 3"]) {
      record("one", { claims: three, said: ["FAILED 1", "PASSED", "PASSED"], findings: `CLM-384-001 - blocker - Wrong. So is CLM-384-${range}.` });
      for (const one of three.slice(1)) expect(see(one), range).toMatch(BACK);
    }
    const plain = [1230, 1231, 1232].map((n, i) => claim({ id: `CLM-${n}`, wording: ["Tap Done.", "Choose Family.", "Close the app."][i], approvedBy: "Ben" }));
    for (const list of ["CLM-1230, 31, 32", "CLM-1230/31/32", "CLM-1230 \u2026 32", "CLM-1230 \u2192 1240"]) {
      record("one", { claims: plain, said: ["FAILED 1", "PASSED", "PASSED"], findings: `CLM-1230 - blocker - Wrong. See ${list}.` });
      for (const one of plain.slice(1)) expect(see(one), list).toMatch(BACK);
    }
    record("one", { claims: three, said: ["FAILED 1", "PASSED", "PASSED"], findings: "CLM-384-001 - blocker - Unlike CLM-384-001, 999 is right, and it costs \u00a34." });
    expect(see(three[1])).toBe("");
    record("one", { claims: three, said: ["FAILED 1", "PASSED", "PASSED"], findings: "CLM-384-001 - blocker - It should say 999 within 30 seconds." });
    expect(see(three[1])).toBe("");
  });
});

it("takes no link into a messaging app, however it is written, and no address but a number, a text, an email or an https page (roll-104 J01-2)", () => {
  for (const wording of ["[Message us](https://t.me/+447700900001)", "[Chat](tg://resolve?text=Case%20%2312&phone=447700900001)", "[Chat](https://telegram.dog/+447700900001)", "[Chat](https://help.t.me)", "[Chat](https://telegram.me/helpers)", "[Chat](HTTPS://WA.ME/447700900001)", "[Chat][c]\n\n[c]: https://api.whatsapp.com/send?phone=1",
    "[Chat](https://t%2Eme/helpers)", "[Chat](tg&colon;//resolve?domain=a)", "[Chat](//t.me/helpers)", "[Chat](https://signal.me/#p/+447700900001)", "[Chat](https://discord.gg/abc)", "[Go](javascript:alert)", "<a href='weird-app:open'>Go</a>", "[Go](http://example.com/a)", "Chat at wa.me/447700900001.", "[Ask](https://teams.microsoft.com/l/chat/0/0?users=help@example.org&message=Hello)", "[Ask](https://teams.live.com/l/chat/0/0?users=a@b.example)", "http://example.org/help"]) {
    for (const approvedBy of ["Ben", "Astra"]) expect(passes({ wording, approvedBy }), `${approvedBy} ${wording}`).toContain("a link this check doesn't take");
  }
  for (const href of ["http://example.org/help", "weird-app:open", "tg://resolve?domain=a"]) expect(passes({ copy: [{ label: "Help", href }], approvedBy: "Ben" }), href).toContain("a link this check doesn't take");
  for (const href of ["https://example.org/help", "tel:1111", "/emergency"]) expect(passes({ copy: [{ label: "Help", href }], approvedBy: "Ben" }), href).not.toContain("a link this check doesn't take");
  // The address is read as a browser reads it, so no spelling of the same one gets by (roll-106 J01-1, J01-2).
  for (const message of ["Hello", "Hi"]) for (const at of ["teams.microsoft.com:443/l/chat/0/0", "TEAMS.microsoft.com./l/chat/0/0", "teams.microsoft.com/x/../l/chat/0/0", "teams%2Emicrosoft.com//l/%63hat/0/0", "a@teams.microsoft.com/l/chat/0/0", "teams.cloud.microsoft/l/meetup-join/1"]) {
    const href = `https://${at}?users=help@example.org&message=${message}`;
    for (const one of [{ wording: `[Ask](${href})` }, { wording: `<a href="${href}">Ask</a>` }, { copy: [{ label: "Ask", href }] }, { copy: [{ rows: [{ href }] }] }]) expect(passes({ ...one, approvedBy: "Ben" }), JSON.stringify(one)).toContain("a link this check doesn't take");
  }
  for (const href of ["http://example.org/family help", " http://example.org/family help", "HTTP:example.org/a b", "ht\ntp://example.org/a", "weird-app:open now", "java\tscript:alert(1)", "https://user@example.org/", "https://example.org:8443/", "//t.me:443/help me", "https:\\\\t.me\\help", "https://www.messenger.com:443/t/1"])
    expect(passes({ copy: [{ label: "Help", href }], approvedBy: "Ben" }), href).toContain("a link this check doesn't take");
  for (const wording of ["[Go](<http://example.org/family help>)", '<a href="http://example.org/family help">Go</a>', "Chat at teams.microsoft.com:443/l/chat/0/0.", "[Go][a]\n\n[a]: <http://example.org/a b>"]) expect(passes({ wording, approvedBy: "Ben" }), wording).toContain("a link this check doesn't take");
  for (const href of ["/library/first phone", "#top", "?step=2", "https://example.org/family help", "https://www.whatsapp.com/security", "mailto:hello@keepwise.uk?subject=Help me", "sms:85258"]) expect(passes({ copy: [{ label: "Help", href }], approvedBy: "Ben" }), href).not.toContain("a link this check doesn't take");
  // Nor does a chat wrapped inside another address, such as a copied redirect link, however often it was coded (roll-108 J01-1).
  const chat = "https://teams.microsoft.com/l/chat/0/0?users=help@example.org";
  const coded = (text: string, times: number): string => (times ? coded(encodeURIComponent(text), times - 1) : text);
  for (const inside of [...[0, 1, 2, 5].map((times) => coded(chat, times)), coded("https://x@t.me/helpers", 1), coded("//teams.microsoft.com:443/x", 2), coded("https://chat.whatsapp.com/abc", 2), "teams%252Emicrosoft%252Ecom%252Fl%252Fchat", "https%3A%2F%2Ft%09.me%2Fa"]) {
    const href = `https://www.google.com/url?q=${inside}`;
    for (const one of [{ wording: `[Ask](${href})` }, { wording: `<a href="${href}">Ask</a>` }, { wording: `Ask at ${href}.` }, { copy: [{ label: "Ask", href }] }]) expect(passes({ ...one, approvedBy: "Ben" }), JSON.stringify(one)).toContain("a link this check doesn't take");
  }
  for (const href of ["https://www.google.com/url?q=https%3A%2F%2Fwww.nhs.uk%2Fhelp", "https://support.microsoft.com/teams/l/chat", "https://example.org/about.me/help"]) expect(passes({ copy: [{ label: "Help", href }], approvedBy: "Ben" }), href).not.toContain("a link this check doesn't take");
  for (const wording of ["Minimum ages. WhatsApp: 13. Signal: 13.", "Open Settings in Telegram.", "Read [their page](https://faq.whatsapp.com/123).", "Read [their page](https://telegram.org/faq)."]) expect(passes({ wording, approvedBy: "Ben" }), wording).not.toContain("a link this check doesn't take");
});

describe("ordinary lines that Claude Sonnet 5.6 checks (Ben, 29 Dec)", () => {
  const SONNET = "Claude Sonnet 5.6";
  const plain = "Open Settings, then choose Family.";
  const head = (model: string) => `Model: ${model}\nVersion checked: abc123456\nStarted: 2026-12-29T14:00:00Z\nFinished: 2026-12-29T14:10:00Z\n\n---\n\n`;
  const two = (at: string, doubts: string[] = []) => ({ writer: "Claude writer A", readers: ["Claude reviewer B", "Claude reviewer C"].map((by) => ({ by, at, doubts })) });
  const day = (one: Claim) => checkRegister({ claims: [one] }, { root, today: "2026-12-30", now: Date.parse("2026-12-30T12:00:00Z"), before }).join("\n");
  const mark = (one: Claim, marks = ["ordinary", "ordinary"], names?: string[]) => { mkdirSync(dirname(join(root, one.sources[0])), { recursive: true }); put(one.sources[0], one.wording); read(one, marks, names); };
  const sonnet = (name: string, one: Claim, said = "PASSED", { model = "claude-sonnet-5-6 (Claude Code)", at = "2026-12-29T14:10:00Z", title = "Guides", ...extra }: Extra & { model?: string } = {}) => {
    const run = `S${name.length}${name.charCodeAt(0)}`;
    const sent = astraJob(run, title, "How to answer.", [one]);
    record(name, { claims: [one], run, sent, at, title, answer: `${model ? head(model) : ""}${reply(run, sent, [said])}`, compared: two("2026-12-29T15:00:00Z").readers[0], checker: SONNET, model: "claude-sonnet-5-6", answeredBy: "Claude reviewer S1", authors: ["Claude writer Y"], ...extra });
    // Both people compared it after the answer.
    const file = join(root, `docs/astra/${name}.json`);
    const saved = JSON.parse(readFileSync(file, "utf8"));
    if (!extra.compared) writeFileSync(file, JSON.stringify({ ...saved, compared: two("2026-12-29T15:00:00Z") }));
  };
  const line = (change: object = {}) => claim({ id: "CLM-3333", surfaces: ["/research"], sources: ["content/research/study.mdx"], approvedBy: SONNET, approvedOn: "2026-12-29", ...change });

  it("approves an ordinary line under its own name, and never under Astra's or before Ben said so", () => {
    const one = line();
    mark(one); sonnet("s", one);
    expect(day(one)).toBe("");
    expect(canApprove(SONNET)).toBe(true);
    expect(canApprove("Claude Sonnet")).toBe(false);
    expect(day({ ...one, approvedBy: "Astra" })).toContain("Astra hasn't checked it");
    expect(day({ ...one, approvedBy: "Claude" })).toContain("needs approvedBy");
    expect(day({ ...one, approvedOn: "2026-12-28" })).toContain("approvedOn must be a real day from 2026-12-29");
    expect(astraRowProblems({ claims: [{ ...one, id: "CLM-4444" }] }, { root, today: "2026-12-30", now: Date.parse("2026-12-30T12:00:00Z"), before }).join()).toContain("CLM-4444");
    // Astra's pass isn't Sonnet's.
    expect(day(claim({ approvedBy: SONNET, approvedOn: "2026-12-29" }))).toContain(`${SONNET} hasn't checked it`);
  });

  it("keeps every critical line with Astra, whatever Sonnet or the readers say", () => {
    for (const wording of ["Buy it today.", "It costs £5.", "It's free.", "Your membership ends soon.", "Sign in again.", "Change your password.", "We keep your answers.", "Your data stays here.", "It is the law.", "Suitable for ages 13+.", "It may help with sleep.", "Watch for a scam.", "Keep it safe.", "Block them.", "Limit friend requests.", "Turn voice chat off.", "Don't tell the person they fear.", "Tell another grown-up, like a teacher.", "You will not be in trouble for asking.", "I think I've been tricked.", "Don't reply.", "Practise hanging up and calling back.", "You won't see where they are.", "Leave out a real date of birth.", "Your household plan is locked.", "Family access continues until", "KeepWise Family yearly", "[Ask us](mailto:a@b.example)", "Never send a selfie.", "In an emergency, call 999.", "Tell a trusted adult.", "Re-fund it now.", "Ask for a re\u200bfund."]) {
      const one = line({ wording });
      expect(critical(one), wording).not.toBeNull();
      mark(one, ["ordinary number", "ordinary number"]); sonnet("s", one);
      expect(day(one), wording).toContain("only Astra can check this one");
    }
    // Nor can it take the place of Astra's pass on a line that Ben reads.
    const urgentOne = line({ wording: urgent, approvedBy: "Ben" });
    mark(urgentOne); sonnet("s", urgentOne);
    expect(day(urgentOne)).toContain("Astra hasn't checked it");
    for (const surfaces of [["/pricing"], ["Refund email"], ["/sign-in"], ["/library/check"], ["/library/household/sharing"], ["/guides/a-new-one"], ["/privacy"], []]) expect(critical(line({ surfaces })), String(surfaces)).not.toBeNull();
    expect(critical(line({ reader: "Ben" }))).not.toBeNull();
    expect(critical(line({ kind: "privacy" }))).not.toBeNull();
    expect(critical(line({ kind: undefined }))).not.toBeNull();
    // Subjects that a list of words missed (roll-103 J01-1), on a page and in a file that are ordinary.
    for (const wording of ["Go and meet him in person.", "Enter your child's postcode and surname.", "Use the magic link in your inbox.", "Your plan will start again automatically.", "Everyone can view your browsing history.", "You must be thirteen to use it.", "Anyone can see your child's profile."]) expect(critical(line({ wording })), wording).not.toBeNull();
    // And whatever it says, a page, a file or a kind that isn't on the short list is Astra's.
    for (const change of [{ surfaces: ["/guides/tablets"] }, { surfaces: ["/research", "/guides/tablets"] }, { surfaces: ["/library/tools"] }, { surfaces: ["/course/our-family-plan"] }, { surfaces: ["/researchers"] }, { surfaces: ["research video"] },
      { sources: [] }, { sources: ["components/Plan.tsx"] }, { sources: ["content/research/study.mdx", "lib/emails/leave.ts"] }, { sources: ["old/content/research/study.mdx"] }, { kind: "access" }, { kind: "comparison" }]) expect(critical(line(change)), JSON.stringify(change)).not.toBeNull();
    expect(critical(line({ scope: "Who can see a child's details." }))).not.toBeNull();
    // A subject that only Ben's list names counts in the scope too (roll-104 J01-1).
    expect(critical(line({ scope: "What to do about cyberbullying.", wording: "Just ignore it and wait for it to stop." }))).not.toBeNull();
    expect(critical(line({ copy: [{ body: "One.\nRefund it." }] }))).not.toBeNull();
    expect(critical(line())).toBeNull();
    // Its scope and its file count too.
    expect(critical(line({ wording: "Yes, go ahead" }))).toBeNull();
    expect(critical(line({ wording: "Yes, go ahead", scope: "Confirms that the family wants to cancel its membership." }))).not.toBeNull();
    expect(critical(line({ wording: "Yes, go ahead", sources: ["lib/emails/refund.ts"] }))).not.toBeNull();
  });

  it("lets one reader send a line to Astra, until that reader marks the same words ordinary", () => {
    const one = line();
    sonnet("s", one); mark(one, ["ordinary", "Astra"]);
    expect(day(one)).toContain("Claude reviewer E marked it for Astra");
    put("docs/astra/readers/later.json", JSON.stringify({ by: "Claude reviewer E", at: "2026-12-29T16:00:00Z", marks: { [one.id]: [blockCode(one), "ordinary"] } }));
    expect(day(one)).toBe("");
    // It still says that Ben needn't read it.
    const astras = claim();
    read(astras, ["ordinary", "Astra"]);
    expect(day(astras)).toBe("");
  });

  it("never lets a reader's \"Astra\" take back that reader's \"Ben\" (roll-103 J01-3)", () => {
    const one = claim();
    record("one", { claims: [one] }); read(one, ["ordinary", "Ben"]);
    expect(check(one)).toContain("Ben must read this one");
    for (const [name, at, mark, ok] of [["b", "2026-12-23T13:00:00Z", "Astra", false], ["c", "2026-12-23T14:00:00Z", "ordinary", true]] as [string, string, string, boolean][]) {
      put(`docs/astra/readers/${name}.json`, JSON.stringify({ by: "Claude reviewer E", at, marks: { [one.id]: [blockCode(one), mark] } }));
      expect(check(one).includes("Ben must read this one"), mark).toBe(!ok);
    }
  });

  it("counts a failure whoever found it, and never lets Sonnet clear what Astra failed", () => {
    const one = line();
    mark(one);
    record("astra", { claims: [one], said: ["FAILED 1"], at: "2026-12-28T10:00:00Z", compared: undefined });
    const file = join(root, "docs/astra/astra.json");
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), compared: two("2026-12-28T11:00:00Z") }));
    expect(day(one)).toContain("Astra failed");
    sonnet("s", one);
    expect(day(one)).toContain("only Astra can check this one: Astra failed it");
    // Nor by giving the same words another number.
    const again = { ...one, id: "CLM-7777" };
    mark(again); sonnet("renumbered", again);
    expect(day(again)).toContain("holds words that Astra");
    rmSync(file); rmSync(join(root, "docs/astra/renumbered.json")); for (const name of ["astra", "renumbered"]) for (const kind of ["sent.md", "answer.md", "log.json"]) rmSync(join(root, `docs/astra/originals/${name}.${kind}`));
    sonnet("s", one);
    expect(day(one)).toBe("");
    sonnet("later", one, "FAILED 1", { at: "2026-12-29T14:30:00Z" });
    expect(day(one)).toContain(`${SONNET} failed`);
    // Rewording a line, and moving it to another file, doesn't take it out of Astra's hands (roll-103 J01-2).
    const was = line({ id: "CLM-6666", wording: "Tap Leave to finish.", sources: ["lib/emails/refund.ts"] });
    expect(critical(was)).not.toBeNull();
    record("astra", { claims: [was], said: ["FAILED 1"], at: "2026-12-28T10:00:00Z", compared: undefined });
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), compared: two("2026-12-28T11:00:00Z") }));
    const now2 = { ...was, wording: "Tap Leave to finish it.", sources: ["content/research/study.mdx"] };
    expect(critical(now2)).toBeNull();
    mark(now2); sonnet("reworded", now2);
    expect(day(now2)).toContain("only Astra can check this one: Astra failed it");
    // Sonnet's failure stops Astra's earlier pass, and the same words in another claim.
    const astras = claim();
    read(astras); put("guide.mdx", plain);
    sonnet("other", { ...one, id: "CLM-5555" }, "FAILED 1", { at: "2026-12-29T14:40:00Z" });
    expect(day(astras)).toContain("words that Astra or Sonnet failed");
  });

  it("wants the model, who answered and who wrote the lines, all different people", () => {
    const one = line();
    mark(one);
    for (const [extra, problem] of [[{ model: "gpt-6.3-astra" }, "doesn't name its model"], [{ model: "" }, "doesn't name its model"], [{ model: "claude-haiku-5-5" }, "doesn't name its model"], [{ answeredBy: undefined }, "must say who answered"], [{ authors: [] }, "must say who answered"],
      [{ answeredBy: "Claude reviewer Y" }, "somebody who wrote"], [{ answeredBy: "Claude reviewer A" }, "somebody who wrote"], [{ answeredBy: "Claude reviewer B" }, "one of the people who compared it"], [{ checker: "Claude" }, "must have checker"], [{ checker: "Astra" }, "must have checker"], [{ checker: "constructor" }, "must have checker"], [{ authors: ["Claude writer B"] }, "somebody who wrote its lines"], [{ answeredBy: "Claude reviewer D" }, "two named readers"], [{ authors: ["Claude writer E"] }, "two named readers"]] as [Extra, string][]) {
      sonnet("s", one, "PASSED", extra);
      expect(day(one), JSON.stringify(extra)).toContain(problem);
    }
    sonnet("s", one);
    expect(day(one)).toBe("");
    // Astra's answer may open with the same lines, if they name Astra.
    const sent = astraJob("F9", "Guides", "How to answer.", [claim()]);
    for (const [model, ok] of [["gpt-6.3-astra (effort medium)", true], ["claude-sonnet-5-6, for Astra", false], ["claude-sonnet-5-6", false]] as [string, boolean][]) {
      record("one", { run: "F9", sent, answer: head(model) + reply("F9", sent, ["PASSED"]) });
      read(claim()); put("guide.mdx", wording);
      expect(day(claim()).includes("doesn't name its model"), model).toBe(!ok);
    }
    // From 29 December it must.
    record("one", { run: "F9", sent, at: "2026-12-29T10:00:00Z", answer: reply("F9", sent, ["PASSED"]) });
    expect(day(claim())).toContain("doesn't name its model");
  });
});
