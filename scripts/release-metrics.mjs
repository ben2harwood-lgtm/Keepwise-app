// Node 24. Run node scripts/release-metrics.mjs < batch.json for one reporting window.
// Use anonymous, batch-local positive integers for IDs. No names, logs or household data.
// Example (synthetic):
// {
//   "tasks": [{"id":1,"durationMs":120,"failed":false}],
//   "drills": [{"id":1,"durationMs":350,"recovered":true}],
//   "deliveries": [{"id":1,"builderId":1,"startedAt":"2026-12-01T08:00:00Z",
//     "firstAcceptance":{"at":"2026-12-01T09:00:00Z","reviewerId":2,"reopened":false},
//     "reviewerMinutes":15}]
// }
// One row per task attempt, drill or delivery. Time drills from simulated failure to
// verified recovery or abandonment. Record firstAcceptance as null until independently
// accepted. Keep that first decision if reopened. Include all review rounds in minutes.
// The operator verifies acceptance evidence and distinct actors before assigning IDs.
// Output is descriptive only. Exit 0 means the batch was valid, even if tasks failed.
import { readFileSync } from "node:fs";
import { boolean, integer, nullable, readRecord, utcTime } from "../contracts/primitives.ts";

const id = integer(1, Number.MAX_SAFE_INTEGER);
const elapsed = integer(0, Number.MAX_SAFE_INTEGER);

function rows(fields) {
  return values => {
    if (!Array.isArray(values)) return false;
    const seen = new Set();
    for (const row of values) {
      if (!readRecord(row, fields) || seen.has(row.id)) return false;
      seen.add(row.id);
    }
    return true;
  };
}

function sum(values) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(total)) throw new Error("Invalid total");
  return total;
}

function mean(values) {
  return values.length ? sum(values) / values.length : null;
}

function aggregate(input) {
  const batch = readRecord(input, {
    tasks: rows({ id, durationMs: elapsed, failed: boolean }),
    drills: rows({ id, durationMs: elapsed, recovered: boolean }),
    deliveries: rows({
      id, builderId: id, startedAt: utcTime, reviewerMinutes: elapsed,
      firstAcceptance: nullable(value => readRecord(value, { at: utcTime, reviewerId: id, reopened: boolean }) !== null),
    }),
  });
  if (!batch) throw new Error("Invalid batch");

  const { tasks, drills, deliveries } = batch;
  const durations = tasks.map(task => task.durationMs).sort((a, b) => a - b);
  const recovered = drills.filter(drill => drill.recovered);
  const acceptanceTimes = [];
  let reopened = 0;
  for (const { startedAt, builderId, firstAcceptance } of deliveries) {
    if (!firstAcceptance) continue;
    const duration = Date.parse(firstAcceptance.at) - Date.parse(startedAt);
    if (duration < 0 || builderId === firstAcceptance.reviewerId) throw new Error("Invalid acceptance");
    acceptanceTimes.push(duration);
    if (firstAcceptance.reopened) reopened++;
  }
  const accepted = acceptanceTimes.length;
  return {
    tasks: {
      count: tasks.length,
      failed: tasks.filter(task => task.failed).length,
      meanMs: mean(durations),
      p95Ms: durations[Math.ceil(durations.length * 0.95) - 1] ?? null,
    },
    drills: {
      count: drills.length,
      failed: drills.length - recovered.length,
      recovered: recovered.length,
      meanRecoveryMs: mean(recovered.map(drill => drill.durationMs)),
    },
    deliveries: {
      count: deliveries.length,
      independentlyAccepted: accepted,
      pendingFirstAcceptance: deliveries.length - accepted,
      meanHoursToFirstIndependentAcceptance: accepted ? mean(acceptanceTimes) / 3_600_000 : null,
      reopened,
      reopenRate: accepted ? reopened / accepted : null,
      reviewerHours: sum(deliveries.map(delivery => delivery.reviewerMinutes)) / 60,
    },
  };
}

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  console.log(JSON.stringify(aggregate(input), null, 2));
} catch {
  // JSON parser errors can include input fragments.
  console.error("Invalid release metrics batch. Check the schema in scripts/release-metrics.mjs.");
  process.exitCode = 2;
}
