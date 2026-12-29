import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LeaveNow } from "../../features/something-happened/ui/leave";
import { tabTitle } from "../../lib/member/tab-titles";

const at = vi.hoisted(() => ({ path: "/library/x/something-happened" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));

// What a press does is tried in a browser: tests/free-tools/leave-page.mjs and browser.mjs here.
it("puts the quick exit on this page only, ready before the scripts are", () => {
  const html = () => renderToStaticMarkup(<LeaveNow path="/library/x/something-happened" />);
  expect(html().indexOf("window.kwEarlyLeave=")).toBeGreaterThan(-1);
  expect(html().indexOf("window.kwEarlyLeave=")).toBeLessThan(html().indexOf("data-leave=\"\""));
  expect(html()).toContain("Leave this page now");
  at.path = "/library/household";
  expect(html()).toBe("");
});

// A template is inside its layout, so the sign-in check, which makes the page inert, never covers what the layout draws itself.
it("keeps the quick exit outside the sign-in check, above the page (roll-61 Q03 J01-1)", () => {
  const layout = readFileSync("app/library/layout.tsx", "utf8");
  expect(layout.indexOf("<LeaveNow ")).toBeGreaterThan(-1);
  expect(layout.indexOf("<LeaveNow ")).toBeLessThan(layout.indexOf("<aside"));
  expect(layout).toMatch(/getCapability\("something-happened", process\.env\.LAUNCH_ALL === "1"\) && <LeaveNow /);
  expect(readFileSync("app/library/template.tsx", "utf8")).toContain("BrowserTemplate");
  expect(readFileSync("app/library/x/[feature]/page.tsx", "utf8")).not.toContain("LeaveNow");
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
