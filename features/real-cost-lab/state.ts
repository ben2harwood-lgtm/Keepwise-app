import { integer, list, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";
import { maxRate } from "./logic/cost";

export const sliceKey = "real-cost-lab";
export const maxCommitments = 20;
export const categories = ["game", "video", "audio", "other"] as const;
export const billers = ["unknown", "apple", "google", "direct"] as const;
export const intervals = ["unknown", "week", "month", "year"] as const;
export const exitStages = ["uncertain", "route-found", "request-made", "confirmation-seen"] as const;

export type Commitment = {
  id: string;
  category: (typeof categories)[number];
  billedBy: (typeof billers)[number];
  amount: number | null;
  interval: (typeof intervals)[number];
  followUp: string | null;
  stage: (typeof exitStages)[number];
};

export function readCommitment(value: unknown): Commitment | null {
  return readRecord<Commitment>(value, {
    id: (entry) => typeof entry === "string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/.test(entry),
    category: oneOf(categories),
    billedBy: oneOf(billers),
    amount: nullable(integer(0, maxRate)),
    interval: oneOf(intervals),
    followUp: nullable(validDay),
    stage: oneOf(exitStages),
  });
}

export function readSlice(value: unknown): { commitments: Commitment[] } | null {
  const slice = readRecord<{ commitments: Commitment[] }>(value, {
    commitments: list((entry) => readCommitment(entry) !== null, maxCommitments),
  });
  if (!slice || new Set(slice.commitments.map((entry) => entry.id)).size !== slice.commitments.length) return null;
  return slice;
}
