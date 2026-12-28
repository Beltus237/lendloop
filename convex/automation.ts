import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { today } from "./lib/dates";
import { requireEnv, sign } from "./lib/signing";

/**
 * The Convex half of the n8n integration. Everything here is internal: n8n
 * reaches it only through the signed endpoints in http.ts.
 *
 * A message moves through: queued -> sending -> sent | failed.
 * n8n must "claim" a message before emailing. Only one claim can succeed, so a
 * repeated webhook or workflow run can't send the same message twice.
 */

const MAX_DELIVERY_ATTEMPTS = 5;
const RETRY_BASE_MS = 10_000;
const DELIVERY_TIMEOUT_MS = 10_000;
/** A message with no news for this long is marked failed. Longer than all retries. */
const STUCK_AFTER_MS = 30 * 60 * 1000;
const MAX_ERROR_LENGTH = 300;
const REMINDER_BATCH_SIZE = 100;

// --- Convex -> n8n ---------------------------------------------------------

export const getEvent = internalQuery({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => await ctx.db.get(eventId),
});

/** Calls the n8n webhook, retrying after 10s, 40s, 160s and 640s. */
export const deliverToN8n = internalAction({
  args: { eventId: v.id("automationEvents"), attempt: v.number() },
  handler: async (ctx, { eventId, attempt }) => {
    const event = await ctx.runQuery(internal.automation.getEvent, { eventId });
    // Already claimed by an earlier attempt whose response was lost.
    if (event?.status !== "queued") return;

    try {
      // Only a reference is sent. n8n gets the details when it claims the
      // message, so a leaked webhook log contains no personal data.
      const body = JSON.stringify({ eventKey: event.key, sentAt: Date.now() });
      const response = await fetch(requireEnv("N8N_WEBHOOK_URL"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LendLoop-Signature": await sign(requireEnv("CONVEX_TO_N8N_SECRET"), body),
        },
        body,
        signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`n8n answered with HTTP ${response.status}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.warn(`Delivery ${attempt}/${MAX_DELIVERY_ATTEMPTS} of ${event.key} failed: ${message}`);
      if (attempt < MAX_DELIVERY_ATTEMPTS) {
        await ctx.scheduler.runAfter(
          RETRY_BASE_MS * 4 ** (attempt - 1),
          internal.automation.deliverToN8n,
          { eventId, attempt: attempt + 1 },
        );
      } else {
        await ctx.runMutation(internal.automation.recordResult, {
          eventKey: event.key,
          status: "failed",
          error: `Could not reach n8n: ${message}`,
        });
      }
    }
  },
});

// --- n8n -> Convex ---------------------------------------------------------

/** Overdue loans that still need a reminder today. Contains no personal data. */
export const listOverdue = internalQuery({
  args: {},
  handler: async (ctx) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_due_date", (q) => q.eq("status", "approved").lt("endDate", today()))
      .take(REMINDER_BATCH_SIZE);
    const due = [];
    for (const loan of loans) {
      const event = await getEventByKey(ctx, reminderKey(loan));
      if (!event || event.status === "failed") due.push({ loanId: loan._id });
    }
    return due;
  },
});

/** Claims an existing notification, identified by the key from the webhook. */
export const claimNotification = internalMutation({
  args: { eventKey: v.string() },
  handler: async (ctx, { eventKey }) => {
    const event = await getEventByKey(ctx, eventKey);
    if (!event || event.type === "overdue_reminder" || !isClaimable(event)) {
      return { claimed: false as const };
    }
    await ctx.db.patch(event._id, { status: "sending", error: undefined, updatedAt: Date.now() });
    return await toMessage(ctx, event);
  },
});

/** Claims today's reminder for a loan. There is one reminder per loan per day. */
export const claimReminder = internalMutation({
  args: { loanId: v.string() },
  handler: async (ctx, args) => {
    const loanId = ctx.db.normalizeId("loans", args.loanId);
    const loan = loanId && (await ctx.db.get(loanId));
    // Checked again here: the tool may have come back since the list was read.
    if (!loan || loan.status !== "approved" || loan.endDate >= today()) {
      return { claimed: false as const };
    }

    const key = reminderKey(loan);
    const event = await getEventByKey(ctx, key);
    if (event && !isClaimable(event)) return { claimed: false as const };
    if (event) {
      await ctx.db.patch(event._id, { status: "sending", error: undefined, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("automationEvents", {
        key,
        loanId: loan._id,
        type: "overdue_reminder",
        status: "sending",
        updatedAt: Date.now(),
      });
    }
    return await toMessage(ctx, { key, loanId: loan._id, type: "overdue_reminder" });
  },
});

/** Stores the outcome. Repeating a call changes nothing: "sent" is final. */
export const recordResult = internalMutation({
  args: {
    eventKey: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { eventKey, status, error }) => {
    const event = await getEventByKey(ctx, eventKey);
    if (!event || event.status === "sent") return { recorded: false };
    await ctx.db.patch(event._id, {
      status,
      error: status === "failed" ? (error ?? "Unknown error").slice(0, MAX_ERROR_LENGTH) : undefined,
      updatedAt: Date.now(),
    });
    return { recorded: true };
  },
});

export const recordWorkflowFailure = internalMutation({
  args: { executionId: v.string(), workflowName: v.string(), message: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("workflowFailures")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing) return { recorded: false };
    await ctx.db.insert("workflowFailures", {
      ...args,
      message: args.message.slice(0, MAX_ERROR_LENGTH),
    });
    return { recorded: true };
  },
});

/** Run by a cron job. Turns messages that went quiet into visible failures. */
export const failStuckEvents = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - STUCK_AFTER_MS;
    for (const status of ["queued", "sending"] as const) {
      const stuck = await ctx.db
        .query("automationEvents")
        .withIndex("by_status", (q) => q.eq("status", status).lt("updatedAt", cutoff))
        .take(100);
      for (const event of stuck) {
        await ctx.db.patch(event._id, {
          status: "failed",
          error: "No confirmation from n8n",
          updatedAt: Date.now(),
        });
      }
    }
  },
});

// --- Helpers ---------------------------------------------------------------

function reminderKey(loan: Doc<"loans">) {
  return `overdue_reminder:${loan._id}:${today()}`;
}

function isClaimable(event: Doc<"automationEvents">) {
  return event.status === "queued" || event.status === "failed";
}

async function getEventByKey(ctx: QueryCtx | MutationCtx, key: string) {
  return await ctx.db
    .query("automationEvents")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

/** The only fields n8n needs to write one email to one person. */
async function toMessage(
  ctx: QueryCtx,
  event: Pick<Doc<"automationEvents">, "key" | "loanId" | "type">,
) {
  const loan = await ctx.db.get(event.loanId);
  if (!loan) throw new Error(`Loan of event ${event.key} is missing`);
  // The lender hears about new and cancelled requests, the borrower about the rest.
  const recipientId =
    event.type === "requested" || event.type === "cancelled" ? loan.ownerId : loan.borrowerId;
  const [tool, recipient] = await Promise.all([ctx.db.get(loan.toolId), ctx.db.get(recipientId)]);
  if (!tool || !recipient) throw new Error(`Data of event ${event.key} is missing`);
  return {
    claimed: true as const,
    eventKey: event.key,
    type: event.type,
    to: recipient.email,
    recipientName: recipient.name,
    toolName: tool.name,
    startDate: loan.startDate,
    endDate: loan.endDate,
  };
}
