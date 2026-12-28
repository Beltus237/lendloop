import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { canonicalRequest, sign, verify } from "../convex/lib/signing";
import { setup } from "./helpers";

const TO_N8N = "test-secret-convex-to-n8n";
const TO_CONVEX = "test-secret-n8n-to-convex";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("N8N_WEBHOOK_URL", "http://n8n.test/webhook/lendloop-events");
  vi.stubEnv("CONVEX_TO_N8N_SECRET", TO_N8N);
  vi.stubEnv("N8N_TO_CONVEX_SECRET", TO_CONVEX);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Backend = Awaited<ReturnType<typeof setup>>["t"];

/** Calls an endpoint the way n8n does. `tamper` changes the request after signing. */
async function callAsN8n(
  t: Backend,
  method: "GET" | "POST",
  path: string,
  payload?: unknown,
  tamper: { secret?: string; body?: string; path?: string; timestamp?: number } = {},
) {
  const body = payload === undefined ? "" : JSON.stringify(payload);
  const timestamp = String(tamper.timestamp ?? Date.now());
  const signature = await sign(
    tamper.secret ?? TO_CONVEX,
    canonicalRequest(timestamp, method, path, body),
  );
  return await t.fetch(tamper.path ?? path, {
    method,
    headers: { "X-LendLoop-Timestamp": timestamp, "X-LendLoop-Signature": signature },
    body: method === "POST" ? (tamper.body ?? body) : undefined,
  });
}

const claim = async (t: Backend, payload: unknown) =>
  await (await callAsN8n(t, "POST", "/automation/claim", payload)).json();

const report = async (t: Backend, payload: unknown) =>
  await (await callAsN8n(t, "POST", "/automation/result", payload)).json();

const overdue = async (t: Backend) =>
  (await (await callAsN8n(t, "GET", "/automation/overdue-loans")).json()).loans;

describe("signed endpoints", () => {
  test("reject wrong secrets, changed bodies, other paths, and old requests", async () => {
    const { t, overdueLoan } = await setup();
    const payload = { loanId: await overdueLoan() };
    const attempts = [
      { secret: "wrong" },
      { secret: TO_N8N }, // the other direction's secret must not work here
      { body: JSON.stringify({ loanId: "changed" }) },
      { path: "/automation/result" },
      { timestamp: Date.now() - 6 * 60 * 1000 },
    ];
    for (const tamper of attempts) {
      const response = await callAsN8n(t, "POST", "/automation/claim", payload, tamper);
      expect(response.status).toBe(401);
    }
    expect((await t.fetch("/automation/overdue-loans")).status).toBe(401);
  });

  test("reject unexpected fields", async () => {
    const { t } = await setup();
    const response = await callAsN8n(t, "POST", "/automation/result", {
      eventKey: "x",
      status: "sent",
      role: "admin",
    });
    expect(response.status).toBe(400);
  });
});

describe("overdue reminders", () => {
  test("list only loan ids, and share details only with a successful claim", async () => {
    const { t, overdueLoan } = await setup();
    const loanId = await overdueLoan();
    expect(await overdue(t)).toEqual([{ loanId }]);
    expect(await claim(t, { loanId })).toMatchObject({
      claimed: true,
      to: "borrower@example.com",
      toolName: "Cordless drill",
    });
  });

  test("are sent once a day, however often n8n runs", async () => {
    const { t, borrower, overdueLoan } = await setup();
    const loanId = await overdueLoan();
    const { eventKey } = await claim(t, { loanId });
    expect(await claim(t, { loanId })).toEqual({ claimed: false });

    expect(await report(t, { eventKey, status: "sent" })).toEqual({ recorded: true });
    expect(await report(t, { eventKey, status: "sent" })).toEqual({ recorded: false });
    expect(await report(t, { eventKey, status: "failed" })).toEqual({ recorded: false });
    expect(await overdue(t)).toEqual([]);

    const reminders = (await borrower.query(api.loans.listMine, {}))[0].activity.filter(
      (event) => event.type === "overdue_reminder",
    );
    expect(reminders).toMatchObject([{ status: "sent" }]);

    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    expect(await overdue(t)).toEqual([{ loanId }]);
  });

  test("can be retried after a failure", async () => {
    const { t, overdueLoan } = await setup();
    const loanId = await overdueLoan();
    const { eventKey } = await claim(t, { loanId });
    await report(t, { eventKey, status: "failed", error: "SMTP down" });
    expect(await overdue(t)).toEqual([{ loanId }]);
    expect(await claim(t, { loanId })).toMatchObject({ claimed: true, eventKey });
  });

  test("are not sent for a tool that has just been returned", async () => {
    const { t, lender, overdueLoan } = await setup();
    const loanId = await overdueLoan();
    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await claim(t, { loanId })).toEqual({ claimed: false });
  });
});

describe("notifications", () => {
  test("send a signed reference with no personal data", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
    const { t, requestLoan } = await setup();
    vi.stubGlobal("fetch", fetchMock);
    await requestLoan();
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1]!;
    const body = String(init.body);
    expect(Object.keys(JSON.parse(body))).toEqual(["eventKey", "sentAt"]);
    const signature = new Headers(init.headers).get("X-LendLoop-Signature")!;
    expect(await verify(TO_N8N, body, signature)).toBe(true);
  });

  test("go to the right person and can be claimed once", async () => {
    const { t, lender, requestLoan } = await setup();
    const loanId = await requestLoan();
    const requested = { eventKey: `requested:${loanId}` };
    expect(await claim(t, requested)).toMatchObject({ claimed: true, to: "lender@example.com" });
    expect(await claim(t, requested)).toEqual({ claimed: false });
    await lender.mutation(api.loans.approve, { loanId });
    expect(await claim(t, { eventKey: `approved:${loanId}` })).toMatchObject({
      to: "borrower@example.com",
    });
  });

  test("retry when n8n is down, then become a failure an admin can see and resend", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 503 }));
    const { t, admin, requestLoan } = await setup();
    vi.stubGlobal("fetch", fetchMock);
    await requestLoan();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(fetchMock).toHaveBeenCalledTimes(5);

    const { messages } = await admin.query(api.admin.listFailures, {});
    expect(messages).toMatchObject([{ type: "requested", error: expect.stringContaining("503") }]);

    fetchMock.mockImplementation(async () => new Response("{}"));
    await admin.mutation(api.admin.retryNotification, { eventId: messages[0].id });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  test("that go quiet are marked as failed", async () => {
    const { t, admin, overdueLoan } = await setup();
    await claim(t, { loanId: await overdueLoan() });
    vi.setSystemTime(Date.now() + 31 * 60 * 1000);
    await t.mutation(internal.automation.failStuckEvents, {});
    const { messages } = await admin.query(api.admin.listFailures, {});
    expect(messages.some((m) => m.type === "overdue_reminder")).toBe(true);
  });
});

test("workflow failures are recorded once per run", async () => {
  const { t, admin } = await setup();
  const failure = { executionId: "42", workflowName: "Overdue reminders", message: "Boom" };
  await callAsN8n(t, "POST", "/automation/failure", failure);
  await callAsN8n(t, "POST", "/automation/failure", failure);
  expect((await admin.query(api.admin.listFailures, {})).runs).toHaveLength(1);
});
