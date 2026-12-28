import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import { appError } from "./lib/errors";

/** The signed-in user's own profile, or null while it is being created. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return { name: user.name, role: user.role, isTrustedLender: user.isTrustedLender };
  },
});

/**
 * Creates or refreshes the user's row after sign-in. Everything comes from the
 * verified token, and the role is always "user" for new accounts.
 */
export const syncFromClerk = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw appError("UNAUTHENTICATED", "Please sign in first.");
    if (!identity.email) {
      throw appError("INVALID_INPUT", "Your account needs an email address to receive notifications.");
    }

    // Never fall back to the email address: names are visible to other users.
    const profile = {
      name: identity.name?.trim() || identity.givenName?.trim() || "Neighbor",
      email: identity.email.toLowerCase(),
    };

    const user = await getCurrentUser(ctx);
    if (!user) {
      await ctx.db.insert("users", {
        tokenIdentifier: identity.tokenIdentifier,
        ...profile,
        role: "user",
        isTrustedLender: false,
      });
    } else if (user.name !== profile.name || user.email !== profile.email) {
      await ctx.db.patch(user._id, profile);
    }
    return null;
  },
});

/**
 * Grants or removes the admin role. Internal, so it can't be called from the
 * app: only someone with the deployment's admin key can run it from the CLI.
 */
export const setRole = internalMutation({
  args: { email: v.string(), role: v.union(v.literal("admin"), v.literal("user")) },
  handler: async (ctx, { email, role }) => {
    const matches = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email.toLowerCase()))
      .collect();
    if (matches.length !== 1) {
      throw new Error(`Expected one user with that email, found ${matches.length}.`);
    }
    await ctx.db.patch(matches[0]._id, { role });
    return `${email} is now: ${role}`;
  },
});
