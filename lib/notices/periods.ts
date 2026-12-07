/** Quarters and weeks on the UK calendar, for the opt-in emails. Pure functions. */
import { endOfUkDay, ukDate } from "../billing/subscription";

/** 00:00 London time on the given UK calendar day. */
export function startOfUkDay(isoDay: string): Date {
  const [y, m, d] = isoDay.split("-").map(Number);
  return endOfUkDay(new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10));
}

/** The UK quarter an instant falls in, e.g. { key: "2027-Q1", start: 1 Jan 2027 00:00 UK }. */
export function ukQuarter(at: Date): { key: string; start: Date } {
  const [y, m] = ukDate(at).split("-").map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  const startMonth = String((q - 1) * 3 + 1).padStart(2, "0");
  return { key: `${y}-Q${q}`, start: startOfUkDay(`${y}-${startMonth}-01`) };
}

/** The ISO week an instant falls in on the UK calendar, e.g. { key: "2027-W02", start: Monday 00:00 UK }. */
export function ukWeek(at: Date): { key: string; start: Date } {
  const [y, m, d] = ukDate(at).split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  const weekday = (day.getUTCDay() + 6) % 7; // Monday 0
  const monday = new Date(day.getTime() - weekday * 86_400_000);
  const thursday = new Date(monday.getTime() + 3 * 86_400_000);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const week1Monday = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86_400_000);
  const week = Math.round((monday.getTime() - week1Monday.getTime()) / (7 * 86_400_000)) + 1;
  return { key: `${isoYear}-W${String(week).padStart(2, "0")}`, start: startOfUkDay(monday.toISOString().slice(0, 10)) };
}
