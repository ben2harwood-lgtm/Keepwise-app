// The words typed into App Store Connect for the subscriptions: they fit Apple's limits and match the claims register.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "@/content/claims/register.json";

const doc = readFileSync("docs/launch/APPLE-SUBSCRIPTIONS.md", "utf8");
const rows = doc.split("## Words for App Store Connect")[1].split("\n## ")[0].split("\n")
  .map(line => line.split("|").map(cell => cell.trim())).filter(cells => cells[4]?.startsWith("CLM-"));

it("each line is the registered one, plain text, within Apple's limits", () => {
  expect(rows).toHaveLength(4);
  for (const [, where, words, count, id] of rows) {
    expect(claims.find(c => c.id === id)?.wording, id).toBe(words);
    expect(words.length, id).toBe(Number(count));
    expect(words, id).toMatch(/^[A-Za-z, ]+$/);
    expect(words.length, id).toBeLessThanOrEqual(/^Description/.test(where) ? 45 : 30);
  }
  // Apple asks for a different name for the app, the group and each subscription.
  const names = rows.filter(([, where]) => !/^Description/.test(where)).map(([, , words]) => words);
  expect(new Set(["KeepWise", ...names]).size).toBe(names.length + 1);
});
