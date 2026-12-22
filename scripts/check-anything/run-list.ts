/**
 * Runs a list of messages through the checker as it ships, and prints for each one its id, its verdict and whether the
 * sextortion routes are shown. It never prints the message text, so it can be run on a sealed set.
 *   npx vite-node scripts/check-anything/run-list.ts <messages.jsonl> [--today 2026-12-22]
 * Each input line is {"id": "...", "text": "..."}. Each output line is {"id": "...", "verdict": "...", "routes": true}.
 */
import { readFileSync } from "node:fs";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkRelease } from "../../features/check-anything/release";
import { showsSextortionRoutes } from "../../features/check-anything/ui/next-step";

export interface ListResult { id: string; verdict: string; routes: boolean }

export function runList(messages: { id: string; text: string }[], today = new Date().toISOString().slice(0, 10)): ListResult[] {
  return messages.map(({ id, text }) => {
    const outcome = checkText(text, checkRelease, { today, mode: checkMode });
    return { id, verdict: outcome.verdict, routes: showsSextortionRoutes(outcome) };
  });
}

// Runs only when given a file, like evaluate.ts, so runList() can be imported on its own.
const args = process.argv.slice(2);
const path = args.find((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--today" && /\.jsonl?$/i.test(arg));
if (path) {
  const todayAt = args.indexOf("--today");
  const messages = readFileSync(path, "utf8").split("\n").filter((line) => line.trim()).map((line, i) => {
    const row = JSON.parse(line) as { id?: unknown; text?: unknown };
    if (typeof row.text !== "string") throw new Error(`line ${i + 1}: no text`);
    return { id: typeof row.id === "string" || typeof row.id === "number" ? String(row.id) : `line-${i + 1}`, text: row.text };
  });
  for (const result of runList(messages, todayAt >= 0 ? args[todayAt + 1] : undefined)) console.log(JSON.stringify(result));
}
