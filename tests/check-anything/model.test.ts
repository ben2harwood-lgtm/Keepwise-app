import { describe, expect, it } from "vitest";
import { featuresFor } from "../../features/check-anything/model/features";
import { scoreFeatures, type ScamModel } from "../../features/check-anything/model/score";

const empty = { signals: [], links: [], requests: [] };

describe("scoring model scaffold", () => {
  it("names cue features so each weight can be explained", () => {
    const f = featuresFor("x", { ...empty, signals: [{ id: "asks-for-code", level: "warning", start: 0, end: 1 }] as never });
    expect(f.get("cue:asks-for-code:warning")).toBe(1);
    expect(f.get("bias")).toBe(1);
  });
  it("hashes words and pairs, folding money, numbers and links", () => {
    const a = featuresFor("Pay £1.99 at https://x.example now", empty);
    const b = featuresFor("Pay £250 at www.y.example now", empty);
    expect([...a.keys()].sort()).toEqual([...b.keys()].sort());
  });
  it("scores with a logistic over the weights", () => {
    const model: ScamModel = { version: "t", trainedOn: "t", weights: { bias: 0, "cue:asks-for-code:warning": 3 }, thresholds: { warn: 0.5, soft: 0.25 } };
    expect(scoreFeatures(model, new Map([["bias", 1]]))).toBeCloseTo(0.5);
    expect(scoreFeatures(model, new Map([["bias", 1], ["cue:asks-for-code:warning", 1]]))).toBeGreaterThan(0.9);
  });
});
