/**
 * Calendar helpers for the dashboard, all in Africa/Lagos - the backend's day
 * boundary. Dates are YYYY-MM-DD strings throughout; Date objects only appear
 * pinned to UTC, so a laptop in another timezone cannot shift a day.
 */

/** Today's date in Africa/Lagos. */
export function lagosToday(): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

function utcDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** iso moved by a whole number of days. */
export function shiftIso(iso: string, days: number): string {
  const date = utcDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Monday to Friday - the days the backend counts attendance on. */
export function isWeekday(iso: string): boolean {
  const day = utcDate(iso).getUTCDay();
  return day !== 0 && day !== 6;
}

/** "Tuesday, 8 December 2026". */
export function formatLongDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate(iso));
}

/** "December", from a 1-12 month number. */
export function monthName(month: number): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, month - 1, 1)),
  );
}

/** Last day of a month, YYYY-MM-DD. */
export function monthEnd(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}
