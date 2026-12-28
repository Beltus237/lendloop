import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { day, drill, errorCode, setup } from "./helpers";

// Scheduled deliveries to n8n are not run here; automation.test.ts covers them.
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("signed-out visitors", () => {
  test("see only the name and category of available tools", async () => {
    const { t, lender, requestLoan } = await setup();
    expect(await t.query(api.tools.listPublic, {})).toEqual([
      { name: "Cordless drill", category: "power tools" },
    ]);
    await lender.mutation(api.loans.approve, { loanId: await requestLoan() });
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });

  test("can't reach anything else", async () => {
    const { t, toolId } = await setup();
    const denied = errorCode("UNAUTHENTICATED");
    await expect(t.query(api.tools.list, {})).rejects.toMatchObject(denied);
    await expect(t.query(api.loans.listMine, {})).rejects.toMatchObject(denied);
    await expect(t.mutation(api.tools.create, drill)).rejects.toMatchObject(denied);
    await expect(t.mutation(api.tools.remove, { toolId })).rejects.toMatchObject(denied);
  });
});

describe("listings", () => {
  test("can be edited and deleted only by their owner", async () => {
    const { lender, stranger, toolId } = await setup();
    const change = { toolId, ...drill, name: "Hijacked" };
    await expect(stranger.mutation(api.tools.update, change)).rejects.toMatchObject(errorCode("FORBIDDEN"));
    await expect(stranger.mutation(api.tools.remove, { toolId })).rejects.toMatchObject(errorCode("FORBIDDEN"));
    await lender.mutation(api.tools.update, { ...change, name: "Hammer drill" });
    expect((await lender.query(api.tools.listMine, {}))[0].name).toBe("Hammer drill");
    await lender.mutation(api.tools.remove, { toolId });
    expect(await lender.query(api.tools.listMine, {})).toEqual([]);
  });

  test("can be removed but not edited by an admin, and pending requests are declined", async () => {
    const { admin, borrower, toolId, requestLoan } = await setup();
    await requestLoan();
    await expect(admin.mutation(api.tools.update, { toolId, ...drill })).rejects.toMatchObject(
      errorCode("FORBIDDEN"),
    );
    await admin.mutation(api.tools.remove, { toolId });
    expect((await borrower.query(api.loans.listMine, {}))[0].status).toBe("declined");
  });

  test("never expose the owner's email or id", async () => {
    const { borrower } = await setup();
    const listing = (await borrower.query(api.tools.list, {}))[0];
    expect(listing).toMatchObject({ ownerName: "lender", isMine: false });
    expect(JSON.stringify(listing)).not.toContain("@");
    expect(listing).not.toHaveProperty("ownerId");
  });

  test("reject blank and oversized text", async () => {
    const { lender } = await setup();
    for (const name of ["   ", "x".repeat(81)]) {
      await expect(lender.mutation(api.tools.create, { ...drill, name })).rejects.toMatchObject(
        errorCode("INVALID_INPUT"),
      );
    }
  });
});

describe("loans", () => {
  test("follow request, approve, return", async () => {
    const { lender, borrower, requestLoan } = await setup();
    const loanId = await requestLoan();
    await lender.mutation(api.loans.approve, { loanId });
    expect((await borrower.query(api.tools.list, {}))[0].isAvailable).toBe(false);
    await lender.mutation(api.loans.markReturned, { loanId });
    expect((await borrower.query(api.tools.list, {}))[0].isAvailable).toBe(true);
    await expect(lender.mutation(api.loans.markReturned, { loanId })).rejects.toMatchObject(
      errorCode("CONFLICT"),
    );
  });

  test("can be decided only by the lender, not the borrower, a stranger, or an admin", async () => {
    const { borrower, stranger, admin, requestLoan } = await setup();
    const loanId = await requestLoan();
    for (const user of [borrower, stranger, admin]) {
      for (const action of [api.loans.approve, api.loans.decline, api.loans.markReturned]) {
        await expect(user.mutation(action, { loanId })).rejects.toMatchObject(errorCode("NOT_FOUND"));
      }
    }
  });

  test("can be cancelled only by the borrower", async () => {
    const { lender, borrower, requestLoan } = await setup();
    const loanId = await requestLoan();
    await expect(lender.mutation(api.loans.cancel, { loanId })).rejects.toMatchObject(errorCode("NOT_FOUND"));
    await borrower.mutation(api.loans.cancel, { loanId });
    await expect(lender.mutation(api.loans.approve, { loanId })).rejects.toMatchObject(errorCode("CONFLICT"));
  });

  test("allow one active loan per tool", async () => {
    const { lender, borrower, stranger, toolId, requestLoan } = await setup();
    const first = await requestLoan();
    await stranger.mutation(api.loans.request, { toolId, startDate: day(1), endDate: day(2) });
    const second = (await stranger.query(api.loans.listMine, {}))[0].id;
    await lender.mutation(api.loans.approve, { loanId: first });
    await expect(lender.mutation(api.loans.approve, { loanId: second })).rejects.toMatchObject(
      errorCode("CONFLICT"),
    );
    await expect(lender.mutation(api.tools.remove, { toolId })).rejects.toMatchObject(errorCode("CONFLICT"));
    expect(await borrower.query(api.loans.listMine, {})).toHaveLength(1);
  });

  test("reject bad dates, own tools, and duplicate requests", async () => {
    const { lender, borrower, toolId, requestLoan } = await setup();
    const badDates = [
      [day(3), day(1)],
      [day(-5), day(1)],
      [day(0), day(90)],
      ["2026-02-31", "2026-03-02"],
      ["soon", "later"],
    ];
    for (const [startDate, endDate] of badDates) {
      await expect(
        borrower.mutation(api.loans.request, { toolId, startDate, endDate }),
      ).rejects.toMatchObject(errorCode("INVALID_INPUT"));
    }
    const dates = { startDate: day(0), endDate: day(1) };
    await expect(lender.mutation(api.loans.request, { toolId, ...dates })).rejects.toMatchObject(
      errorCode("FORBIDDEN"),
    );
    await requestLoan();
    await expect(borrower.mutation(api.loans.request, { toolId, ...dates })).rejects.toMatchObject(
      errorCode("CONFLICT"),
    );
  });

  test("are visible only to the two people involved", async () => {
    const { lender, borrower, stranger, requestLoan } = await setup();
    await requestLoan();
    expect(await lender.query(api.loans.listIncoming, {})).toHaveLength(1);
    expect(await borrower.query(api.loans.listMine, {})).toHaveLength(1);
    expect(await stranger.query(api.loans.listIncoming, {})).toEqual([]);
    expect(await stranger.query(api.loans.listMine, {})).toEqual([]);
  });
});

