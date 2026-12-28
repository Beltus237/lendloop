"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { isOverdue } from "@/lib/loans";

/** What is waiting for the signed-in user. Updates live, like every query. */
export function useAttention(isReady = true) {
  const args = isReady ? {} : ("skip" as const);
  const incoming = useQuery(api.loans.listIncoming, args);
  const mine = useQuery(api.loans.listMine, args);
  return {
    /** Requests this user has to approve or decline. */
    toAnswer: incoming?.filter((loan) => loan.status === "pending") ?? [],
    /** Tools this user should already have brought back. */
    toReturn: mine?.filter(isOverdue) ?? [],
  };
}
