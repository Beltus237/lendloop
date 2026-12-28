import { toDay } from "@convex/lib/dates";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day in the viewer's own calendar, for date inputs ("YYYY-MM-DD"). */
export function localDay(offsetInDays = 0): string {
  const now = new Date();
  return toDay(now.getTime() - now.getTimezoneOffset() * 60_000 + offsetInDays * DAY_MS);
}

/** Moves a valid day forward or back. */
export function addDays(day: string, days: number): string {
  return toDay(Date.parse(day) + days * DAY_MS);
}

const rangeFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function formatDateRange(startDate: string, endDate: string): string {
  return rangeFormat.formatRange(new Date(startDate), new Date(endDate));
}

/** For example "Fri, Jan 2". */
export function formatDay(day: string): string {
  return dayFormat.format(new Date(day));
}

const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** For example "2 days ago" or "just now". */
export function timeAgo(timestamp: number): string {
  const minutes = Math.round((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return relativeFormat.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return relativeFormat.format(-hours, "hour");
  return relativeFormat.format(-Math.round(hours / 24), "day");
}
