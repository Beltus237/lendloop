import type { ReactNode } from "react";
import { ToolArt } from "@/components/tools/ToolArt";
import { Badge } from "@/components/ui/Badge";
import { formatDateRange } from "@/lib/dates";
import { loanStatus, type Loan } from "@/lib/loans";
import { ActivityList } from "./ActivityList";

interface LoanCardProps {
  loan: Loan;
  /** For example "From Ana" or "Requested by Ben". */
  people: string;
  children?: ReactNode;
}

export function LoanCard({ loan, people, children }: LoanCardProps) {
  const { label, tone } = loanStatus(loan);
  return (
    <li className="flex gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="board hidden size-20 shrink-0 items-center justify-center rounded-xl sm:flex">
        <ToolArt isOut={loan.status === "approved"} className="size-12" />
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 font-bold break-words">{loan.toolName}</h3>
            <Badge tone={tone}>{label}</Badge>
          </div>
          <p className="mt-1 text-sm">{formatDateRange(loan.startDate, loan.endDate)}</p>
          <p className="text-sm text-muted">{people}</p>
          <LoanNotes loan={loan} />
          <ActivityList activity={loan.activity} />
        </div>
        {children}
      </div>
    </li>
  );
}

function LoanNotes({ loan }: { loan: Loan }) {
  if (!loan.note && !loan.pickupNote) return null;
  return (
    <dl className="mt-3 space-y-2 rounded-lg bg-paper px-3 py-2 text-sm">
      {loan.note && <Note label={`Message from ${loan.borrowerName}`} text={loan.note} />}
      {loan.pickupNote && <Note label="Pickup details" text={loan.pickupNote} />}
    </dl>
  );
}

function Note({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="break-words whitespace-pre-line">{text}</dd>
    </div>
  );
}
