import { describe, expect, it } from "vitest";
import { mergeCommitmentEdit } from "../../../features/real-cost-lab/logic/edit";
import type { Commitment } from "../../../features/real-cost-lab/state";

// Private synthetic commitments, 2026-12-04. Reports are manual, never provider observations.
const before: Commitment = {
  id: "1a34e678-1234-4321-a234-1234567890ab", category: "game", billedBy: "apple",
  amount: 499, interval: "month", followUp: null, stage: "uncertain",
};

describe("open commitment form three-way edits", () => {
  it("preserves the latest annual billing and manual confirmation when only a reminder is edited", () => {
    const current: Commitment = { ...before, interval: "year", stage: "confirmation-seen" };
    expect(mergeCommitmentEdit(before, { ...before, followUp: "2027-01-10" }, current))
      .toEqual({ ...current, followUp: "2027-01-10" });
    expect(current).toEqual({ ...before, interval: "year", stage: "confirmation-seen" });
  });

  it("preserves all latest fields on an unchanged save, including a newer reminder and report", () => {
    const current: Commitment = { ...before, category: "audio", billedBy: "google", amount: 601,
      interval: "year", followUp: "2027-03-04", stage: "request-made" };
    expect(mergeCommitmentEdit(before, before, current)).toEqual(current);
  });

  it("applies a material edit while preserving independent newer fields and invalidating the report", () => {
    const current: Commitment = { ...before, interval: "year", followUp: "2027-03-04", stage: "confirmation-seen" };
    expect(mergeCommitmentEdit(before, { ...before, amount: 525 }, current))
      .toEqual({ ...current, amount: 525, stage: "uncertain" });
  });

  it.each([
    { category: "audio" }, { billedBy: "google" }, { amount: 525 }, { amount: null }, { interval: "year" },
  ] as Partial<Commitment>[])("invalidates only a material change applied to the latest billing facts: %j", (patch) => {
    const current: Commitment = { ...before, stage: "confirmation-seen" };
    expect(mergeCommitmentEdit(before, { ...before, ...patch }, current))
      .toEqual({ ...current, ...patch, stage: "uncertain" });
    const converged: Commitment = { ...current, ...patch };
    expect(mergeCommitmentEdit(before, { ...before, ...patch }, converged)).toEqual(converged);
  });

  it.each([
    [{ amount: 525 }, { amount: 601 }],
    [{ interval: "week" }, { interval: "year" }],
    [{ category: "video" }, { category: "audio" }],
    [{ billedBy: "google" }, { billedBy: "direct" }],
    [{ followUp: "2027-01-10" }, { followUp: "2027-02-10" }],
  ] as [Partial<Commitment>, Partial<Commitment>][])("rejects competing edits to the same field without mutating latest state", (edit, newer) => {
    const current: Commitment = { ...before, ...newer, stage: "confirmation-seen" };
    expect(() => mergeCommitmentEdit(before, { ...before, ...edit }, current)).toThrow(/another tab/);
    expect(current).toEqual({ ...before, ...newer, stage: "confirmation-seen" });
  });

  it("can remove an optional reminder without invalidating a manual confirmation", () => {
    const original: Commitment = { ...before, followUp: "2027-01-10" };
    expect(mergeCommitmentEdit(original, { ...original, followUp: null }, { ...original, stage: "confirmation-seen" }))
      .toEqual({ ...before, stage: "confirmation-seen" });
  });

  it("never imports a form's stage or applies a form to a different identity", () => {
    expect(mergeCommitmentEdit(before, { ...before, stage: "confirmation-seen" }, before)).toEqual(before);
    const other: Commitment = { ...before, id: "2a34e678-1234-4321-a234-1234567890ab" };
    expect(() => mergeCommitmentEdit(before, before, other)).toThrow(/commitment changed/);
    expect(() => mergeCommitmentEdit(before, other, before)).toThrow(/commitment changed/);
  });
});
