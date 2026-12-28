import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { TOOL_CATEGORIES, TOOL_CONDITIONS } from "./lib/constants";

export const categoryValidator = v.union(...TOOL_CATEGORIES.map((c) => v.literal(c)));
export const conditionValidator = v.union(...TOOL_CONDITIONS.map((c) => v.literal(c)));

export const loanEventType = v.union(
  v.literal("requested"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
  v.literal("overdue_reminder"),
);

export default defineSchema({
  /** One row per person, linked to Clerk. Passwords and sessions stay in Clerk. */
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    /** Used only to send notifications. Never returned to other users. */
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    isTrustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    /** The approved loan that has not been returned yet. Unset = available. */
    activeLoanId: v.optional(v.id("loans")),
    /** Set instead of deleting the row, so loan history stays intact. */
    removedAt: v.optional(v.number()),
  })
    .index("by_owner", ["ownerId", "removedAt"])
    .index("by_availability", ["removedAt", "activeLoanId"])
    .index("by_category", ["removedAt", "category"]),

  /** A borrow request and, once approved, the loan itself. */
  loans: defineTable({
    toolId: v.id("tools"),
    /** Copied from the tool so rules don't depend on a later edit. */
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("cancelled"),
      v.literal("returned"),
    ),
    returnedAt: v.optional(v.number()),
    /** The borrower's message. Shown only to the two people involved. */
    note: v.optional(v.string()),
    /** Where and when to collect the tool, added by the lender on approval. */
    pickupNote: v.optional(v.string()),
  })
    .index("by_borrower", ["borrowerId", "status"])
    .index("by_owner", ["ownerId"])
    .index("by_tool", ["toolId", "status"])
    .index("by_due_date", ["status", "endDate"]),

  /**
   * Outbox and delivery log for every automated message. `key` is unique per
   * message, which is what makes retries safe.
   */
  automationEvents: defineTable({
    key: v.string(),
    loanId: v.id("loans"),
    type: loanEventType,
    status: v.union(
      v.literal("queued"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    error: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_loan", ["loanId"])
    .index("by_status", ["status", "updatedAt"]),

  /** Failed n8n runs, reported by the n8n error workflow. */
  workflowFailures: defineTable({
    executionId: v.string(),
    workflowName: v.string(),
    message: v.string(),
  }).index("by_execution", ["executionId"]),
});
