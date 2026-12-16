import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function run(batch: unknown) {
  return spawnSync(process.execPath, ["scripts/release-metrics.mjs"], {
    input: typeof batch === "string" ? batch : JSON.stringify(batch),
    encoding: "utf8",
  });
}

function report(batch: unknown) {
  const result = run(batch);
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}

const empty = { tasks: [], drills: [], deliveries: [] };
const firstAcceptance = { at: "2026-12-15T00:30:00Z", reviewerId: 2, reopened: true };
const delivery = {
  id: 13579, builderId: 1, startedAt: "2026-12-14T23:00:00Z",
  firstAcceptance, reviewerMinutes: 45,
};

describe("offline release metrics", () => {
  it("keeps failed tasks in the timing sample and reports drills separately", () => {
    const tasks = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1, durationMs: (20 - i) * 10, failed: i === 0,
    }));
    const drills = [
      { id: 1, durationMs: 500, recovered: false },
      { id: 2, durationMs: 300, recovered: true },
    ];
    const result = report({ ...empty, tasks, drills });
    expect(result.tasks).toEqual({ count: 20, failed: 1, meanMs: 105, p95Ms: 190 });
    expect(result.drills).toEqual({ count: 2, failed: 1, recovered: 1, meanRecoveryMs: 300 });
  });

  it("counts first independent acceptances once and includes effort on pending work", () => {
    const deliveries = [
      delivery,
      { ...delivery, id: 2, firstAcceptance: { ...firstAcceptance, at: "2026-12-14T23:30:00Z", reopened: false }, reviewerMinutes: 20 },
      { ...delivery, id: 3, firstAcceptance: null, reviewerMinutes: 10 },
    ];
    expect(report({ ...empty, deliveries })).toEqual({
      tasks: { count: 0, failed: 0, meanMs: null, p95Ms: null },
      drills: { count: 0, failed: 0, recovered: 0, meanRecoveryMs: null },
      deliveries: {
        count: 3, independentlyAccepted: 2, pendingFirstAcceptance: 1,
        meanHoursToFirstIndependentAcceptance: 1, reopened: 1, reopenRate: 0.5, reviewerHours: 1.25,
      },
    });
  });

  it("does not turn absent evidence into a zero rate or a successful drill", () => {
    const result = report({
      ...empty, drills: [{ id: 1, durationMs: 0, recovered: false }],
      deliveries: [{ ...delivery, firstAcceptance: null, reviewerMinutes: 0 }],
    });
    expect(result.drills).toEqual({ count: 1, recovered: 0, failed: 1, meanRecoveryMs: null });
    expect(result.deliveries.meanHoursToFirstIndependentAcceptance).toBeNull();
    expect(result.deliveries.reopenRate).toBeNull();
  });

  it("recovers the same totals from an intact copy after a truncated batch", () => {
    const backup = JSON.stringify({
      ...empty, tasks: [{ id: 1, durationMs: 0, failed: true }], deliveries: [delivery],
    });
    const baseline = report(backup);
    const start = performance.now();
    const interrupted = run(backup.slice(0, -1));
    expect(interrupted.status).toBe(2);
    expect(interrupted.stdout).toBe("");
    expect(report(backup)).toEqual(baseline);
    const durationMs = Math.ceil(performance.now() - start);
    const result = report({ ...empty, drills: [{ id: 1, recovered: true, durationMs }] });
    expect(result.drills).toEqual({ count: 1, recovered: 1, failed: 0, meanRecoveryMs: durationMs });
  });

  it("rejects invalid batches without echoing input or emitting partial metrics", () => {
    for (const batch of [
      "private-invalid-json", {}, { ...empty, email: "private" },
      { ...empty, tasks: [{ id: 1, durationMs: -1, failed: false }] },
      { ...empty, tasks: [1, 2].map(id => ({ id, durationMs: Number.MAX_SAFE_INTEGER, failed: false })) },
      { ...empty, drills: [{ id: 1, durationMs: 5, recovered: "false" }] },
      { ...empty, deliveries: [delivery, delivery] },
      ...[
        { reviewerMinutes: -1 }, { reviewerMinutes: "45" }, { notes: "private" },
        { firstAcceptance: { ...firstAcceptance, reviewerId: delivery.builderId } },
        { firstAcceptance: { ...firstAcceptance, at: "2026-12-14T22:59:59Z" } },
        { startedAt: "2026-02-31T12:00:00Z" },
      ].map(change => ({ ...empty, deliveries: [{ ...delivery, ...change }] })),
    ]) {
      const result = run(batch);
      expect(result.status).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Invalid release metrics");
      expect(result.stderr).not.toContain("private");
    }
  });
});
