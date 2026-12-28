"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { QueryList } from "@/components/ui/QueryList";
import { useAction } from "@/hooks/useAction";
import { timeAgo } from "@/lib/dates";
import { EVENT_LABELS } from "@/lib/events";

/** Messages that were not delivered, and n8n runs that failed. */
export function FailureList() {
  const failures = useQuery(api.admin.listFailures, {});
  const retry = useMutation(api.admin.retryNotification);
  const { run, isPending, error } = useAction();

  return (
    <div className="space-y-4">
      <ErrorNote message={error} />
      <QueryList
        items={failures?.messages}
        layout="table"
        empty={
          <p className="rounded-2xl bg-good-soft px-5 py-4 font-medium text-good">Every message was delivered.</p>
        }
      >
        {(message) => (
          <li key={message.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div>
              <p className="font-medium">
                {EVENT_LABELS[message.type]} failed {timeAgo(message.updatedAt)}
              </p>
              <p className="text-sm text-muted">{message.error}</p>
            </div>
            {message.type === "overdue_reminder" ? (
              <span className="text-sm text-muted">Tried again on the next daily run</span>
            ) : (
              <Button
                variant="secondary"
                disabled={isPending}
                onClick={() => void run(() => retry({ eventId: message.id }), { success: "Sending again" })}
              >
                Send again
              </Button>
            )}
          </li>
        )}
      </QueryList>
      {failures && failures.runs.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">Failed n8n runs ({failures.runs.length})</summary>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
            {failures.runs.map((failure) => (
              <li key={failure.id} className="px-5 py-3 text-sm">
                <p className="font-medium">
                  {failure.workflowName}, {timeAgo(failure.failedAt)}
                </p>
                <p className="break-words text-muted">{failure.message}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
