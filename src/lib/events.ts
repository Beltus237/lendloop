import type { Doc } from "@convex/_generated/dataModel";

type AutomationEvent = Doc<"automationEvents">;

export const EVENT_LABELS: Record<AutomationEvent["type"], string> = {
  requested: "Request notice",
  approved: "Approval notice",
  declined: "Decline notice",
  cancelled: "Cancellation notice",
  returned: "Return confirmation",
  overdue_reminder: "Reminder",
};

export const EVENT_STATUS_LABELS: Record<AutomationEvent["status"], string> = {
  queued: "queued",
  sending: "started sending",
  sent: "sent",
  failed: "could not be sent",
};
