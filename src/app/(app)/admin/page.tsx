"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { FailureList } from "@/components/admin/FailureList";
import { MemberList } from "@/components/admin/MemberList";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoanCard } from "@/components/loans/LoanCard";
import { LoanGroups } from "@/components/loans/LoanGroups";
import { RemoveToolButton } from "@/components/tools/RemoveToolButton";
import { ToolCard } from "@/components/tools/ToolCard";
import { PillGroup } from "@/components/ui/PillGroup";
import { QueryList } from "@/components/ui/QueryList";

/** Hidden from regular users for clarity. Convex refuses their calls anyway. */
export default function AdminPage() {
  const me = useQuery(api.users.me, {});
  if (!me) return <p className="text-muted">Loading…</p>;
  if (me.role !== "admin") return <p className="text-muted">Only admins can see this page.</p>;
  return <AdminDashboard />;
}

const SECTIONS = [
  { value: "loans", label: "Loans", Section: AllLoans },
  { value: "listings", label: "Listings", Section: AllListings },
  { value: "members", label: "Members", Section: MemberList },
  { value: "messages", label: "Failed messages", Section: FailureList },
] as const;
type SectionName = (typeof SECTIONS)[number]["value"];

function AdminDashboard() {
  const failures = useQuery(api.admin.listFailures, {});
  const [current, setCurrent] = useState<SectionName>("loans");
  const { Section } = SECTIONS.find(({ value }) => value === current)!;

  const failed = failures?.messages.length ?? 0;
  const options = SECTIONS.map(({ value, label }) => ({
    value,
    label: value === "messages" && failed > 0 ? `${label} (${failed})` : label,
  }));

  return (
    <>
      <PageHeader title="Admin" description="Members, listings, loans, and automation health." />
      <div className="mb-6">
        <PillGroup label="Admin section" options={options} value={current} onChange={setCurrent} />
      </div>
      <Section />
    </>
  );
}

function AllLoans() {
  const loans = useQuery(api.loans.listAll, {});
  return (
    <LoanGroups
      loans={loans}
      titles={{ active: "Out on loan", pending: "Waiting for a reply" }}
      first="active"
      empty={<p className="text-muted">No loans yet.</p>}
    >
      {(loan) => <LoanCard key={loan.id} loan={loan} people={`${loan.ownerName} to ${loan.borrowerName}`} />}
    </LoanGroups>
  );
}

function AllListings() {
  const tools = useQuery(api.tools.list, {});
  return (
    <QueryList items={tools} layout="cards" empty={<p className="text-muted">No listings yet.</p>}>
      {(tool) => (
        <ToolCard key={tool.id} tool={tool} owner={{ name: tool.ownerName, isTrusted: tool.isTrustedLender }}>
          <RemoveToolButton toolId={tool.id} label="Remove" />
        </ToolCard>
      )}
    </QueryList>
  );
}
