import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { heldTexts, holder, liveCourseCopy, shownLines } from "./live-copy";

// Every string the course can show (rendered live from the sessions, in the core and the full build, by live-copy.ts)
// needs an age-group review in docs/reviews/. Read-aloud text joins reviewed lines, so it may only be built from
// reviewed lines, short reviewed labels and numbering.

const clean = (text: string) => text.normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();

function reviewedLines(): [string, string][] {
  const lines: [string, string][] = [];
  for (const file of readdirSync("docs/reviews")) {
    for (const line of readFileSync(`docs/reviews/${file}`, "utf8").split("\n")) {
      const m = /^- CLM-[\d-]+ approved for course [\w, -]+: (.+)$/.exec(clean(line));
      if (m) lines.push([m[1], file]);
    }
  }
  return lines;
}

describe("course age-group review coverage", () => {
  let sessions: Awaited<ReturnType<typeof liveCourseCopy>>["copy"] = [];
  const find = holder(heldTexts(reviewedLines()));
  const covered = (line: string) => find(line) !== null;
  beforeAll(async () => { ({ copy: sessions } = await liveCourseCopy()); }, 120000);

  it("finds a review for every line the course shows, on screen and on paper", () => {
    const missing: string[] = [];
    sessions.forEach((s, i) => {
      // Every build: wording shown only when the learning features are off is checked too.
      for (const line of shownLines(s)) if (!covered(line)) missing.push(`session ${i + 1}: ${line}`);
    });
    expect(missing).toEqual([]);
  });

  it("builds every read-aloud line only from reviewed text", () => {
    const missing: string[] = [];
    sessions.forEach((s, i) => {
      const speech = [...s.byRoute, ...(s.coreOnly ?? [])].flatMap(r => r.playerAndSpeech ?? []);
      for (const line of new Set(speech)) {
        if (/\p{L}{2}/u.test(line) && !covered(line)) missing.push(`session ${i + 1}: ${line}`);
      }
    });
    expect(missing).toEqual([]);
  });

  it("covers every course route: held drafts through the course copy, every other page by rendering it", async () => {
    // Every route under app/course, found by Vite at test time. A new page is checked without anyone adding it here.
    const modules = import.meta.glob("../../app/course/**/page.tsx");
    const pages = Object.keys(modules).map(key => key.replace("../../", "").replace(/\/page\.tsx$/, ""));
    // Held drafts render from draft.tsx; the live course copy holds their every line (tests above).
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
      // A link inside a sentence is part of that sentence, so it is checked as one line. Links side by side are separate lines.
      const lines = main.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<\/a>(\s*)<a\b/g, "</a><br>$1<a").replace(/<\/?a\b[^>]*>/g, "").split(/<[^>]+>/)
        .map(text => clean(text.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")));
      for (const line of new Set(lines)) if (/\p{L}{2}/u.test(line) && !covered(line)) missing.push(`${dir}: ${line}`);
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
