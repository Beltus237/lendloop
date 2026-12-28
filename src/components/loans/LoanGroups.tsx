import type { ReactNode } from "react";
import { QueryList } from "@/components/ui/QueryList";
import { groupLoans, type Loan } from "@/lib/loans";

interface LoanGroupsProps {
  /** The result of useQuery: undefined while loading. */
  loans: Loan[] | undefined;
  titles: { pending: string; active: string };
  /** Lenders answer requests first; borrowers care most about what they hold. */
  first: "pending" | "active";
  empty: ReactNode;
  children: (loan: Loan) => ReactNode;
}

/** Sorts loans by what they need, with finished ones tucked away at the end. */
export function LoanGroups({ loans, titles, first, empty, children }: LoanGroupsProps) {
  if (!loans || loans.length === 0) {
    return (
      <QueryList items={loans} layout="rows" empty={empty}>
        {children}
      </QueryList>
    );
  }

  const { history, ...open } = groupLoans(loans);
  const order = first === "pending" ? (["pending", "active"] as const) : (["active", "pending"] as const);
  const hasOpenLoans = open.pending.length + open.active.length > 0;

  return (
    <div className="space-y-10">
      {order.map(
        (group) =>
          open[group].length > 0 && (
            <section key={group}>
              <h2 className="font-display mb-3 text-lg">
                {titles[group]} <span className="font-medium text-muted">{open[group].length}</span>
              </h2>
              <ul className="space-y-3">{open[group].map(children)}</ul>
            </section>
          ),
      )}
      {history.length > 0 && (
        <details open={!hasOpenLoans}>
          <summary className="min-h-10 cursor-pointer font-semibold">History ({history.length})</summary>
          <ul className="mt-3 space-y-3">{history.map(children)}</ul>
        </details>
      )}
    </div>
  );
}
