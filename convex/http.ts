import { httpRouter } from "convex/server";
import { z } from "zod";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { canonicalRequest, isFresh, requireEnv, verify } from "./lib/signing";

/** Endpoints for n8n. Every one requires a fresh, valid HMAC signature. */
const http = httpRouter();

const MAX_BODY_LENGTH = 10_000;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/**
 * Registers an endpoint that checks the signature, then the input, then runs.
 * New endpoints can't forget either check, because this is the only way in.
 */
function signedRoute<Schema extends z.ZodType>(
  method: "GET" | "POST",
  path: string,
  schema: Schema,
  handler: (ctx: ActionCtx, input: z.output<Schema>) => Promise<unknown>,
) {
  http.route({
    method,
    path,
    handler: httpAction(async (ctx, request) => {
      const timestamp = request.headers.get("X-LendLoop-Timestamp") ?? "";
      const signature = request.headers.get("X-LendLoop-Signature") ?? "";
      const body = await request.text();
      if (body.length > MAX_BODY_LENGTH) return json(413, { error: "Body too large" });

      const authentic =
        isFresh(timestamp) &&
        (await verify(
          requireEnv("N8N_TO_CONVEX_SECRET"),
          canonicalRequest(timestamp, method, path, body),
          signature,
        ));
      // One answer for every cause, so a caller can't probe what was wrong.
      if (!authentic) return json(401, { error: "Invalid signature" });

      const input = schema.safeParse(parseJson(body));
      if (!input.success) return json(400, { error: "Invalid body" });
      return json(200, await handler(ctx, input.data));
    }),
  });
}

function parseJson(body: string): unknown {
  try {
    return body ? JSON.parse(body) : {};
  } catch {
    return undefined;
  }
}

signedRoute("GET", "/automation/overdue-loans", z.object({}), async (ctx) => ({
  loans: await ctx.runQuery(internal.automation.listOverdue, {}),
}));

signedRoute(
  "POST",
  "/automation/claim",
  z.union([
    z.strictObject({ eventKey: z.string().max(200) }),
    z.strictObject({ loanId: z.string().max(100) }),
  ]),
  async (ctx, input) =>
    "eventKey" in input
      ? await ctx.runMutation(internal.automation.claimNotification, input)
      : await ctx.runMutation(internal.automation.claimReminder, input),
);

signedRoute(
  "POST",
  "/automation/result",
  z.strictObject({
    eventKey: z.string().max(200),
    status: z.enum(["sent", "failed"]),
    error: z.string().optional(),
  }),
  async (ctx, input) => await ctx.runMutation(internal.automation.recordResult, input),
);

signedRoute(
  "POST",
  "/automation/failure",
  z.strictObject({
    executionId: z.string().max(100),
    workflowName: z.string().max(200),
    message: z.string(),
  }),
  async (ctx, input) => await ctx.runMutation(internal.automation.recordWorkflowFailure, input),
);

export default http;
