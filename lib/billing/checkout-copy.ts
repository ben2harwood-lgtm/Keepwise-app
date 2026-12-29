/** What the checkout page says about the membership. New words stay hidden until the claims register has them approved. */
import { membershipAccessDays } from "../membership";
import { monthlyReminders, yearlyReminderTiming } from "../notices/schedule";
import { purchaseCopy } from "../offer";
import { gbpPence, plans, type Plan } from "../pricing";
import { claimSignedOff } from "../trust/claims";

/** Paying starts the paid period, and the confirmation opens the library (kwn_confirmation.sql), so these say both. */
export function familyNote(plan: Plan) {
  const { pence, interval } = plans[plan];
  const price = gbpPence(pence);
  const reminders = interval === "month" ? monthlyReminders() : `We email you ${yearlyReminderTiming("each renewal")}.`;
  const note = claimSignedOff("CLM-400-083") && claimSignedOff("CLM-400-084")
    ? `One membership will cover your household. Your paid period will start on the day you pay. The library will open when we record delivery of your confirmation email, or when you confirm that you have saved your copy. It will renew automatically at ${price} a ${interval} unless you cancel.`
    : claimSignedOff("CLM-871") ? purchaseCopy.renewal : "";
  return `${note} ${reminders}`.trim();
}
/** The length comes from the setting. With none set, nothing ends and there is no renewal to describe. */
export function renewalNote() {
  const price = gbpPence(plans["family-year"].pence);
  const days = membershipAccessDays();
  const length = days === 1 ? "1 day" : `${days} days`;
  if (days !== null && claimSignedOff("CLM-400-087")) {
    return `One payment of ${price} extends your household membership by ${length}. It does not renew automatically.`;
  }
  return days === 365 ? "One more year of the same household membership." : "";
}
/** Beside the planned prices while checkout is closed. */
export function plannedTerms() {
  return claimSignedOff("CLM-400-085")
    ? "Once membership goes on sale, you’ll be able to stop renewal in one step from your account. You’ll have at least 14 days after each payment, including renewals, to ask for a full refund of that payment."
    : claimSignedOff("CLM-872") ? purchaseCopy.refund : "";
}
