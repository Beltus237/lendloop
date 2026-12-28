import { ConvexError } from "convex/values";

/**
 * Text that is safe to show. Only errors our backend raised on purpose carry a
 * message for the user; anything else gets a general answer.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError) {
    const { message } = error.data as { message?: unknown };
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}
