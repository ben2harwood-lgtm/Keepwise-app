import { saveFile, type SaveOutcome } from "../../lib/files/output";
import { createCalendarReminder, type CalendarReminderKind } from "./logic";

/** Call from a tap or click after the adult has chosen a date. Resolves how the save went (lib/files/output). */
export function downloadCalendarReminder(date: string, kind?: CalendarReminderKind): Promise<SaveOutcome> {
  const content = createCalendarReminder({
    date,
    kind,
    eventId: crypto.randomUUID(),
    createdAt: new Date(),
  });
  return saveFile({ name: "household-reminder.ics", type: "text/calendar", data: content });
}
