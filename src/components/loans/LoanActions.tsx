"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { useAction } from "@/hooks/useAction";
import type { Loan } from "@/lib/loans";
import { ApproveDialog } from "./ApproveDialog";

/** What the borrower can do with their own request. */
export function BorrowerActions({ loan }: { loan: Loan }) {
  const cancel = useMutation(api.loans.cancel);
  const { run, isPending, error } = useAction();
  if (loan.status !== "pending") return null;
  return (
    <div>
      <ConfirmButton
        label="Cancel request"
        confirmLabel="Yes, cancel"
        disabled={isPending}
        onConfirm={() => void run(() => cancel({ loanId: loan.id }), { success: "Request cancelled" })}
      />
      <ErrorNote message={error} />
    </div>
  );
}

/** What the lender can do with a request for their tool. */
export function LenderActions({ loan }: { loan: Loan }) {
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { run, isPending, error } = useAction();
  const [isApproving, setIsApproving] = useState(false);
  const args = { loanId: loan.id };

  if (loan.status !== "pending" && loan.status !== "approved") return null;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {loan.status === "pending" ? (
          <>
            <Button disabled={isPending} onClick={() => setIsApproving(true)}>
              Approve
            </Button>
            <ConfirmButton
              label="Decline"
              confirmLabel="Yes, decline"
              disabled={isPending}
              onConfirm={() =>
                void run(() => decline(args), { success: `Declined. ${loan.borrowerName} will be notified.` })
              }
            />
          </>
        ) : (
          <ConfirmButton
            label="Mark as returned"
            confirmLabel="Yes, it’s back"
            disabled={isPending}
            onConfirm={() =>
              void run(() => markReturned(args), { success: `${loan.toolName} is available again` })
            }
          />
        )}
      </div>
      <ErrorNote message={error} />
      {isApproving && <ApproveDialog loan={loan} onClose={() => setIsApproving(false)} />}
    </div>
  );
}
