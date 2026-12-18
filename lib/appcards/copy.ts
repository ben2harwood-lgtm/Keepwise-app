/**
 * KW-APPCARDS page wording. Each line is a claim in content/claims/register.json (CLM-1500 to CLM-1506), pending
 * Ben's approval: the page is dark until then. "[date]" is replaced with a formatted date when shown.
 */
export const appCardsCopy = {
  title: "App cards",
  intro: "Short cards on apps and AI tools children use: what each one is, the settings you can look at together, and what to ask.",
  checkInApp: "Check this in the app. We have not checked it on your child's version.",
  sourceRead: "Source read [date].",
  sourceFetched: "Source fetched [date] and unchanged. That is not a check of the setting.",
  lastChecked: "Sources last read [date]. Card expires [date].",
  recheckDue: "Due for recheck by [date].",
  withdrawn: "Some cards are hidden while we recheck them, because a source changed or a card passed its expiry date.",
  coverage: "Apps covered here",
} as const;

export function withDates(line: string, ...dates: string[]): string {
  let i = 0;
  return line.replace(/\[date\]/g, () => formatDay(dates[i++] ?? ""));
}

export function formatDay(day: string): string {
  const time = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(time)) return day;
  return new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
