import { claimSignedOff } from "../trust/claims";

/** The separate email about paying a declined renewal. Not sent until Ben has approved these lines. */
export const PAYMENT_FAILED_CLAIMS = ["CLM-400-136", "CLM-400-137", "CLM-400-139", "CLM-400-140", "CLM-400-141", "CLM-400-142", "CLM-400-059"];

/** What happened to Family after a Plus refund that isn't confirmed yet. */
export const UPGRADE_REFUND_CLAIMS = ["CLM-400-131", "CLM-400-143", "CLM-400-144"];

/**
 * Lines the law's own emails need (the end notice, s261(3)(a), and the renewal's 14 days, s266). Until each is approved the
 * earlier words are sent, never nothing, so real money can't be taken before then (lib/billing/available.ts).
 */
const REQUIRED = ["CLM-400-130", ...UPGRADE_REFUND_CLAIMS, "CLM-400-132", "CLM-400-133", "CLM-400-134", "CLM-400-135"];
export const requiredEmailWordingReady = () => REQUIRED.every(claimSignedOff);
