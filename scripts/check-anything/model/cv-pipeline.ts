/** 5-fold cross-validation of the whole engine with and without the model, on the training corpus only. Run with vite-node. */
import { createHash } from "node:crypto";
import { scamModel } from "../../../features/check-anything/model/weights.generated";
import { readFileSync } from "node:fs";
import { checkText } from "../../../features/check-anything/logic/check";
import { checkRelease } from "../../../features/check-anything/release";
import { featuresFor } from "../../../features/check-anything/model/features";
import { scoreFeatures } from "../../../features/check-anything/model/score";
import { readdirSync } from "node:fs";
const dir = "evaluation/check-anything/model/corpus/";
const items = readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort()
  .flatMap((f) => readFileSync(dir + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)));
const opts = { today: "2026-12-11", mode: "preview" as const, reader: true };
const rows = items.map((i:any)=>({ i, x: featuresFor(i.text, checkText(i.text, checkRelease, opts)), y: i.label==="scam"?1:i.label==="check-first"?0.5:0 }));
function train(set:any[]) { const w:any={}; const m:any={weights:w}; for (let e=0;e<300;e++){ const g:any={}; for (const {x,y} of set){ const err=scoreFeatures(m,x)-y; for (const [k,v] of x) g[k]=(g[k]??0)+err*v;} for (const k of Object.keys(g)) w[k]=(w[k]??0)-0.5*(g[k]/set.length+0.003*(k==="bias"?0:w[k]??0)); } return w; }
const fold=(id:string)=>createHash("sha256").update(id).digest()[0]%5;
const thr = scamModel.thresholds;
const tally:any={};
for (const reader of [true,false]) {
 const res:any = { base:{}, model:{} };
 for (let k=0;k<5;k++){ const w=train(rows.filter(r=>fold(r.i.id)!==k)); const model={version:"",trainedOn:"",weights:w,thresholds:thr};
  for (const r of rows.filter(r=>fold(r.i.id)===k)) for (const [name,m] of [["base",undefined],["model",model]] as const) {
    const v = checkText(r.i.text, checkRelease, { ...opts, reader, model: m as any }).verdict; const key=`${r.i.label}:${v}`; res[name][key]=(res[name][key]??0)+1; } }
 console.log(reader?"reader":"rules", JSON.stringify(res));
}
