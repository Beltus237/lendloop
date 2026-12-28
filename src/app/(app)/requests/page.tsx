"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { BorrowerActions } from "@/components/loans/LoanActions";
import { LoanCard } from "@/components/loans/LoanCard";
import { LoanGroups } from "@/components/loans/LoanGroups";
import { ToolArt } from "@/components/tools/ToolArt";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function RequestsPage() {
  const loans = useQuery(api.loans.listMine, {});
  return (
    <>
      <PageHeader title="My requests" description="Tools you asked to borrow." />
      <LoanGroups
        loans={loans}
        titles={{ active: "Borrowed", pending: "Waiting for a reply" }}
        first="active"
        empty={
          <EmptyState
            art={<ToolArt />}
            title="Nothing borrowed yet"
            action={
              <Link href="/tools" className={buttonStyles()}>
                Browse tools
              </Link>
            }
          >
            When you ask for a tool, you can follow the request here.
          </EmptyState>
        }
      >
        {(loan) => (
          <LoanCard key={loan.id} loan={loan} people={`From ${loan.ownerName}`}>
            <BorrowerActions loan={loan} />
          </LoanCard>
        )}
      </LoanGroups>
    </>
  );
}
