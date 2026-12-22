/**
 * Records the exact verdict, per mode, of every calm regression probe that has none yet and of every case in
 * the public development sets, so tests/check-anything/regression.test.ts can catch any drift.
 * Run with: npx vite-node scripts/check-anything/record-verdicts.ts [--all]
 * --all re-records every verdict; only use it after reading the diff of each change it makes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { checkText } from "../../features/check-anything/logic/check";
import { checkRelease, modelFor } from "../../features/check-anything/release";

const dir = "evaluation/check-anything/";
const all = process.argv.includes("--all");
const verdict = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader, model: modelFor(reader) }).verdict;
const both = (text: string) => ({ reader: verdict(text, true), rules: verdict(text, false) });

const gate = JSON.parse(readFileSync(`${dir}regression.json`, "utf8"));
for (const probe of gate.probes) if (probe.expect !== "warn" && (all || !probe.verdict)) probe.verdict = both(probe.text);
writeFileSync(`${dir}regression.json`, `${JSON.stringify(gate, null, 1)}\n`);

const snapshot: Record<string, Record<string, { reader: string; rules: string }>> = {};
for (const file of gate.devSets as string[]) {
  const { cases } = JSON.parse(readFileSync(`${dir}${file}`, "utf8")) as { cases: { id: string; text?: unknown; format: string }[] };
  snapshot[file] = {};
  for (const c of cases) if (c.format !== "call" && typeof c.text === "string") snapshot[file][c.id] = both(c.text);
}
writeFileSync(`${dir}${gate.devVerdicts}`, `${JSON.stringify(snapshot, null, 1)}\n`);
console.log("recorded");
