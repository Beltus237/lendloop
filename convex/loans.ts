import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireAdmin, requireUser } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { today } from "./lib/dates";
import { appError } from "./lib/errors";
import { queueNotification } from "./lib/notifications";
import { assertLoanDates, cleanOptionalText } from "./lib/validation";
import { getListedTool } from "./tools";

/** Requests the signed-in user has made. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(LIMITS.pageSize);
    return await Promise.all(loans.map((loan) => toLoanView(ctx, loan, { withNotes: true })));
  },
});

/** Requests other people have made for the signed-in user's tools. */
export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(LIMITS.pageSize);
    return await Promise.all(loans.map((loan) => toLoanView(ctx, loan, { withNotes: true })));
  },
});

/** Every loan, for admins. Private notes between neighbors are left out. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(LIMITS.pageSize);
    return await Promise.all(loans.map((loan) => toLoanView(ctx, loan, { withNotes: false })));
  },
});

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string(), note: v.optional(v.string()) },
  handler: async (ctx, { toolId, startDate, endDate, note }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    assertLoanDates(startDate, endDate);
    if (tool.ownerId === user._id) {
      throw appError("FORBIDDEN", "You can't borrow your own tool.");
    }
    if (tool.activeLoanId) {
      throw appError("CONFLICT", "This tool is on loan right now.");
    }

    const pending = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id).eq("status", "pending"))
      .take(LIMITS.pendingRequestsPerUser);
    if (pending.some((loan) => loan.toolId === toolId)) {
      throw appError("CONFLICT", "You already have a pending request for this tool.");
    }
    if (pending.length >= LIMITS.pendingRequestsPerUser) {
      throw appError("CONFLICT", "You have too many pending requests. Cancel one first.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      ownerId: tool.ownerId,
      borrowerId: user._id,
      startDate,
      endDate,
      status: "pending",
      note: cleanOptionalText("Message", note, LIMITS.loanNote),
    });
    await queueNotification(ctx, loanId, "requested");
    return null;
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await getLoanAs(ctx, loanId, "borrowerId");
    assertStatus(loan, "pending");
    await ctx.db.patch(loanId, { status: "cancelled" });
    await queueNotification(ctx, loanId, "cancelled");
    return null;
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans"), pickupNote: v.optional(v.string()) },
  handler: async (ctx, { loanId, pickupNote }) => {
    const loan = await getLoanAs(ctx, loanId, "ownerId");
    assertStatus(loan, "pending");
    const tool = await getListedTool(ctx, loan.toolId);
    // Convex mutations are serializable transactions, so two approvals at the
    // same moment can't both pass this check.
    if (tool.activeLoanId) {
      throw appError("CONFLICT", "This tool is already on loan. Mark it as returned first.");
    }
    if (loan.endDate < today()) {
      throw appError("CONFLICT", "These dates have passed. Decline the request instead.");
    }
    await ctx.db.patch(loanId, {
      status: "approved",
      pickupNote: cleanOptionalText("Pickup details", pickupNote, LIMITS.loanNote),
    });
    await ctx.db.patch(tool._id, { activeLoanId: loanId });
    await queueNotification(ctx, loanId, "approved");
    return null;
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await getLoanAs(ctx, loanId, "ownerId");
    assertStatus(loan, "pending");
    await ctx.db.patch(loanId, { status: "declined" });
    await queueNotification(ctx, loanId, "declined");
    return null;
  },
});

/** The lender confirms the tool is back, which makes it available again. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await getLoanAs(ctx, loanId, "ownerId");
    assertStatus(loan, "approved");
    await ctx.db.patch(loanId, { status: "returned", returnedAt: Date.now() });
    await ctx.db.patch(loan.toolId, { activeLoanId: undefined });
    await queueNotification(ctx, loanId, "returned");
    return null;
  },
});

/**
 * Loads a loan only if the signed-in user is its borrower or lender. A loan
 * that belongs to others looks the same as one that doesn't exist.
 */
async function getLoanAs(ctx: MutationCtx, loanId: Id<"loans">, party: "ownerId" | "borrowerId") {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan || loan[party] !== user._id) {
    throw appError("NOT_FOUND", "Request not found.");
  }
  return loan;
}

function assertStatus(loan: Doc<"loans">, expected: Doc<"loans">["status"]) {
  if (loan.status !== expected) {
    throw appError("CONFLICT", `This request is already ${loan.status}.`);
  }
}

/** What the UI may know about a loan: names, never emails or user ids. */
async function toLoanView(ctx: QueryCtx, loan: Doc<"loans">, { withNotes }: { withNotes: boolean }) {
  const [tool, owner, borrower, events] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(loan.ownerId),
    ctx.db.get(loan.borrowerId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(3),
  ]);
  return {
    id: loan._id,
    toolName: tool?.name ?? "Removed tool",
    toolCategory: tool?.category ?? "other",
    ownerName: owner?.name ?? "Former member",
    borrowerName: borrower?.name ?? "Former member",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    note: withNotes ? loan.note : undefined,
    pickupNote: withNotes ? loan.pickupNote : undefined,
    activity: events.map(({ _id, type, status, updatedAt }) => ({ id: _id, type, status, updatedAt })),
  };
}
