import { addDays, endOfUkDay, ukDate, workingDayFrom } from "../billing/uk-days.mjs";

/**
 * When the record of a cancellation must have gone (DMCC Act 2024 s261(5)), counted from when the member told us:
 * 24 hours online or by email, and the end of the third working day for a letter.
 */
export function ackDeadline(channel: string | null | undefined, notifiedAt: Date): Date {
  if (channel !== "post") return new Date(notifiedAt.getTime() + 24 * 3_600_000);
  let last = ukDate(notifiedAt);
  for (let i = 0; i < 3; i++) last = workingDayFrom(addDays(last, 1));
  return endOfUkDay(last);
}
