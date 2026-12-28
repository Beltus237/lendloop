"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LenderActions } from "@/components/loans/LoanActions";
import { LoanCard } from "@/components/loans/LoanCard";
import { LoanGroups } from "@/components/loans/LoanGroups";
import { ToolArt } from "@/components/tools/ToolArt";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function IncomingPage() {
  const loans = useQuery(api.loans.listIncoming, {});
  return (
    <>
      <PageHeader title="Incoming requests" description="Neighbors who want to borrow your tools." />
      <LoanGroups
        loans={loans}
        titles={{ pending: "Waiting for your answer", active: "Out on loan" }}
        first="pending"
        empty={
          <EmptyState
            art={<ToolArt />}
            title="No requests yet"
            action={
              <Link href="/listings" className={buttonStyles()}>
                See my listings
              </Link>
            }
          >
            You’ll get an email when a neighbor asks for one of your tools.
          </EmptyState>
        }
      >
        {(loan) => (
          <LoanCard key={loan.id} loan={loan} people={`Requested by ${loan.borrowerName}`}>
            <LenderActions loan={loan} />
          </LoanCard>
        )}
      </LoanGroups>
    </>
  );
}
