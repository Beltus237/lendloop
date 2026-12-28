import { ConvexError } from "convex/values";

export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "CONFLICT";

/**
 * An error whose message is safe to show to the user. Convex hides the details
 * of every other error from clients in production.
 */
export function appError(code: AppErrorCode, message: string) {
  return new ConvexError({ code, message });
}
