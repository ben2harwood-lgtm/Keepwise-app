import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LeaveNow } from "../../features/something-happened/ui/leave";
import { tabTitle } from "../../lib/member/tab-titles";
import { MemberFrame } from "../../lib/member/ui";

// What a press does is tried in a browser: tests/free-tools/leave-page.mjs and browser.mjs here.
it("puts the quick exit before everything else on the page, ready before the scripts are", () => {
  const html = renderToStaticMarkup(<MemberFrame title="Title" first={<LeaveNow />}>Words</MemberFrame>);
  expect(html.indexOf("window.kwEarlyLeave=")).toBeGreaterThan(-1);
  expect(html.indexOf("window.kwEarlyLeave=")).toBeLessThan(html.indexOf("data-leave=\"\""));
  expect(html.indexOf("Leave this page now")).toBeLessThan(html.indexOf("<h1"));
});

// Read from every feature's own file, because the index the tests build holds only the ones that are open.
it("gives nothing away in the tab's title", async () => {
  const root = join(process.cwd(), "features");
  const slugs = readdirSync(root).filter((slug) => existsSync(join(root, slug, "manifest.ts")));
  const titles = await Promise.all(slugs.map(async (slug) => tabTitle(slug, (await import(`../../features/${slug}/manifest.ts`)).manifest.title)));
  expect(slugs).toEqual(expect.arrayContaining(["something-happened", "monitoring-apps"]));
  expect(new Set(titles).size).toBe(slugs.length);
  for (const title of titles) expect(title).not.toMatch(/scam|bull(?:y|ied)|picture|happened|monitor|abuse|threat|blackmail/i);
  expect(readFileSync("app/library/x/[feature]/page.tsx", "utf8")).toContain("title: tabTitle(feature, title)");
});
