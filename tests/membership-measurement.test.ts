import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function run(input: unknown) {
  return spawnSync(process.execPath, ["scripts/membership-measurement.mjs"], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
  });
}

const first = { day: "2026-03-28", eligibleArrivals: 10, purchases: 1, refunds: 0, usefulReturns: 2 };
const second = { day: "2026-03-29", eligibleArrivals: 5, purchases: 0, refunds: 3, usefulReturns: 4 };
const batch = { version: 1, from: first.day, through: second.day, days: [first, second] };

function rejected(input: unknown) {
  const result = run(input);
  expect(result.status).toBe(2);
  expect(result.stdout).toBe("");
  expect(result.stderr).toBe("Invalid membership counts. See docs/membership-measurement.md.\n");
}

describe("offline membership measurement", () => {
  it("reports just the window totals with unknown attribution, including refunds of earlier purchases", () => {
    const result = run(batch);
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      version: 1, from: first.day, through: second.day, attribution: "unknown",
      counts: { eligibleArrivals: 15, purchases: 1, refunds: 3, usefulReturns: 6 },
    });
  });

  it("withholds incomplete totals while preserving measured zeroes", () => {
    const result = run({ ...batch, days: [
      { ...first, eligibleArrivals: null, purchases: 0 },
      { ...second, usefulReturns: null },
    ] });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).counts).toEqual({
      eligibleArrivals: null, purchases: 0, refunds: 3, usefulReturns: null,
    });
  });

  it("rejects private fields, source labels, event rows and malformed JSON without echoing input", () => {
    rejected("private-invalid-json");
    rejected({ ...batch, campaign: "private" });
    rejected({ ...batch, attribution: "direct" });
    rejected({ ...batch, days: [first, { ...second, sessionId: "private" }] });
    rejected({ ...batch, days: [first, { type: "purchase", props: { email: "private" } }] });
  });

  it("requires the frozen version and exactly one row for each UK day in order", () => {
    rejected({ ...batch, version: 2 });
    rejected({ ...batch, from: "2026-02-30" });
    rejected({ ...batch, through: first.day });
    for (const days of [[], [second], [first], [first, first], [second, first]]) {
      rejected({ ...batch, days });
    }
    rejected({ ...batch, through: "2026-03-30", days: [first, { ...second, day: "2026-03-30" }] });
  });

  it("rejects missing, invalid and overflowing counts without a partial report", () => {
    for (const purchases of [undefined, -1, 0.5, "1", true, { id: "private" }, Number.MAX_SAFE_INTEGER + 1]) {
      rejected({ ...batch, days: [first, { ...second, purchases }] });
    }
    rejected({ ...batch, days: [first, { ...second, purchases: Number.MAX_SAFE_INTEGER }] });
  });

  it("rejects ambiguous JSON before duplicate keys or rounding can change a count", () => {
    const raw = JSON.stringify(batch);
    rejected(raw.replace('"purchases":1', '"purchases":"private","purchases":1'));
    rejected(raw.replace('"purchases":1', '"purchases":1.00000000000000001'));
  });
});
