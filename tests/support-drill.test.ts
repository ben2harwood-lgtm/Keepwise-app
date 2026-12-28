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

// The second recheck of deletion by email (J01).
const deletion = () => readFileSync(drill, "utf8").split("## Someone asks by email to delete an account")[1].replace(/\s+/g, " ");
it("never lets the inbox approve a deletion, and never writes to it before the outside check", () => {
  const text = deletion();
  expect(text).toContain("Never write to the inbox of the address they want deleted"); expect(text).toContain("Send the same words whether or not there is an account.");
  expect(text).toContain("A reply, a code sent to the inbox, the joining date and an invitation aren't enough");
  expect(text).not.toMatch(/reply with yes|sent back (?:the|our) code|type (?:code|approval|new|forms)\b|write only to this address/i);
});
it("deletes no form record by hand, only the listed messages, and never empties the whole Trash", () => {
  const text = deletion();
  expect(text).toContain("Look at each record in Supabase, but delete nothing there."); expect(text).toContain("Do only what Ben's approval covers");
  expect(text).toContain("Select only the messages Ben listed"); expect(text.match(/empty[^.]*Trash/g)).toEqual(["empty the whole Trash"]); expect(text).toContain("Never empty the whole Trash");
});
it("says only what was removed, and what was looked for when there was nothing", () => {
  const text = deletion();
  expect(text).toContain("Start with what the script says it removed"); expect(text).toContain("never that we hold nothing"); expect(text).not.toMatch(/We found no account|Nothing was found/);
});
