"use client";

import { useMutation } from "convex/react";
import type { FormEvent } from "react";
import { api } from "@convex/_generated/api";
import { LIMITS } from "@convex/lib/constants";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { TextArea } from "@/components/ui/Field";
import { useAction } from "@/hooks/useAction";
import { formatDateRange } from "@/lib/dates";
import type { Loan } from "@/lib/loans";

/** Approves a request and lets the lender say how to collect the tool. */
export function ApproveDialog({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const approve = useMutation(api.loans.approve);
  const { run, isPending, error } = useAction();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pickupNote = String(new FormData(event.currentTarget).get("pickupNote"));
    void run(() => approve({ loanId: loan.id, pickupNote }), {
      success: `Approved. ${loan.borrowerName} will be notified.`,
      onSuccess: onClose,
    });
  }

  return (
    <Dialog title={`Lend ${loan.toolName} to ${loan.borrowerName}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm">
          {formatDateRange(loan.startDate, loan.endDate)}. The tool shows as on loan until you mark it as returned.
        </p>
        <TextArea
          label="Pickup details"
          isOptional
          name="pickupNote"
          maxLength={LIMITS.loanNote}
          placeholder="Where and when to collect it"
        />
        <p className="text-sm text-muted">Only you and {loan.borrowerName} can see this.</p>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Approving…" : "Approve loan"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