describe("loan notes", () => {
  test("reach the two people involved, but not admins or other members", async () => {
    const { lender, borrower, stranger, admin, toolId } = await setup();
    const dates = { startDate: day(0), endDate: day(2) };
    await borrower.mutation(api.loans.request, { toolId, ...dates, note: "  For a shelf.  " });
    const loanId = (await lender.query(api.loans.listIncoming, {}))[0].id;
    await lender.mutation(api.loans.approve, { loanId, pickupNote: "Blue door, after 6pm." });

    const notes = { note: "For a shelf.", pickupNote: "Blue door, after 6pm." };
    expect((await lender.query(api.loans.listIncoming, {}))[0]).toMatchObject(notes);
    expect((await borrower.query(api.loans.listMine, {}))[0]).toMatchObject(notes);
    const others = [await admin.query(api.loans.listAll, {}), await stranger.query(api.tools.list, {})];
    expect(JSON.stringify(others)).not.toMatch(/shelf|Blue door/);
  });

  test("are optional and limited in length", async () => {
    const { lender, borrower, toolId, requestLoan } = await setup();
    const tooLong = { toolId, startDate: day(0), endDate: day(2), note: "x".repeat(301) };
    await expect(borrower.mutation(api.loans.request, tooLong)).rejects.toMatchObject(errorCode("INVALID_INPUT"));
    const loanId = await requestLoan();
    await expect(
      lender.mutation(api.loans.approve, { loanId, pickupNote: "x".repeat(301) }),
    ).rejects.toMatchObject(errorCode("INVALID_INPUT"));
    await lender.mutation(api.loans.approve, { loanId, pickupNote: " " });
    expect((await borrower.query(api.loans.listMine, {}))[0].pickupNote).toBeUndefined();
  });
});

describe("tool list", () => {
  test("shows my own pending request, and the due date but not the borrower", async () => {
    const { lender, borrower, stranger, requestLoan } = await setup();
    const loanId = await requestLoan();
    expect((await borrower.query(api.tools.list, {}))[0].isRequestedByMe).toBe(true);
    expect((await stranger.query(api.tools.list, {}))[0].isRequestedByMe).toBe(false);
    await lender.mutation(api.loans.approve, { loanId });
    const listing = (await stranger.query(api.tools.list, {}))[0];
    expect(listing).toMatchObject({ isAvailable: false, dueBack: day(3) });
    expect(JSON.stringify(listing)).not.toContain("borrower");
  });
});

describe("admin functions", () => {
  test("are closed to regular users", async () => {
    const { t, lender, admin } = await setup();
    const denied = errorCode("FORBIDDEN");
    const userId = (await admin.query(api.admin.listMembers, {}))[0].id;
    await expect(lender.query(api.loans.listAll, {})).rejects.toMatchObject(denied);
    await expect(lender.query(api.admin.listMembers, {})).rejects.toMatchObject(denied);
    await expect(lender.query(api.admin.listFailures, {})).rejects.toMatchObject(denied);
    await expect(
      lender.mutation(api.admin.setTrustedLender, { userId, isTrustedLender: true }),
    ).rejects.toMatchObject(denied);
    await expect(t.query(api.loans.listAll, {})).rejects.toMatchObject(errorCode("UNAUTHENTICATED"));
  });

  test("let an admin mark a trusted lender and see all loans", async () => {
    const { admin, borrower, requestLoan } = await setup();
    await requestLoan();
    const lender = (await admin.query(api.admin.listMembers, {})).find((m) => m.name === "lender")!;
    await admin.mutation(api.admin.setTrustedLender, { userId: lender.id, isTrustedLender: true });
    expect((await borrower.query(api.tools.list, {}))[0].isTrustedLender).toBe(true);
    expect(await admin.query(api.loans.listAll, {})).toHaveLength(1);
  });

  test("signing in again never changes a role", async () => {
    const { admin } = await setup();
    await admin.mutation(api.users.syncFromClerk, {});
    expect((await admin.query(api.users.me, {}))?.role).toBe("admin");
  });
});
