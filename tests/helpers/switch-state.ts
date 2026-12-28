/**
 * For tests that must pass both before and after the launch switches are turned on: each reads the switch it depends on
 * from here and checks the right thing in each state. Nothing here changes a switch.
 */
import { LAUNCH_PENDING } from "../../lib/launch";
import { claims } from "../../content/claims/register.json";

type Claim = (typeof claims)[number] & { approvedBy?: string | null; approvedOn?: string | null };

/** A path in LAUNCH_PENDING (lib/launch.ts) is open once its line there is true. */
export const pendingOpen = (path: keyof typeof LAUNCH_PENDING | string): boolean => LAUNCH_PENDING[path] === true;

/** The course at /course: on the launch list, with each session serving its full page. */
export const COURSE_OPEN = pendingOpen("/course");

/**
 * A register line is in one of exactly two acceptable states: still waiting for Ben ("pending-ben", with no approval
 * recorded), or approved with a named approver and a real date. Withdrawn, half-approved or unknown is neither.
 */
export function waitingOrApproved(claim: Claim | undefined): boolean {
  if (!claim) return false;
  if (claim.status === "pending-ben") return !claim.approvedOn;
  return claim.status === "approved" && typeof claim.approvedBy === "string" && claim.approvedBy.length > 0 &&
    typeof claim.approvedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(claim.approvedOn);
}

/** True once the register line with these exact words is approved (as above); false while it waits. */
export function wordingApproved(wording: string): boolean {
  return claims.some((c) => c.wording === wording && c.status === "approved" && waitingOrApproved(c as Claim));
}
