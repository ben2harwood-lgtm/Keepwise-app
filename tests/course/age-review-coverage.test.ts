import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Every string the course can render (content/claims/course-copy.json, which publication.test.ts keeps equal to the
// real render with every feature on) needs an age-group review in docs/reviews/. Read-aloud text joins reviewed lines,
// so it may only be built from reviewed lines, short reviewed labels and numbering.

const clean = (text: string) => text.normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
const quotes = (text: string) => text.replace(/'/g, "’").replace(/"/g, "”");

function approvedLines(): Set<string> {
  const lines = new Set<string>();
  for (const file of readdirSync("docs/reviews")) {
    for (const line of readFileSync(`docs/reviews/${file}`, "utf8").split("\n")) {
      const m = /^- CLM-[\d-]+ approved for course [\w, -]+: (.+)$/.exec(clean(line));
      if (m) lines.add(quotes(m[1]));
    }
  }
  for (const line of [...lines]) {
    // A numbered title is also read without its number, which the separators skip.
    if (/^\d+\. /.test(line)) lines.add(line.replace(/^\d+\. /, ""));
    // A short label can be read with or without its full stop.
    if (line.length < 12 && line.endsWith(".")) lines.add(line.slice(0, -1));
    // "Try message 1 again." is reviewed as a template for any message number.
    if (line === "Try message 1 again.") for (let n = 2; n < 10; n++) lines.add(`Try message ${n} again.`);
  }
  return lines;
}

const SEP = /(?:[_\s·:,.—–\-()“”"!?]|\d+\.(?!\d)|\[\d+\])*/y;

function coverage(approved: Set<string>) {
  const all = [...approved].join("\n");
  const byStart = new Map<string, string[]>();
  for (const line of approved) byStart.set(line.slice(0, 2), [...(byStart.get(line.slice(0, 2)) ?? []), line]);
  const skip = (text: string, i: number) => { SEP.lastIndex = i; SEP.exec(text); return SEP.lastIndex; };
  return (raw: string, allowPieces: boolean) => {
    const text = quotes(clean(raw));
    if (approved.has(text)) return true;
    const memo = new Map<number, boolean>();
    const from = (start: number): boolean => {
      const i = skip(text, start);
      if (i >= text.length) return true;
      if (memo.has(i)) return memo.get(i)!;
      memo.set(i, false);
      let ok = (byStart.get(text.slice(i, i + 2)) ?? []).some(line => text.startsWith(line, i) && from(i + line.length));
      // Part of a reviewed line, cut where a word or sentence ends.
      for (let j = text.length; !ok && allowPieces && j > i + 7; j--) {
        const end = j === text.length || !/[\p{L}\p{N}]/u.test(text[j]);
        if ((end && /[\p{L}\p{N}]/u.test(text[j - 1])) || /[.?!”’]/.test(text[j - 1])) ok = all.includes(text.slice(i, j)) && from(j);
      }
      memo.set(i, ok);
      return ok;
    };
    return from(0);
  };
}

type Session = { player?: string[]; paper?: string[]; other?: string[]; corePaper?: string[]; corePlayer?: string[];
  byRoute: { route: string; json: unknown; playerAndSpeech?: string[] }[] };
const SKIP = new Set(["outcome", "kind", "href", "id", "route", "fingerprint", "source"]);
function strings(value: unknown, key?: string): string[] {
  if (typeof value === "string") return SKIP.has(key ?? "") ? [] : [value];
  if (Array.isArray(value)) return value.flatMap(v => strings(v, key));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, k));
  return [];
}

describe("course age-group review coverage", () => {
  const sessions: Session[] = JSON.parse(readFileSync("content/claims/course-copy.json", "utf8")).courseCopy;
  const covered = coverage(approvedLines());

  it("finds a review for every line the course shows, on screen and on paper", () => {
    const missing: string[] = [];
    sessions.forEach((s, i) => {
      const shown = [s.player, s.paper, s.other, s.corePaper, s.corePlayer].flatMap(list => list ?? [])
        .concat(s.byRoute.flatMap(r => strings(typeof r.json === "string" ? JSON.parse(r.json) : r.json)));
      for (const line of new Set(shown)) {
        if (/\p{L}{2}/u.test(line) && !covered(line, true)) missing.push(`session ${i + 1}: ${line}`);
      }
    });
    expect(missing).toEqual([]);
  });

  it("builds every read-aloud line only from reviewed text", () => {
    const missing: string[] = [];
    sessions.forEach((s, i) => {
      for (const line of new Set(s.byRoute.flatMap(r => r.playerAndSpeech ?? []))) {
        if (/\p{L}{2}/u.test(line) && !covered(line, true)) missing.push(`session ${i + 1}: ${line}`);
      }
    });
    expect(missing).toEqual([]);
  });

  it("covers every course route: held drafts through the course copy, every other page by rendering it", async () => {
    // Every route under app/course, found by Vite at test time. A new page is checked without anyone adding it here.
    const modules = import.meta.glob("../../app/course/**/page.tsx");
    const pages = Object.keys(modules).map(key => key.replace("../../", "").replace(/\/page\.tsx$/, ""));
    // Held drafts render from draft.tsx; content/claims/course-copy.json holds their every line (tests above).
    const drafts = ["app/course/[session]", "app/course/[session]/paper", "app/course/the-voice-and-the-ask", "app/course/the-voice-and-the-ask/paper"];
    const others = pages.filter(dir => !existsSync(join(dir, "draft.tsx")));
    expect(pages.filter(dir => existsSync(join(dir, "draft.tsx"))).sort()).toEqual([...drafts].sort());
    expect(others.sort()).toContain("app/course");
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    const missing: string[] = [];
    for (const dir of others) {
      expect(dir, "a dynamic route needs its own coverage").not.toMatch(/\[/);
      const { default: Page } = (await modules[`../../${dir}/page.tsx`]()) as { default: () => React.ReactElement };
      const html = renderToStaticMarkup(React.createElement(Page));
      // Only the page's own content: the site header and footer are not course wording.
      const main = /<main[\s\S]*<\/main>/.exec(html)?.[0] ?? html;
      // A link inside a sentence is part of that sentence, so it is checked as one line.
      const lines = main.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<\/?a\b[^>]*>/g, "").split(/<[^>]+>/)
        .map(text => clean(text.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")));
      for (const line of new Set(lines)) if (/\p{L}{2}/u.test(line) && !covered(line, true)) missing.push(`${dir}: ${line}`);
    }
    vi.unstubAllEnvs();
    expect(missing).toEqual([]);
  });

  it("knows the review files are in the format the claims check reads", () => {
    for (const file of readdirSync("docs/reviews")) {
      expect(file).toMatch(/^[\w-][\w.-]*\.md$/);
      const text = readFileSync(`docs/reviews/${file}`, "utf8");
      for (const label of ["Reviewer", "Author", "Date"]) expect(text.match(new RegExp(`^${label}: `, "gm"))).toHaveLength(1);
    }
  });
});
