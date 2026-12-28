import { timeAgo } from "@/lib/dates";
import { EVENT_LABELS, EVENT_STATUS_LABELS } from "@/lib/events";
import type { Loan } from "@/lib/loans";

/** Recent automated messages for a loan, e.g. "Reminder sent 2 days ago". */
export function ActivityList({ activity }: { activity: Loan["activity"] }) {
  if (activity.length === 0) return null;
  return (
    <ul aria-label="Automated messages" className="mt-3 space-y-0.5 border-l-2 border-line pl-3 text-xs text-muted">
      {activity.map(({ id, type, status, updatedAt }) => (
        <li key={id} className={status === "failed" ? "text-danger" : undefined}>
          {EVENT_LABELS[type]} {EVENT_STATUS_LABELS[status]} {timeAgo(updatedAt)}
        </li>
      ))}
    </ul>
  );
}
