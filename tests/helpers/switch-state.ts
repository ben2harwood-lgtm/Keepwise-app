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

/**
 * Stricter than waitingOrApproved for a waiting line: it carries no approver and no approval date at all. An approved line
 * names its approver and a real date, and was edited no later than it was approved.
 */
export function waitingUntouchedOrApproved(claim: Claim | undefined): boolean {
  if (!waitingOrApproved(claim)) return false;
  if (claim!.status === "pending-ben") return !("approvedBy" in claim!) && !("approvedOn" in claim!);
  const edited = (claim as { editedOn?: string }).editedOn;
  return typeof edited !== "string" || edited <= claim!.approvedOn!;
}

/**
 * A course line (/course and what it shows) waits for Ben while the course is closed, and is approved by a named approver
 * on a real date once COURSE_OPEN.
 */
export function courseLineState(claim: Claim | undefined): boolean {
  if (!claim) return false;
  return COURSE_OPEN ? claim.status === "approved" && waitingUntouchedOrApproved(claim) : claim.status === "pending-ben";
}

/** True once the register line with these exact words is approved (as above); false while it waits. */
export function wordingApproved(wording: string): boolean {
  return claims.some((c) => c.wording === wording && c.status === "approved" && waitingOrApproved(c as Claim));
}

import { REMINDER_WORDS } from "../../lib/notices/schedule";
import { claimSignedOff } from "../../lib/trust/claims";
/** CLM-400-215 and 216 change the renewal reminder promise together (lib/notices/schedule.ts). Read once, at load. */
export const REMINDERS_APPROVED = REMINDER_WORDS.every((id) => claimSignedOff(id));
/** The yearly reminder window as shown: "between 7 and 3 days" once approved, "in the 7 days" before. */
export const YEARLY_REMINDER = REMINDERS_APPROVED
  ? "between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it"
  : "between 30 and 8 days before each yearly renewal, and again in the 7 days before it";
/** The monthly promise as shown. */
export const MONTHLY_REMINDER = REMINDERS_APPROVED
  ? "We email you a reminder before the last renewal in each six months of your membership, which is usually every sixth one. It arrives between 7 and 3 days before that renewal"
  : "in the 7 days before a renewal, at least once every six months";

import { dashboardApprovals } from "../../lib/household/approval.mjs";
/** The wording groups the build opens (next.config.mjs: dashboardApprovals()), read once at load. */
export const OPEN_GROUPS: readonly string[] = dashboardApprovals().split(",");
/**
 * A row of a wording group (lib/household/approval.mjs) waits for Ben while its group is closed, and is approved by a
 * named approver on a real date once the group is open.
 */
export function groupRowState(claim: Claim | undefined, group: string): boolean {
  if (!claim) return false;
  return OPEN_GROUPS.includes(group) ? claim.status === "approved" && waitingUntouchedOrApproved(claim) : claim.status === "pending-ben";
}
