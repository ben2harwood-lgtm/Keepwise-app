import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import {
  extractOccurrences, extractSentences, guideConsumers, legacyOmissions, registeredFor, routesFor, sentenceInventory, uncoveredOccurrences,
  uncoveredSentences as uncovered,
} from "../../scripts/gate/new-sentences.mjs";
import { claims } from "../../content/claims/register.json";

const NO_APPS = new Map<string, string[]>();
const uncoveredSentences = (file: string, base: string, candidate: string, claims: object[]) => uncovered(file, base, candidate, claims, NO_APPS);

const FILE = "content/guides/example.mdx";
const page = (body: string, summary = "Set up the phone together.") =>
  `---\ntitle: "An example guide"\nsummary: "${summary}"\nslug: example\nupdatedAt: "2026-12-20"\n---\n\n${body}\n`;
const reg = (wording: string, status = "pending-ben", sources = [FILE], surfaces = ["/guides/example"]) => ({ id: "CLM-9001", wording, status, sources, surfaces });

describe("new-sentence gate", () => {
  const base = page("## 1. Check the filter\n\nOpen the app. Check the level.");

  it("passes when nothing new was written", () => {
    expect(uncoveredSentences(FILE, base, base, [])).toEqual([]);
  });

  it("fails an ordinary new sentence that no register entry covers", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Set a PIN."]);
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.")])).toEqual([]);
  });

  it("needs the entry to list this file, not just any file", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.", "pending-ben", ["content/guides/other.mdx"])])).toEqual(["Set a PIN."]);
  });

  it("counts a repeated copy of an existing sentence as new", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level.\n\nOpen the app again. Open the app.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Open the app again.", "Open the app."]);
  });

  it("treats a moved summary, changed punctuation and a new heading as new", () => {
    const candidate = page("## 1. Check your provider's filter\n\nOpen the app! Check the level.", "Set up the phone, together.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Set up the phone, together.", "1. Check your provider's filter", "Open the app!"]);
  });

  it("reads markup as the reader sees it and accepts register wording that spans several sentences", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. **BT.** Open [My BT](https://www.bt.com) online.");
    const wording = "**BT.** Open [My BT](https://www.bt.com) online.";
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["BT.", "Open My BT online."]);
    expect(uncoveredSentences(FILE, base, candidate, [reg(wording)])).toEqual([]);
  });

  it("ignores withdrawn wording and never treats a legacy sentence as approved", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.", "withdrawn")])).toEqual(["Set a PIN."]);
    expect(legacyOmissions(FILE, base, [], NO_APPS)).toEqual(expect.arrayContaining(["Open the app.", "Check the level."]));
  });

  it("reads digest copy fields and skips identifiers", () => {
    const digest = JSON.stringify({ slug: "x", answers: [{ text: "It's proposed, not law yet.", sourceId: "some-source-id here now" }] });
    expect(extractSentences("content/research/digests/x.json", digest)).toEqual(["It's proposed, not law yet."]);
  });

  it("counts every sentence however short, including two-word emergency lines and one-word commands", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Call 999. Stop.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Call 999.", "Stop."]);
  });

  it("matches whole sentences only: a longer entry with the opposite meaning doesn't cover a shorter one", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Allow all purchases.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Never allow all purchases.")])).toEqual(["Allow all purchases."]);
    expect(uncoveredSentences(FILE, base, candidate, [reg("Check the level. Allow all purchases.")])).toEqual([]);
  });

  it("reads single-quoted, unquoted and folded frontmatter the way the pages do", () => {
    const fm = (summary: string) => `---\ntitle: "An example guide"\n${summary}\nslug: example\n---\n\nOpen the app.\n`;
    for (const summary of ["summary: 'Allow every new purchase.'", "summary: Allow every new purchase.", "summary: >-\n  Allow every new\n  purchase."]) {
      expect(extractSentences(FILE, fm(summary)), summary).toContain("Allow every new purchase.");
      expect(uncoveredSentences(FILE, fm('summary: "Set up the phone together."'), fm(summary), []), summary).toEqual(["Allow every new purchase."]);
    }
  });

  it("tracks the field: a sentence moved from the summary to the body needs registering for its new place", () => {
    const before = page("Open the app.", "Read the whole thing.");
    const after = page("Open the app. Read the whole thing.", "Set up the phone together.");
    expect(uncoveredOccurrences(FILE, before, after, [], NO_APPS).map((o: { field: string; sentence: string }) => [o.field, o.sentence]))
      .toEqual([["summary", "Set up the phone together."], ["body", "Read the whole thing."]]);
    expect(extractOccurrences(FILE, after).map((o: { field: string }) => o.field)).toEqual(["title", "summary", "body", "body"]);
  });

  it("needs the entry to list every route the sentence renders on", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.", "pending-ben", [FILE], [])])).toEqual(["Set a PIN."]);
    const apps = new Map([["example", ["roblox"]]]);
    expect(routesFor(FILE, "summary", apps)).toEqual(["/guides/example", "/guides", "/apps/roblox"]);
    expect(routesFor(FILE, "body", apps)).toEqual(["/guides/example"]);
    const moved = page("## 1. Check the filter\n\nOpen the app. Check the level.", "Have both phones ready.");
    expect(uncovered(FILE, base, moved, [reg("Have both phones ready.")], apps)).toEqual(["Have both phones ready."]);
    expect(uncovered(FILE, base, moved, [reg("Have both phones ready.", "pending-ben", [FILE], ["/guides/example", "/guides", "/apps/roblox"])], apps)).toEqual([]);
  });

  it("keeps a step number with its heading", () => {
    expect(extractSentences(FILE, page("## 1. Sit down together\n\nHave paper."))).toContain("1. Sit down together");
  });

  it("derives title and summary routes from the pages that read them (Astra round 5, B8)", () => {
    const c = guideConsumers();
    const title = routesFor("content/guides/first-iphone.mdx", "title", c);
    for (const r of ["/guides/first-iphone", "/guides", "/trust/freshness", "/trust/report", "/first-phone"]) expect(title).toContain(r);
    expect(routesFor("content/guides/first-iphone.mdx", "summary", c)).toEqual(expect.arrayContaining(["/guides", "/first-phone"]));
    expect(routesFor("content/guides/first-iphone.mdx", "body", c)).toEqual(["/guides/first-iphone"]);
    // A guide listed under an evidence card's "used in" shows its title on that card.
    expect(routesFor("content/guides/whatsapp-settings.mdx", "title", c)).toContain("/trust/evidence/turn-on-two-step-verification");
    const platform = routesFor("content/platforms/roblox.mdx", "summary", c);
    for (const r of ["/library/platforms/roblox", "/apps/roblox", "/library", "/library/platforms"]) expect(platform).toContain(r);
    expect(platform.some((r) => r.startsWith("/library/age/"))).toBe(true);
    expect(routesFor("content/platforms/roblox.mdx", "body", c)).toEqual(["/library/platforms/roblox"]);
  });

  it("keeps dormant copy dormant: no page reads the changes page or research digests without route rules", () => {
    // routesFor gives currency and digests no routes. If a page starts reading them, add their routes first.
    const pages: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = `${d}/${e.name}`;
        if (e.isDirectory()) walk(p); else if (/\.(tsx?|mjs)$/.test(e.name)) pages.push(p);
      }
    };
    walk("app"); walk("components");
    for (const p of pages) expect(readFileSync(p, "utf8"), p).not.toMatch(/content\/currency|["'`]currency["'`]/);
    expect(routesFor("content/currency/whats-changing.mdx", "body")).toEqual([]);
  });

  it("holds every copy file outside the inventory to full sentence coverage, and the inventory only shrinks", () => {
    const inventory = sentenceInventory();
    const c = guideConsumers();
    for (const kind of ["guides", "platforms", "playbooks"]) for (const f of readdirSync(`content/${kind}`).filter((x) => x.endsWith(".mdx"))) {
      const file = `content/${kind}/${f}`;
      const gaps = extractOccurrences(file, readFileSync(file, "utf8"))
        .filter((o: { field: string; sentence: string }) => routesFor(file, o.field, c).some((r: string) => !registeredFor(o.sentence, file, r, claims)));
      if (inventory.has(file)) expect(gaps.length, `${file} is fully registered: take it off scripts/gate/sentence-inventory.json`).toBeGreaterThan(0);
      else expect(gaps.map((o: { sentence: string }) => o.sentence), file).toEqual([]);
    }
  });

  it("keeps the inventory a subset of the trusted base: no new file joins it (Astra round 6, B5)", () => {
    let base = process.env.GATE_BASE ?? "";
    if (!base) {
      try { base = execFileSync("git", ["rev-parse", "--verify", "-q", "origin/ultimate"], { encoding: "utf8" }).trim(); } catch { /* reported below */ }
    }
    expect(base, "No base to compare with. Set GATE_BASE to the target commit, or run: git fetch origin ultimate").not.toBe("");
    const show = (path: string) => { try { return execFileSync("git", ["show", `${base}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; } };
    const baseInventory = show("scripts/gate/sentence-inventory.json");
    for (const file of sentenceInventory()) {
      expect(show(file), `${file} must already exist at the base to sit on the inventory`).not.toBeNull();
      if (baseInventory) expect(JSON.parse(baseInventory).notYetRegistered, `${file} joined the inventory`).toContain(file);
    }
  });

  it("passes on this branch against the real base: every sentence in a changed file is registered", () => {
    // CI sets GATE_BASE to the pull request's base commit (or the previous commit on a push). Locally it falls back
    // to origin/ultimate. A missing base is an error, never a silent pass.
    let base = process.env.GATE_BASE ?? "";
    if (!base) {
      try { base = execFileSync("git", ["rev-parse", "--verify", "-q", "origin/ultimate"], { encoding: "utf8" }).trim(); } catch { /* reported below */ }
    }
    expect(base, "No base to compare with. Set GATE_BASE to the target commit, or run: git fetch origin ultimate").not.toBe("");
    const out = execFileSync("node", ["scripts/gate/new-sentences.mjs", "--base", base, "--strict"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    expect(out).toContain("Every new sentence");
    expect(out).toContain(" 0 legacy sentence(s)");
  }, 60_000);
});
