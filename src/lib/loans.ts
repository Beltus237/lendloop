import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";
import { daysBetween } from "@convex/lib/dates";
import type { BadgeTone } from "@/components/ui/Badge";
import { localDay } from "./dates";
import { count } from "./text";

/** A loan as the backend shares it with the people involved. */
export type Loan = FunctionReturnType<typeof api.loans.listMine>[number];

export function isOverdue(loan: Loan): boolean {
  return loan.status === "approved" && loan.endDate < localDay();
}

const CLOSED_LABELS = { declined: "Declined", cancelled: "Cancelled", returned: "Returned" } as const;

/** The one thing worth knowing about a loan right now. */
export function loanStatus(loan: Loan): { label: string; tone: BadgeTone } {
  if (loan.status === "pending") return { label: "Waiting for reply", tone: "warn" };
  if (loan.status !== "approved") return { label: CLOSED_LABELS[loan.status], tone: "neutral" };

  const daysToStart = daysBetween(localDay(), loan.startDate);
  if (daysToStart > 0) return { label: `Starts in ${count(daysToStart, "day")}`, tone: "good" };

  const daysLeft = daysBetween(localDay(), loan.endDate);
  if (daysLeft < 0) return { label: `${count(-daysLeft, "day")} late`, tone: "bad" };
  if (daysLeft === 0) return { label: "Due today", tone: "warn" };
  return { label: `Due in ${count(daysLeft, "day")}`, tone: "good" };
}

/** Splits loans by what they need, with the most urgent return first. */
export function groupLoans(loans: Loan[]) {
  return {
    pending: loans.filter((loan) => loan.status === "pending"),
    active: loans
      .filter((loan) => loan.status === "approved")
      .sort((a, b) => a.endDate.localeCompare(b.endDate)),
    history: loans.filter((loan) => loan.status !== "pending" && loan.status !== "approved"),
  };
}
