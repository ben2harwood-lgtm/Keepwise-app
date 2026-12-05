import { createCalendarReminder, type CalendarReminderKind } from "./logic";

/** Call from a browser gesture after the adult has chosen a date. */
export function downloadCalendarReminder(date: string, kind?: CalendarReminderKind): void {
  const content = createCalendarReminder({
    date,
    kind,
    eventId: crypto.randomUUID(),
    createdAt: new Date(),
  });

  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  link.href = url;
  link.download = "household-reminder.ics";
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
