/**
 * Trains the Check anything scoring model: L2-regularised logistic regression by full-batch gradient descent.
 * Training data is never written by the builder and never part of a test set: evaluation/check-anything/model/corpus/
 * holds *.jsonl files (one case per line: text, label scam | check-first | looks-ok) and *.json public sets
 * ({ items: [{ text, label: scam | genuine, source }] }). Our dev sets and holdouts are the test split; sealed sets
 * are never read.
 *
 * Labels: scam = 1, looks-ok/genuine = 0, check-first = 0.5 (a soft target: worth a look, not a scam).
 * Thresholds come from 5-fold cross-validation on the training data only, never from a test set. A new writer
 * raises false alarms several times over the cross-validated rate (sealed v4, 11 Dec: about 5x), so the targets
 * are low:
 *   warn = the lowest score that flags at most WARN_FALSE_ALARM of held-out looks-OK cases,
 *   soft = the lowest score that flags at most SOFT_FALSE_ALARM of them.
 * One model per engine configuration, because the structured reader adds features the phrase checks alone never
 * produce (Codex review of e1161bf). Run both:
 *   npx vite-node scripts/check-anything/model/train.ts --reader --out features/check-anything/model/weights-reader.generated.ts
 *   npx vite-node scripts/check-anything/model/train.ts --rules-only --out features/check-anything/model/weights-rules.generated.ts
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { checkText } from "../../../features/check-anything/logic/check";
import { checkRelease } from "../../../features/check-anything/release";
import { featuresFor } from "../../../features/check-anything/model/features";
import { scoreFeatures, type ScamModel } from "../../../features/check-anything/model/score";

const WARN_FALSE_ALARM = 0.02;
const SOFT_FALSE_ALARM = 0.10;
/** A second-look message with an independent cue is lifted to check-first at this score (between soft and warn). */
const LIFT_FALSE_ALARM = 0.045;
/** Messages where the rules found nothing but a bare ask need a stronger score to warn. */
const STRICT_FALSE_ALARM = 0.01;
/** Messages where the rules found nothing at all need the highest bar. */
const NONE_FALSE_ALARM = 0.003;
const EPOCHS = 300;
const RATE = 0.5;

type Label = "scam" | "check-first" | "looks-ok";
interface Item { id: string; text: string; label: Label; source: string }

const dir = "evaluation/check-anything/model/corpus/";
const files = readdirSync(dir).filter((f) => f.endsWith(".jsonl") || f.endsWith(".json")).sort();
const items: Item[] = files.flatMap((f) => {
  const raw = readFileSync(dir + f, "utf8");
  if (f.endsWith(".jsonl")) {
    return raw.split("\n").filter((line) => line.trim()).map((line) => {
      const row = JSON.parse(line) as { id: string; text: string; label: Label; split?: string };
      if (row.split !== "training-only") throw new Error(`${f} ${row.id}: not marked training-only`);
      return { id: row.id, text: row.text, label: row.label, source: f };
    });
  }
  return (JSON.parse(raw) as { items: { text: string; label: "scam" | "genuine"; source: string }[] }).items
    .map((row, i) => ({ id: `${f}#${i}`, text: row.text, label: row.label === "scam" ? "scam" : "looks-ok", source: row.source }));
});
if (items.some((i) => !i.source || typeof i.text !== "string" || !["scam", "check-first", "looks-ok"].includes(i.label))) {
  throw new Error("every training item needs text, a known label and a source");
}

const READER = process.argv.includes("--reader") ? true : process.argv.includes("--rules-only") ? false : (() => { throw new Error("pass --reader or --rules-only"); })();
const target = (label: Label) => (label === "scam" ? 1 : label === "check-first" ? 0.5 : 0);
const rows = items.map((i) => ({
  item: i,
  x: featuresFor(i.text, checkText(i.text, checkRelease, { today: "2026-12-11", mode: "preview", reader: READER })),
  y: target(i.label),
}));

function train(set: typeof rows, lambda: number): Record<string, number> {
  const w: Record<string, number> = {};
  const model: ScamModel = { version: "", trainedOn: "", weights: w, thresholds: { none: 1, strict: 1, warn: 1, soft: 1, lift: 1 } };
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    const grad: Record<string, number> = {};
    for (const { x, y } of set) {
      const err = scoreFeatures(model, x) - y;
      for (const [k, v] of x) grad[k] = (grad[k] ?? 0) + err * v;
    }
    for (const k of Object.keys(grad)) w[k] = (w[k] ?? 0) - RATE * (grad[k] / set.length + lambda * (k === "bias" ? 0 : w[k] ?? 0));
  }
  return w;
}

