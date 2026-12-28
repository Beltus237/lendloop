"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { TrustedBadge } from "@/components/tools/ToolCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { QueryList } from "@/components/ui/QueryList";
import { useAction } from "@/hooks/useAction";

/** Lets an admin give or take away the "Trusted Lender" mark. */
export function MemberList() {
  const members = useQuery(api.admin.listMembers, {});
  const setTrustedLender = useMutation(api.admin.setTrustedLender);
  const { run, isPending, error } = useAction();

  return (
    <>
      <ErrorNote message={error} />
      <QueryList
        items={members}
        layout="table"
        empty={<p className="text-muted">No members yet.</p>}
      >
        {({ id, name, role, isTrustedLender }) => (
          <li key={id} className="flex flex-wrap items-center gap-2 px-5 py-3">
            <span className="font-medium">{name}</span>
            {role === "admin" && <Badge tone="neutral">Admin</Badge>}
            {isTrustedLender && <TrustedBadge />}
            <Button
              variant="secondary"
              className="ml-auto"
              disabled={isPending}
              onClick={() => void run(() => setTrustedLender({ userId: id, isTrustedLender: !isTrustedLender }), {
                  success: isTrustedLender ? `${name} is no longer marked as trusted` : `${name} is now a Trusted Lender`,
                })}
            >
              {isTrustedLender ? "Remove trusted mark" : "Mark as trusted"}
            </Button>
          </li>
        )}
      </QueryList>
    </>
  );
}
