export interface NoticeWindows {
  /** First eligible UK day for each reminder, counted back from renewal. */
  earlyDays: number;
  lateDays: number;
  /** Further UK calendar days available after each target. */
  retryDays: number;
  /** How many days after a renewal its notice stays due if not yet sent (a late one states the extension). */
  coolingOffWithinDays: number;
}
/** Shared by the scheduled job and the membership wording. Keep this module safe for client imports. */
export const DEFAULT_WINDOWS: Readonly<NoticeWindows> = { earlyDays: 30, lateDays: 7, retryDays: 4, coolingOffWithinDays: 400 };

const { earlyDays, lateDays, retryDays } = DEFAULT_WINDOWS;
const windowBefore = (days: number) => `${days} to ${days - retryDays} days before`;

export const YEARLY_REMINDER_TIMING = `about ${earlyDays} days and again about ${lateDays} days before`;
export const YEARLY_REMINDERS = `We email you ${YEARLY_REMINDER_TIMING} each yearly renewal, with the date, the price and how to cancel. The first email comes ${windowBefore(earlyDays)} renewal and the second ${windowBefore(lateDays)} renewal.`;
export const MONTHLY_REMINDERS = `We email you ${windowBefore(lateDays)} the last renewal in each six-month period, with the date, the price and how to cancel. The first period starts the day after you join. Each new period starts the day after the renewal we had to remind you about.`;
