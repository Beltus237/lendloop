/** Values shared by the Convex functions and the React UI. */

export const TOOL_CATEGORIES = [
  "power tools",
  "hand tools",
  "garden",
  "kitchen",
  "camping",
  "cleaning",
  "other",
] as const;
export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const TOOL_CONDITIONS = ["like new", "good", "fair", "well used"] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const LIMITS = {
  toolName: 80,
  toolDescription: 500,
  loanDays: 60,
  /** The borrower's message and the lender's pickup details. */
  loanNote: 300,
  /** Caps that stop one account from flooding the board. */
  listingsPerUser: 50,
  pendingRequestsPerUser: 20,
  /** Upper bound for any list query, so no query reads the whole table. */
  pageSize: 200,
} as const;
