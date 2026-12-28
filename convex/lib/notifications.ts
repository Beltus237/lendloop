import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export type NotificationType = Exclude<Doc<"automationEvents">["type"], "overdue_reminder">;

/**
 * Records a notification and schedules its delivery to n8n.
 *
 * Both happen inside the caller's transaction (the "outbox" pattern): if the
 * loan change is saved, the notification is too, and if it rolls back, nothing
 * is sent. n8n being down never blocks a user's action.
 */
export async function queueNotification(ctx: MutationCtx, loanId: Id<"loans">, type: NotificationType) {
  const eventId = await ctx.db.insert("automationEvents", {
    // Each status is reached at most once per loan, so this key is unique.
    key: `${type}:${loanId}`,
    loanId,
    type,
    status: "queued",
    updatedAt: Date.now(),
  });
  await ctx.scheduler.runAfter(0, internal.automation.deliverToN8n, { eventId, attempt: 1 });
}
