/**
 * Loan dates are calendar days ("YYYY-MM-DD"), not timestamps, so a due date
 * never shifts with the viewer's time zone. The server's "today" is in UTC.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export function toDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function today(): string {
  return toDay(Date.now());
}

/** True only for real calendar days: "2026-02-31" is rejected. */
export function isValidDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && toDay(time) === value;
}

/** Whole days from `start` to `end`. Negative when `end` is earlier. */
export function daysBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);
}
