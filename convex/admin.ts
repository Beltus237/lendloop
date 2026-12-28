import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { appError } from "./lib/errors";

/** Members, without their email addresses: admins don't need them here. */
export const listMembers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").order("desc").take(LIMITS.pageSize);
    return users.map((user) => ({
      id: user._id,
      name: user.name,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    }));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), isTrustedLender: v.boolean() },
  handler: async (ctx, { userId, isTrustedLender }) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get(userId))) throw appError("NOT_FOUND", "Member not found.");
    await ctx.db.patch(userId, { isTrustedLender });
    return null;
  },
});

/** Everything that went wrong in the automations, so nothing fails silently. */
export const listFailures = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const [messages, runs] = await Promise.all([
      ctx.db
        .query("automationEvents")
        .withIndex("by_status", (q) => q.eq("status", "failed"))
        .order("desc")
        .take(50),
      ctx.db.query("workflowFailures").order("desc").take(20),
    ]);
    return {
      messages: messages.map(({ _id, type, error, updatedAt }) => ({ id: _id, type, error, updatedAt })),
      runs: runs.map(({ _id, _creationTime, workflowName, message }) => ({
        id: _id,
        workflowName,
        message,
        failedAt: _creationTime,
      })),
    };
  },
});

/** Sends a failed notification again. Reminders retry on the next daily run. */
export const retryNotification = mutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    await requireAdmin(ctx);
    const event = await ctx.db.get(eventId);
    if (!event) throw appError("NOT_FOUND", "Message not found.");
    if (event.status !== "failed" || event.type === "overdue_reminder") {
      throw appError("CONFLICT", "Only failed notifications can be sent again.");
    }
    await ctx.db.patch(eventId, { status: "queued", error: undefined, updatedAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.automation.deliverToN8n, { eventId, attempt: 1 });
    return null;
  },
});
