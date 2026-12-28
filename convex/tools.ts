import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { appError } from "./lib/errors";
import { queueNotification } from "./lib/notifications";
import { cleanText } from "./lib/validation";
import { categoryValidator, conditionValidator } from "./schema";

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function cleanToolFields<T extends { name: string; description: string }>(fields: T): T {
  return {
    ...fields,
    // Names end up in email subjects, so they must stay on one line.
    name: cleanText("Name", fields.name.replace(/\s+/g, " "), LIMITS.toolName),
    description: cleanText("Description", fields.description, LIMITS.toolDescription),
  };
}

/** Loads a listing that still exists. */
export async function getListedTool(ctx: QueryCtx | MutationCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.removedAt !== undefined) {
    throw appError("NOT_FOUND", "This tool is no longer listed.");
  }
  return tool;
}

/**
 * The only query that works without signing in. It returns names and
 * categories and nothing else: no ids, owners, or descriptions.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_availability", (q) => q.eq("removedAt", undefined).eq("activeLoanId", undefined))
      .order("desc")
      .take(LIMITS.pageSize);
    return tools.map(({ name, category }) => ({ name, category }));
  },
});

/**
 * All listings, with availability. Owners appear by name only, and a tool on
 * loan shows when it is due back but not who has it.
 */
export const list = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_category", (q) => {
        const listed = q.eq("removedAt", undefined);
        return category ? listed.eq("category", category) : listed;
      })
      .order("desc")
      .take(LIMITS.pageSize);
    const myPending = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id).eq("status", "pending"))
      .take(LIMITS.pendingRequestsPerUser);
    const requested = new Set(myPending.map((loan) => loan.toolId));

    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          ...(await toListing(ctx, tool)),
          ownerName: owner?.name ?? "Former member",
          isTrustedLender: owner?.isTrustedLender ?? false,
          isMine: tool.ownerId === user._id,
          isRequestedByMe: requested.has(tool._id),
        };
      }),
    );
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id).eq("removedAt", undefined))
      .order("desc")
      .take(LIMITS.pageSize);
    return await Promise.all(tools.map((tool) => toListing(ctx, tool)));
  },
});

export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const listings = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id).eq("removedAt", undefined))
      .take(LIMITS.listingsPerUser);
    if (listings.length >= LIMITS.listingsPerUser) {
      throw appError("CONFLICT", `You can list up to ${LIMITS.listingsPerUser} tools.`);
    }
    await ctx.db.insert("tools", { ...cleanToolFields(args), ownerId: user._id });
    return null;
  },
});

/** Only the owner can edit a listing. Admins can remove listings, not rewrite them. */
export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...fields }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    if (tool.ownerId !== user._id) {
      throw appError("FORBIDDEN", "You can only edit your own listings.");
    }
    await ctx.db.patch(toolId, cleanToolFields(fields));
    return null;
  },
});

/**
 * Removes a listing. Owners can remove their own once it is back home; admins
 * can remove any listing at any time. Pending requests are declined, and an
 * active loan carries on so that it can still be returned.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    if (user.role !== "admin") {
      if (tool.ownerId !== user._id) {
        throw appError("FORBIDDEN", "You can only delete your own listings.");
      }
      if (tool.activeLoanId) {
        throw appError("CONFLICT", "Mark the current loan as returned before deleting this tool.");
      }
    }

    await ctx.db.patch(toolId, { removedAt: Date.now() });
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId).eq("status", "pending"))
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, { status: "declined" });
      await queueNotification(ctx, loan._id, "declined");
    }
    return null;
  },
});

async function toListing(ctx: QueryCtx, tool: Doc<"tools">) {
  const activeLoan = tool.activeLoanId && (await ctx.db.get(tool.activeLoanId));
  return {
    id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
    isAvailable: tool.activeLoanId === undefined,
    dueBack: activeLoan ? activeLoan.endDate : undefined,
  };
}
