import type { Commitment } from "../state";

const editableFields = ["category", "billedBy", "amount", "interval", "followUp"] as const;

/** Merge an open form's edits, not its stale unchanged fields, into the latest record. */
export function mergeCommitmentEdit(before: Commitment, edited: Commitment, current: Commitment): Commitment {
  if (before.id !== current.id || edited.id !== current.id) throw new Error("The commitment changed");
  let next = { ...current };
  let billingChanged = false;
  for (const field of editableFields) {
    if (edited[field] === before[field]) continue;
    if (current[field] !== before[field] && current[field] !== edited[field]) {
      throw new Error("This detail changed in another tab. Reopen the form before editing it.");
    }
    if (current[field] !== edited[field]) {
      next = { ...next, [field]: edited[field] };
      if (field !== "followUp") billingChanged = true;
    }
  }
  return { ...next, stage: billingChanged ? "uncertain" : current.stage };
}
