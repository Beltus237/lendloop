import { internalMutation } from "./_generated/server";
import { toDay } from "./lib/dates";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Moves the newest active loan into the past, to try out overdue reminders.
 * Internal: it can only be run from the command line with the admin key.
 *
 *   npx convex run demo:makeOverdue
 */
export const makeOverdue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const loan = await ctx.db
      .query("loans")
      .withIndex("by_due_date", (q) => q.eq("status", "approved"))
      .order("desc")
      .first();
    if (!loan) return "There is no active loan. Approve a request first.";
    const endDate = toDay(Date.now() - 2 * DAY_MS);
    await ctx.db.patch(loan._id, { startDate: toDay(Date.now() - 5 * DAY_MS), endDate });
    return `The loan is now overdue. It was due on ${endDate}.`;
  },
});
