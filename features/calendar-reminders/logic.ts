import { validDay } from "../../contracts/primitives";

export type CalendarReminderKind = "review" | "recheck";

const titles: Record<CalendarReminderKind, string> = {
  review: "Household review",
  recheck: "Household recheck",
};

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder();

// RFC 5545 §§3.1 and 3.3.11. Fold UTF-8 content lines without splitting a code point.
export function calendarTextLine(property: "PRODID" | "SUMMARY", value: string): string {
  const escaped = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/[,;]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "\\n");

  let output = "";
  let lineBytes = 0;
  for (const character of `${property}:${escaped}`) {
    const bytes = encoder.encode(character).length;
    if (lineBytes + bytes > 75) {
      output += "\r\n ";
      lineBytes = 1;
    }
    output += character;
    lineBytes += bytes;
  }
  return output;
}

export interface CalendarReminder {
  date: string;
  kind?: CalendarReminderKind;
  createdAt: Date;
  eventId: string;
}

export function createCalendarReminder({
  date,
  kind = "review",
  createdAt,
  eventId,
}: CalendarReminder): string {
  if (!validDay(date)) throw new Error("Choose a valid review or recheck date.");
  if (kind !== "review" && kind !== "recheck") throw new Error("Choose a reminder type.");

  const year = createdAt.getUTCFullYear();
  if (!Number.isFinite(year) || year < 1 || year > 9999 ||
      typeof eventId !== "string" || eventId.length !== 36 || !uuidV4.test(eventId)) {
    throw new Error("Could not prepare the calendar file.");
  }

  // A DATE-only event without DTEND or DURATION lasts one calendar day under RFC 5545 §3.6.1.
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    calendarTextLine("PRODID", "-//Household Calendar//Review Reminder//EN"),
    "BEGIN:VEVENT",
    `UID:${eventId}`,
    `DTSTAMP:${createdAt.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`,
    `DTSTART;VALUE=DATE:${date.replace(/-/g, "")}`,
    calendarTextLine("SUMMARY", titles[kind]),
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
