/**
 * "Remind me to recheck" (Team 12): a calendar file made in the browser. No email, no account, and
 * nothing is sent or kept by KeepWise: the family adds the event to their own calendar.
 */
const encoder = new TextEncoder();

/** RFC 5545 §3.3.11 text escaping and §3.1 folding at 75 octets, never splitting a character. */
export function icsLine(property: "PRODID" | "SUMMARY" | "DESCRIPTION" | "URL", value: string): string {
  const escaped = property === "URL" ? value.replace(/[\r\n]/g, "") : value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
  let out = ""; let bytes = 0;
  for (const ch of `${property}:${escaped}`) {
    const n = encoder.encode(ch).length;
    if (bytes + n > 75) { out += "\r\n "; bytes = 1; }
    out += ch; bytes += n;
  }
  return out;
}

export const RECHECK_MONTHS = [3, 6, 12] as const;
export type RecheckMonths = (typeof RECHECK_MONTHS)[number];

/** The calendar day (yyyy-mm-dd) that is `months` after `from`, kept to the month's last day if needed. */
export function monthsLater(from: Date, months: number): string {
  const y = from.getFullYear(); const m = from.getMonth() + months; const d = from.getDate();
  const last = new Date(y, m + 1, 0).getDate();
  const day = new Date(y, m, Math.min(d, last));
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

export interface RecheckEvent { title: string; url: string; day: string; uid: string; now: Date }

export function recheckCalendar(e: RecheckEvent): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.day)) throw new Error("day");
  if (!/^https:\/\/[^\s]+$|^http:\/\/localhost(:\d+)?\/[^\s]*$/.test(e.url)) throw new Error("url");
  if (!/^[0-9a-f-]{36}$/i.test(e.uid)) throw new Error("uid");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", icsLine("PRODID", "-//KeepWise//Recheck reminder//EN"),
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${e.now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`,
    `DTSTART;VALUE=DATE:${e.day.replace(/-/g, "")}`,
    icsLine("SUMMARY", `Recheck: ${e.title}`),
    icsLine("DESCRIPTION", `Apps, phones and settings change. Open the KeepWise guide again and check each step still matches: ${e.url}`),
    icsLine("URL", e.url),
    "TRANSP:TRANSPARENT",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
