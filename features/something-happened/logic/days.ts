import { validDay } from "../../../contracts/primitives";

/**
 * Bank holidays anywhere in the UK, from gov.uk/bank-holidays (read 21 December 2026).
 * One joined list on purpose: a day that is a holiday in any nation is not counted, so a chase date is never too
 * early, whichever nation the bank works from. Add the next year when GOV.UK publishes it.
 */
const HOLIDAYS = new Set([
  "2026-11-30", "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-01-04", "2027-03-17", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-07-12",
  "2027-08-02", "2027-08-30", "2027-11-30", "2027-12-27", "2027-12-28",
  "2028-01-03", "2028-01-04", "2028-03-17", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-07-12",
  "2028-08-07", "2028-08-28", "2028-11-30", "2028-12-25", "2028-12-26",
]);
const FIRST_DAY = "2026-09-01";
const LAST_DAY = "2028-12-31";

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, count: number): string {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return iso(date);
}

/** Null outside the years we hold bank holidays for: no date is better than a wrong one. */
export function addWorkingDays(day: string, count: number): string | null {
  if (!validDay(day) || day < FIRST_DAY) return null;
  let current = day;
  for (let left = count; left > 0;) {
    current = addDays(current, 1);
    if (current > LAST_DAY) return null;
    const weekday = utc(current).getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !HOLIDAYS.has(current)) left -= 1;
  }
  return current;
}

/** The same date so many months on, or the last day of a shorter month. */
export function addMonths(day: string, count: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(year, month - 1 + count, Math.min(date, last))));
}

export function longDay(day: string): string {
  return utc(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
}
