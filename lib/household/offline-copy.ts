import { claims } from "../trust/claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { isPreviewSite } from "../preview";
import { canApprove } from "../trust/approver.mjs";

/**
 * What an adult must be told before the app may open a plan offline: beside "Sign out everywhere" on /account and in
 * the privacy notice. The switch stays off on a live build until Ben has approved both (lib/pwa/app-offline.ts).
 */
export const OFFLINE_NOTICE = {
  everywhere: { id: "CLM-399-001", wording: "If another phone or tablet has no connection, the KeepWise app on it can still open your saved plan for up to 7 days after the app was last online. That device’s own lock comes first, and the plan closes soon after the app reconnects." },
  privacy: { id: "CLM-399-002", wording: "In the KeepWise app on a phone or tablet, your saved plan can open with no connection, but only after the device’s own lock. To allow this, the app keeps a copy of up to three plan pages and the files they need, a note that a plan is saved, a scrambled reference to your account, when it last checked your sign-in, when the plan was last opened offline and when this ends. None of that is sent to us. It ends 7 days after that check if you ticked “Keep me signed in”, or within an hour if you didn’t, and never later than 30 days after your last emailed link or code, or the end of your membership. If you use “Sign out everywhere”, delete your account or lose your membership on another device while the phone or tablet has no connection, the plan can still open on it until then or until the app reconnects. Signing out in the app stops it at once." },
} as const;

/** Store app offline plan wording (A4). Each line is a claim in content/claims/register.json. */
export const OFFLINE_PLAN_COPY = {
  chip: { id: "CLM-9461", wording: "Saved on this phone" },
  offline: { id: "CLM-9462", wording: "You’re offline. Changes you make here are saved on this phone." },
  sync: { id: "CLM-9463", wording: "Sharing with other adults needs a connection." },
} as const;

export type OfflinePlanCopy = Partial<Record<keyof typeof OFFLINE_PLAN_COPY, string>>;

/** The two notices describe what the app keeps, so they need Ben's own approval. The short labels can be Astra's. */
function signedOff(id: string, wording: string, by: (approvedBy: unknown) => boolean = (name) => name === "Ben") {
  const today = new Date().toISOString().slice(0, 10);
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0] as (typeof claims)[number] & { approvedBy?: string; approvedOn?: string; endsOn?: string };
  return matches.length === 1 && claim.status === "approved" && by(claim.approvedBy) &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) && claim.wording === wording;
}

export const offlineNoticeApproved = () => Object.values(OFFLINE_NOTICE).every(({ id, wording }) => signedOff(id, wording));

/** Pending lines show on the preview site only. Live pages get a line once Ben or Astra approves it. */
export function offlinePlanCopy(): OfflinePlanCopy {
  const copy: OfflinePlanCopy = {};
  for (const [key, { id, wording }] of Object.entries(OFFLINE_PLAN_COPY) as [keyof typeof OFFLINE_PLAN_COPY, { id: string; wording: string }][]) {
    if (isPreviewSite() || signedOff(id, wording, canApprove)) copy[key] = wording;
  }
  return copy;
}
