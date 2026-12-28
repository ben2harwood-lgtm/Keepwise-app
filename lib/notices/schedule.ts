export interface NoticeWindows {
  /** Days before a yearly renewal that the early reminder may go. */
  earlyDays: number;
  /** Days before any renewal that the second (yearly) or only (monthly) reminder may go. */
  lateDays: number;
  /** How many days after a renewal its notice stays due if not yet sent (a late one states the extension). */
  coolingOffWithinDays: number;
}
/**
 * Monthly plans are reminded before the last renewal payment in each six months, counted in UK days from the contract
 * (DMCC Act 2024 s258; kwn_sending_fixes.sql picks them). Only the window lives here.
 *
 * Shared by the scheduled job and the membership wording. Keep this module safe for client imports. */
export const DEFAULT_WINDOWS: Readonly<NoticeWindows> = { earlyDays: 30, lateDays: 7, coolingOffWithinDays: 400 };

/**
 * The two periods the job can send in, in UK days. The law asks for the period a reminder arrives in, and it must arrive
 * inside it (DMCC Act 2024 s259(3) and Sch 23 para 10), so never state a rough day here.
 */
export const yearlyReminderTiming = (renewal: string) =>
  `between ${DEFAULT_WINDOWS.earlyDays} and ${DEFAULT_WINDOWS.lateDays + 1} days before ${renewal}, and again in the ${DEFAULT_WINDOWS.lateDays} days before it`;
export const YEARLY_REMINDERS = `We email you ${yearlyReminderTiming("each yearly renewal")}, with the date, the price and how to cancel.`;
export const MONTHLY_REMINDERS = `We email you a reminder in the ${DEFAULT_WINDOWS.lateDays} days before a renewal, at least once every six months, with the date, the price and how to cancel.`;
