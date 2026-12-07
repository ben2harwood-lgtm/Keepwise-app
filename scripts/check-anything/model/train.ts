/**
 * Trains the Check anything scoring model: L2-regularised logistic regression by full-batch gradient descent.
 * Training data must be public material only (evaluation/check-anything/model/corpus/*.json, each item with a
 * source URL). Our dev sets and holdouts are never trained on; they are the test split. Sealed sets are never read.
 * Run: npx vite-node scripts/check-anything/model/train.ts --out features/check-anything/model/weights.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { checkText } from "../../../features/check-anything/logic/check";
import { checkRelease } from "../../../features/check-anything/release";
import { featuresFor } from "../../../features/check-anything/model/features";
import { scoreFeatures, type ScamModel } from "../../../features/check-anything/model/score";

interface Item { text: string; label: "scam" | "genuine"; source: string }
const dir = "evaluation/check-anything/model/corpus/";
const items: Item[] = readdirSync(dir).filter((f) => f.endsWith(".json"))
  .flatMap((f) => (JSON.parse(readFileSync(dir + f, "utf8")) as { items: Item[] }).items);
if (items.some((i) => !i.source)) throw new Error("every training item needs a public source");

const rows = items.map((i) => ({
  x: featuresFor(i.text, checkText(i.text, checkRelease, { today: "2026-12-07", mode: "preview", reader: true })),
  y: i.label === "scam" ? 1 : 0,
}));
const w: Record<string, number> = {};
const lambda = Number(process.argv[process.argv.indexOf("--l2") + 1] || 0.01) || 0.01;
const rate = 0.5;
const model: ScamModel = { version: new Date().toISOString().slice(0, 10), trainedOn: `${items.length} public items`, weights: w, thresholds: { warn: 0.5, soft: 0.25 } };
for (let epoch = 0; epoch < 400; epoch++) {
  const grad: Record<string, number> = {};
  for (const { x, y } of rows) {
    const err = scoreFeatures(model, x) - y;
    for (const [k, v] of x) grad[k] = (grad[k] ?? 0) + err * v;
  }
  for (const k of Object.keys(grad)) w[k] = (w[k] ?? 0) - rate * (grad[k] / rows.length + lambda * (k === "bias" ? 0 : w[k] ?? 0));
}
for (const k of Object.keys(w)) if (Math.abs(w[k]) < 1e-3) delete w[k];
const out = process.argv[process.argv.indexOf("--out") + 1];
if (out && out !== process.argv[1]) writeFileSync(out, `${JSON.stringify(model, null, 1)}\n`);
const top = Object.entries(w).filter(([k]) => !k.startsWith("h:")).sort((a, b) => b[1] - a[1]);
console.log(`trained on ${items.length}; named weights:`, top.map(([k, v]) => `${k}=${v.toFixed(2)}`).join(" "));
