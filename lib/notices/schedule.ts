export interface NoticeWindows {
  /** Days before a yearly renewal that the early reminder may go. */
  earlyDays: number;
  /** Days before any renewal that the second (yearly) or only (monthly) reminder may go. */
  lateDays: number;
  /** A monthly plan gets a reminder at most once in this many days (six months). */
  monthlyGapDays: number;
  /** How many days after a renewal its notice stays due if not yet sent (a late one states the extension). */
  coolingOffWithinDays: number;
}
/** Shared by the scheduled job and the membership wording. Keep this module safe for client imports. */
export const DEFAULT_WINDOWS: Readonly<NoticeWindows> = { earlyDays: 30, lateDays: 7, monthlyGapDays: 175, coolingOffWithinDays: 400 };

export const YEARLY_REMINDER_TIMING = `about ${DEFAULT_WINDOWS.earlyDays} days and again about ${DEFAULT_WINDOWS.lateDays} days before`;
export const YEARLY_REMINDERS = `We email you ${YEARLY_REMINDER_TIMING} each yearly renewal, with the date, the price and how to cancel.`;
export const MONTHLY_REMINDERS = `We email you a reminder in the ${DEFAULT_WINDOWS.lateDays} days before a renewal, at least once every six months, with the date, the price and how to cancel.`;
