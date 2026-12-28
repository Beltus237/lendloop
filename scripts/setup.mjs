/**
 * Prepares the local environment. Safe to run again: existing secrets are kept.
 *
 *   npm run setup
 *
 * 1. Creates .env (Docker and integration secrets) and .env.local (the app).
 * 2. Starts Convex, n8n, and the test inbox in Docker.
 * 3. Pushes the Convex functions and their environment variables.
 * 4. Imports the n8n credentials and workflows, then turns the workflows on.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const DOCKER_ENV = ".env";
const APP_ENV = ".env.local";
const WORKFLOWS = "n8n/workflows";

const readEnv = (file) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

/** Adds only the variables that are missing. The file is readable by its owner only. */
function addMissing(file, values) {
  const current = readEnv(file);
  const missing = Object.entries(values).filter(([name]) => !current[name]);
  if (missing.length > 0) {
    const previous = existsSync(file) ? `${readFileSync(file, "utf8").trimEnd()}\n` : "";
    const lines = missing.map(([name, value]) => `${name}=${value}\n`).join("");
    writeFileSync(file, previous + lines, { mode: 0o600 });
  }
  return readEnv(file);
}

/** Runs a command without a shell. `input` keeps secrets out of process lists. */
function run(command, args, { input, capture = false } = {}) {
  return execFileSync(command, args, {
    input,
    encoding: "utf8",
    stdio: [input === undefined ? "ignore" : "pipe", capture ? "pipe" : "inherit", "inherit"],
  });
}
const compose = (args, options) => run("docker", ["compose", ...args], options);
const convex = (args, options) => run("npx", ["convex", ...args], options);

/** A Clerk publishable key contains the address of the app that issues tokens. */
function clerkIssuer(publishableKey) {
  const encoded = publishableKey?.match(/^pk_(?:test|live)_(.+)$/)?.[1];
  const host = encoded && Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
  return host && /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
}

/** Real email through Resend when a key is set. Otherwise the local test inbox catches everything. */
function emailSettings({ RESEND_API_KEY, EMAIL_FROM, OPS_EMAIL }) {
  if (!RESEND_API_KEY) {
    return {
      from: "no-reply@lendloop.test",
      ops: "ops@lendloop.test",
      smtp: { host: "mailpit", port: 1025, secure: false, disableStartTls: true, user: "", password: "" },
    };
  }
  const isAddress = (value) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value ?? "");
  if (!isAddress(EMAIL_FROM) || !isAddress(OPS_EMAIL)) {
    console.error(`RESEND_API_KEY is set, so ${DOCKER_ENV} also needs EMAIL_FROM and OPS_EMAIL, each a plain email address.`);
    process.exit(1);
  }
  return {
    from: EMAIL_FROM,
    ops: OPS_EMAIL,
    smtp: { host: "smtp.resend.com", port: 465, secure: true, disableStartTls: false, user: "resend", password: RESEND_API_KEY },
  };
}

/** The workflow files, with the addresses filled in. */
function loadWorkflows({ from, ops }) {
  return readdirSync(WORKFLOWS)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      const workflow = JSON.parse(readFileSync(`${WORKFLOWS}/${file}`, "utf8"));
      for (const { type, parameters } of workflow.nodes) {
        if (type !== "n8n-nodes-base.emailSend") continue;
        parameters.fromEmail = `LendLoop <${from}>`;
        if (parameters.toEmail === "ops@lendloop.test") parameters.toEmail = ops;
      }
      return workflow;
    });
}

console.log("\n1/4 Environment files");
const secret = () => randomBytes(32).toString("hex");
const secrets = addMissing(DOCKER_ENV, {
  CONVEX_INSTANCE_SECRET: secret(),
  N8N_ENCRYPTION_KEY: secret(),
  CONVEX_TO_N8N_SECRET: secret(),
  N8N_TO_CONVEX_SECRET: secret(),
});
const email = emailSettings(secrets);

const issuer = clerkIssuer(readEnv(APP_ENV).NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
if (!issuer || !readEnv(APP_ENV).CLERK_SECRET_KEY) {
  console.error(`Add your Clerk keys to ${APP_ENV} first. See "Local setup" in README.md.`);
  process.exit(1);
}

console.log("\n2/4 Docker services");
compose(["up", "-d", "--wait"]);
const adminKey = compose(["exec", "-T", "convex", "./generate_admin_key.sh"], { capture: true })
  .trim()
  .split("\n")
  .at(-1);
addMissing(APP_ENV, {
  CONVEX_SELF_HOSTED_URL: "http://127.0.0.1:3210",
  CONVEX_SELF_HOSTED_ADMIN_KEY: `"${adminKey}"`,
  NEXT_PUBLIC_CONVEX_URL: "http://127.0.0.1:3210",
});

console.log("\n3/4 Convex functions");
const convexEnv = {
  CLERK_JWT_ISSUER_DOMAIN: issuer,
  N8N_WEBHOOK_URL: "http://n8n:5678/webhook/lendloop-events",
  CONVEX_TO_N8N_SECRET: secrets.CONVEX_TO_N8N_SECRET,
  N8N_TO_CONVEX_SECRET: secrets.N8N_TO_CONVEX_SECRET,
};
for (const [name, value] of Object.entries(convexEnv)) {
  convex(["env", "set", name], { input: value });
}
convex(["dev", "--once"]);

console.log("\n4/4 n8n credentials and workflows");
const credentials = [
  {
    id: "lendloopConvexToN8n",
    name: "LendLoop: Convex to n8n secret",
    type: "crypto",
    data: { hmacSecret: secrets.CONVEX_TO_N8N_SECRET },
  },
  {
    id: "lendloopN8nToConvex",
    name: "LendLoop: n8n to Convex secret",
    type: "crypto",
    data: { hmacSecret: secrets.N8N_TO_CONVEX_SECRET },
  },
  {
    id: "lendloopSmtp",
    name: "LendLoop: email server",
    type: "smtp",
    data: email.smtp,
  },
];
/** The file exists only inside the container, and only during the import. */
function importToN8n(kind, items) {
  const script = `umask 077; f=$(mktemp); trap 'rm -f $f' EXIT; cat > $f; n8n import:${kind} --input=$f`;
  compose(["exec", "-T", "n8n", "sh", "-c", script], { input: JSON.stringify(items) });
}
importToN8n("credentials", credentials);
importToN8n("workflow", loadWorkflows(email));
// The order matters: a workflow can only go live after the ones it calls.
for (const id of [
  "lendloopSignedRequest",
  "lendloopErrorHandler",
  "lendloopNotification",
  "lendloopReminders",
]) {
  compose(["exec", "-T", "n8n", "n8n", "publish:workflow", `--id=${id}`]);
}
// n8n registers published workflows when it starts.
compose(["restart", "n8n"]);
compose(["up", "-d", "--wait"]);

console.log(`
Ready. Start the app with: npm run dev

  App         http://localhost:3100
  Test inbox  http://localhost:8025
  n8n         http://localhost:5678  (create a local owner account on first visit)

Email goes to ${secrets.RESEND_API_KEY ? `real inboxes through Resend, from ${email.from}` : "the test inbox only"}.
`);
