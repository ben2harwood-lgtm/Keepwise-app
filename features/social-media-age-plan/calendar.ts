import { validDay } from "../../contracts/primitives";
import { calendarTextLine } from "../calendar-reminders/logic";
import type { PlanStep } from "./plan";

/** One all-day event for each step still ahead. The file never says which child it is for, or their age or apps. */
export function planCalendar(steps: readonly PlanStep[], today: string, createdAt: Date, newId: () => string): string | null {
  const ahead = steps.filter(({ day }) => validDay(day) && day >= today);
  if (!ahead.length) return null;
  const stamp = `${createdAt.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    calendarTextLine("PRODID", "-//Household Calendar//Family Plan//EN"),
    ...ahead.flatMap(({ id, title, day }) => [
      "BEGIN:VEVENT",
      `UID:${newId()}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day.replace(/-/g, "")}`,
      calendarTextLine("SUMMARY", `Family plan: ${id === "checks" ? "Talk about it early" : title}`),
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Call from a browser gesture. */
export function downloadPlanCalendar(content: string): void {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  link.href = url;
  link.download = "family-plan.ics";
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