/** The lowest threshold at which at most `rate` of the looks-OK scores sit at or above it. */
function thresholdFor(okScores: number[], rate: number): number {
  const sorted = [...okScores].sort((a, b) => b - a);
  const allowed = Math.floor(sorted.length * rate);
  return Math.min(0.99, (sorted[allowed] ?? 0) + 1e-6);
}

// Deterministic folds from each item's id, so reruns agree.
const fold = (id: string) => createHash("sha256").update(id).digest()[0] % 5;
const lambda = Number(process.argv[process.argv.indexOf("--l2") + 1]) || 0.003;
const held: { label: Label; p: number }[] = [];
for (let k = 0; k < 5; k++) {
  const w = train(rows.filter((r) => fold(r.item.id) !== k), lambda);
  const m: ScamModel = { version: "", trainedOn: "", weights: w, thresholds: { none: 1, strict: 1, warn: 1, soft: 1, lift: 1 } };
  for (const r of rows.filter((r) => fold(r.item.id) === k)) held.push({ label: r.item.label, p: scoreFeatures(m, r.x) });
}
const ok = held.filter((h) => h.label === "looks-ok").map((h) => h.p);
const warn = thresholdFor(ok, WARN_FALSE_ALARM);
const soft = Math.min(warn, thresholdFor(ok, SOFT_FALSE_ALARM));
const lift = Math.max(soft, Math.min(warn, thresholdFor(ok, LIFT_FALSE_ALARM)));
const strict = Math.max(warn, thresholdFor(ok, STRICT_FALSE_ALARM));
const none = Math.max(strict, thresholdFor(ok, NONE_FALSE_ALARM));
const pct = (n: number, d: number) => `${((n / Math.max(d, 1)) * 100).toFixed(1)}%`;
const of = (label: Label) => held.filter((h) => h.label === label);
console.log(`items ${items.length} (${files.join(", ")}), l2 ${lambda}`);
console.log(`cross-validated thresholds: none ${none.toFixed(3)}, strict ${strict.toFixed(3)}, warn ${warn.toFixed(3)}, soft ${soft.toFixed(3)}`);
for (const label of ["scam", "check-first", "looks-ok"] as const) {
  const list = of(label);
  console.log(`  held-out ${label}: >= warn ${pct(list.filter((h) => h.p >= warn).length, list.length)}, >= soft ${pct(list.filter((h) => h.p >= soft).length, list.length)} (n=${list.length})`);
}

const weights = train(rows, lambda);
for (const k of Object.keys(weights)) {
  if (Math.abs(weights[k]) < 2e-3) delete weights[k];
  else weights[k] = Math.round(weights[k] * 1000) / 1000;
}
const model: ScamModel = {
  version: new Date().toISOString().slice(0, 10),
  trainedOn: `${items.length} training-only items, structured reader ${READER ? "on" : "off"}, lift at ${LIFT_FALSE_ALARM * 100}% held-out false alarms: ${files.join(", ")}`,
  weights,
  thresholds: { none: Math.round(none * 1000) / 1000, strict: Math.round(strict * 1000) / 1000, warn: Math.round(warn * 1000) / 1000, soft: Math.round(soft * 1000) / 1000, lift: Math.round(lift * 1000) / 1000 },
};
const outAt = process.argv.indexOf("--out");
if (outAt > 0) {
  const out = process.argv[outAt + 1];
  writeFileSync(out, out.endsWith(".ts")
    ? `// Generated by scripts/check-anything/model/train.ts. Do not edit by hand: retrain instead.\nimport type { ScamModel } from "./score";\n\nexport const ${READER ? "scamModelReader" : "scamModelRules"}: ScamModel = ${JSON.stringify(model)};\n`
    : `${JSON.stringify(model)}\n`);
}
const top = Object.entries(weights).filter(([k]) => !k.startsWith("h:")).sort((a, b) => b[1] - a[1]);
console.log(`named weights (${Object.keys(weights).length} total):`, top.map(([k, v]) => `${k}=${v.toFixed(2)}`).join(" "));
