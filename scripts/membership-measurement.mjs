// Offline only. Frozen counting rules and input example in docs/membership-measurement.md.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { addDays } from "../lib/billing/uk-days.mjs";

// Load the shared TS validators without Node's package-type warning on stderr.
const { integer, nullable, readRecord, validDay } = createRequire(import.meta.url)("../contracts/primitives.ts");
const count = nullable(integer(0, Number.MAX_SAFE_INTEGER));
const metrics = { eligibleArrivals: count, purchases: count, refunds: count, usefulReturns: count };
const keys = Object.keys(metrics);

function report(raw) {
  const input = JSON.parse(raw);
  // No permitted key or date contains whitespace. Require plain JSON integers and
  // reject duplicate keys or rounded fractions that JSON.parse would silently hide.
  if (JSON.stringify(input) !== raw.replace(/\s/g, "")) throw new Error("Ambiguous JSON");
  const batch = readRecord(input, {
    version: value => value === 1, from: validDay, through: validDay, days: Array.isArray,
  });
  if (!batch || !batch.days.length || batch.from > batch.through) throw new Error("Invalid window");

  const { version, from, through, days } = batch;
  const counts = {};
  for (const key of keys) counts[key] = 0;
  for (const [index, row] of days.entries()) {
    if (!readRecord(row, { day: validDay, ...metrics }) || row.day !== addDays(from, index)) {
      throw new Error("Invalid day");
    }
    for (const key of keys) {
      counts[key] = counts[key] === null || row[key] === null ? null : counts[key] + row[key];
      if (!count(counts[key])) throw new Error("Invalid total");
    }
  }
  if (days.at(-1).day !== through) throw new Error("Incomplete window");
  return { version, from, through, attribution: "unknown", counts };
}

try {
  console.log(JSON.stringify(report(readFileSync(0, "utf8")), null, 2));
} catch {
  // Parser errors can include private input. Never print them or partial results.
  console.error("Invalid membership counts. See docs/membership-measurement.md.");
  process.exitCode = 2;
}
