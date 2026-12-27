import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { expect, it } from "vitest";
import { isLaunchPath } from "../lib/launch";

const drill = "docs/launch/SUPPORT_DRILL.md";

it("gives each support case a route, a deputy task and an expected outcome", () => {
  const cases = readFileSync(drill, "utf8").split(/^## /m).slice(1);
  expect(cases.map(section => section.split("\n")[0])).toEqual([
    "Paid but locked",
    "Refund",
    "Lost browser data",
    "Incorrect correction",
    "Safeguarding or urgent help",
    "Someone asks by email to delete an account",
  ]);
  for (const section of cases) {
    expect(section).toMatch(/\[`\/[^\n`]+`\]\(/);
    expect(section).toMatch(/^\*\*Deputy\*\* [A-Z].+$/m);
    expect(section).toMatch(/^\*\*Expected outcome\*\* [A-Z].+$/m);
  }
});

it("links every drill route to its App Router source and resolves every file link", () => {
  const markdown = readFileSync(drill, "utf8");
  // Every path belongs in a Markdown link, with routes as the visible label.
  const link = /\[([^\]]+)\]\(([^)]+)\)/g;
  expect(markdown.replace(link, "")).not.toMatch(/\/[\w-]|\.(?:tsx?|md|json)\b/);
  for (const [, label, target] of markdown.matchAll(link)) {
    expect(statSync(resolve(dirname(drill), target)).isFile(), target).toBe(true);
    if (!label.includes("/")) continue;
    expect(label).toMatch(/^`\/[^\n`]+`$/);
    const route = label.slice(1, -1);
    expect(isLaunchPath(route), route).toBe(true);
    const file = route.startsWith("/api/") ? "route.ts" : "page.tsx";
    expect(target, route).toBe(`../../app${route}/${file}`);
  }
});
