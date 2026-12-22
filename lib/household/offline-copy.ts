import { claims } from "../trust/claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { isPreviewSite } from "../preview";

/** Store app offline plan wording (A4). Each line is a claim in content/claims/register.json. */
export const OFFLINE_PLAN_COPY = {
  chip: { id: "CLM-9461", wording: "Saved on this phone" },
  offline: { id: "CLM-9462", wording: "You’re offline. Changes you make here are saved on this phone." },
  sync: { id: "CLM-9463", wording: "Sharing with other adults needs a connection." },
} as const;

export type OfflinePlanCopy = Partial<Record<keyof typeof OFFLINE_PLAN_COPY, string>>;

function signedOff(id: string, wording: string) {
  const today = new Date().toISOString().slice(0, 10);
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0] as (typeof claims)[number] & { approvedBy?: string; approvedOn?: string };
  return matches.length === 1 && claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today && claim.wording === wording;
}

/** Pending lines show on the preview site only. Live pages get a line once Ben approves it. */
export function offlinePlanCopy(): OfflinePlanCopy {
  const copy: OfflinePlanCopy = {};
  for (const [key, { id, wording }] of Object.entries(OFFLINE_PLAN_COPY) as [keyof typeof OFFLINE_PLAN_COPY, { id: string; wording: string }][]) {
    if (isPreviewSite() || signedOff(id, wording)) copy[key] = wording;
  }
  return copy;
}
