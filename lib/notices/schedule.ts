import { REMINDER_DAYS } from "../billing/subscription";
import { planPrices, renewsAtSamePrice } from "../offer";
import { claimSignedOff } from "../trust/claims";

/** How many days after a renewal its notice stays due if not yet sent (a late one states the later deadline). */
export const COOLING_OFF_WITHIN_DAYS = 400;

/**
 * When reminders arrive, in public words. The days are REMINDER_DAYS in lib/billing/subscription.ts, which the job and the
 * database use too. The law asks for the period a reminder arrives in, and it must arrive inside it (DMCC Act 2024 s259(3)
 * and Sch 23 para 10), so never state a rough day here.
 *
 * Until Ben approves both new lines the earlier ones show. They stay true: seven to three days before is still in the seven
 * days before. No real money is taken until then (lib/notices/wording.ts). Server only, because approval is read here.
 */
export const REMINDER_WORDS = ["CLM-400-215", "CLM-400-216"];
const approved = () => REMINDER_WORDS.every(claimSignedOff);
const { early, final } = REMINDER_DAYS;

export const yearlyReminderTiming = (renewal: string) => approved()
  ? `between ${early.first} and ${early.last} days before ${renewal}, and again between ${final.first} and ${final.last} days before it`
  : `between ${early.first} and ${early.last} days before ${renewal}, and again in the ${final.first} days before it`;
export const yearlyReminders = () => `We email you ${yearlyReminderTiming("each yearly renewal")}, with the date, the price and how to cancel.`;
export const monthlyReminders = () => approved()
  ? `We email you a reminder before the last renewal in each six months of your membership, which is usually every sixth one. It arrives between ${final.first} and ${final.last} days before that renewal, with the date, the price and how to cancel.`
  : `We email you a reminder in the ${final.first} days before a renewal, at least once every six months, with the date, the price and how to cancel.`;

/** The prices, renewal and reminders in one line, for the home, pricing and what-you-get pages. */
export const priceLine = () =>
  `${planPrices()} ${renewsAtSamePrice} ${yearlyReminders()} If you pay monthly, ${monthlyReminders().replace("We", "we")} Cancel any time from your account.`;
