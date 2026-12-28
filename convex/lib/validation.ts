import { LIMITS } from "./constants";
import { daysBetween, isValidDay, today } from "./dates";
import { appError } from "./errors";

/** Trims text and enforces its length. */
export function cleanText(label: string, value: string, maxLength: number): string {
  const text = value.trim();
  if (!text) throw appError("INVALID_INPUT", `${label} is required.`);
  if (text.length > maxLength) {
    throw appError("INVALID_INPUT", `${label} must be ${maxLength} characters or fewer.`);
  }
  return text;
}

/** Like cleanText, for a field that may be left empty. */
export function cleanOptionalText(label: string, value: string | undefined, maxLength: number) {
  return value?.trim() ? cleanText(label, value, maxLength) : undefined;
}

export function assertLoanDates(startDate: string, endDate: string): void {
  if (!isValidDay(startDate) || !isValidDay(endDate)) {
    throw appError("INVALID_INPUT", "Choose a valid start and end date.");
  }
  // One day of slack: it can still be "yesterday" in UTC for some borrowers.
  if (daysBetween(today(), startDate) < -1) {
    throw appError("INVALID_INPUT", "The start date can't be in the past.");
  }
  const length = daysBetween(startDate, endDate);
  if (length < 0) {
    throw appError("INVALID_INPUT", "The end date must be on or after the start date.");
  }
  if (length > LIMITS.loanDays) {
    throw appError("INVALID_INPUT", `Loans can last up to ${LIMITS.loanDays} days.`);
  }
}
