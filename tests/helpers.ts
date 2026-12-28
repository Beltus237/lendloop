import { convexTest } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { toDay } from "../convex/lib/dates";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const DAY_MS = 24 * 60 * 60 * 1000;

export const day = (offset: number) => toDay(Date.now() + offset * DAY_MS);

export const drill = {
  name: "Cordless drill",
  category: "power tools",
  condition: "good",
  description: "18V, two batteries.",
} as const;

/** A fresh in-memory backend with a lender, a borrower, a stranger, and an admin. */
export async function setup() {
  const t = convexTest(schema, modules);

  const signIn = async (name: string) => {
    const as = t.withIdentity({ name, email: `${name}@example.com`, subject: name });
    await as.mutation(api.users.syncFromClerk, {});
    return as;
  };
  const lender = await signIn("lender");
  const borrower = await signIn("borrower");
  const stranger = await signIn("stranger");
  const admin = await signIn("admin");
  await t.mutation(internal.users.setRole, { email: "admin@example.com", role: "admin" });

  await lender.mutation(api.tools.create, drill);
  const toolId = (await lender.query(api.tools.listMine, {}))[0].id;

  const requestLoan = async (): Promise<Id<"loans">> => {
    await borrower.mutation(api.loans.request, { toolId, startDate: day(0), endDate: day(3) });
    return (await borrower.query(api.loans.listMine, {}))[0].id;
  };

  /** An approved loan that was due yesterday. */
  const overdueLoan = async () => {
    const loanId = await requestLoan();
    await lender.mutation(api.loans.approve, { loanId });
    await t.run((ctx) => ctx.db.patch(loanId, { startDate: day(-5), endDate: day(-1) }));
    return loanId;
  };

  return { t, lender, borrower, stranger, admin, toolId, requestLoan, overdueLoan };
}

export const errorCode = (code: string) => ({ data: { code } });
