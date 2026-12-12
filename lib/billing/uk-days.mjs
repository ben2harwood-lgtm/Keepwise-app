// UK calendar rules for the periods to cancel, shared by the app (lib/billing/subscription.ts) and the local
// development stand-in, so both apply one rule. Pure: callers pass times in.

/** Calendar date (yyyy-mm-dd) of an instant in the UK. @param {Date} at @returns {string} */
export function ukDate(at) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(at);
  /** @param {string} type */
  const get = type => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The instant a UK calendar day ends: 00:00 London time on the next day (GMT or BST). @param {string} isoDay @returns {Date} */
export function endOfUkDay(isoDay) {
  const [y, m, d] = isoDay.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d + 1);
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(new Date(utcMidnight));
  return new Date(hour === "01" ? utcMidnight - 3_600_000 : utcMidnight);
}

/** The instant a UK calendar day starts: 00:00 London time. @param {string} isoDay @returns {Date} */
export function startOfUkDay(isoDay) {
  return endOfUkDay(addDays(isoDay, -1));
}

/** UK calendar day n days after the given one. @param {string} isoDay @param {number} days @returns {string} */
export function addDays(isoDay, days) {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Easter Sunday (anonymous Gregorian algorithm). @param {number} year @returns {string} */
function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
/** @param {string} isoDay */
const weekdayOf = isoDay => new Date(`${isoDay}T12:00:00Z`).getUTCDay();
/** @param {number} year @param {number} month @param {number} day */
const iso = (year, month, day) => new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
/** The nth (1-based) Monday of a month, or the last Monday when n is -1. @param {number} year @param {number} month @param {number} n */
function monday(year, month, n) {
  if (n > 0) { const first = iso(year, month, 1); return addDays(first, ((8 - weekdayOf(first)) % 7) + 7 * (n - 1)); }
  const last = iso(year, month + 1, 0); return addDays(last, -((weekdayOf(last) + 6) % 7));
}
/**
 * Fixed-date holidays in order: one on a weekend moves to the next weekday not already taken (gov.uk "substitute day").
 * @param {string[]} days @param {Set<string>} taken @returns {string[]}
 */
function withSubstitutes(days, taken) {
  /** @type {string[]} */
  const out = [];
  for (const day of days) {
    let d = day;
    while (weekdayOf(d) === 0 || weekdayOf(d) === 6 || taken.has(d) || out.includes(d)) d = addDays(d, 1);
    out.push(d);
  }
  return out;
}

/**
 * One-off bank holidays announced by proclamation, as listed on gov.uk/bank-holidays (Astra round 4): Scotland's
 * Monday 15 June 2026. None others announced for 2026 to 2029 as at December 2026. @type {readonly string[]}
 */
export const UK_EXTRA_BANK_HOLIDAYS = ["2026-06-15"];

/**
 * Bank holidays anywhere in the UK (England and Wales, Scotland, Northern Ireland) in a year, by the usual rules
 * (gov.uk/bank-holidays), plus any one-off in UK_EXTRA_BANK_HOLIDAYS. A buyer in any nation is never cut short, so a
 * deadline that lands on any of them moves on. @param {number} year @returns {Set<string>}
 */
export function ukBankHolidays(year) {
  const easter = easterSunday(year);
  const moveable = [addDays(easter, -2), addDays(easter, 1), monday(year, 5, 1), monday(year, 5, -1), monday(year, 8, 1), monday(year, 8, -1)];
  const taken = new Set(moveable);
  const days = new Set([...moveable, ...UK_EXTRA_BANK_HOLIDAYS.filter(d => d.startsWith(`${year}-`))]);
  // New Year and 2 January (Scotland), Christmas and Boxing Day: substitutes run on in order.
  for (const d of withSubstitutes([iso(year, 1, 1), iso(year, 1, 2)], taken)) days.add(d);
  for (const d of withSubstitutes([iso(year, 12, 25), iso(year, 12, 26)], taken)) days.add(d);
  // St Patrick's Day and the Battle of the Boyne (Northern Ireland), St Andrew's Day (Scotland).
  for (const fixed of [iso(year, 3, 17), iso(year, 7, 12), iso(year, 11, 30)]) {
    for (const d of withSubstitutes([fixed], taken)) days.add(d);
  }
  return days;
}

/**
 * A period whose last day is a Saturday, Sunday or bank holiday anywhere in the UK runs to the end of the next
 * working day (Trading Standards, "Time periods"; we follow it for every payment, so a buyer is never cut short).
 * @param {string} isoDay @returns {string}
 */
export function workingDayFrom(isoDay) {
  let day = isoDay;
  for (;;) {
    const weekday = weekdayOf(day);
    if (weekday !== 0 && weekday !== 6 && !ukBankHolidays(Number(day.slice(0, 4))).has(day)) return day;
    day = addDays(day, 1);
  }
}

/**
 * The end of the 14 days to cancel a payment, on time: the end of the 14th UK day after the payment day, or of the
 * next working day. @param {Date} paidAt @returns {Date}
 */
export function refundDayEnds(paidAt) {
  return endOfUkDay(workingDayFrom(addDays(ukDate(paidAt), 14)));
}
