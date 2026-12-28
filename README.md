# LendLoop

Borrow what you need. Lend what you don’t.

A neighborhood tool-lending board. Neighbors list tools, ask to borrow them for a date range, and get automatic notifications and overdue reminders.

**Stack:** Next.js (App Router), TypeScript, Clerk, Convex, n8n, Tailwind CSS.

- [Local setup](#local-setup)
- [Try it](#try-it)
- [Architecture](#architecture)
- [Security](#security)
- [Data minimization](#data-minimization)
- [Environment variables](#environment-variables)
- [What I would change for production](#what-i-would-change-for-production)

## Local setup

You need Node.js 22.12 or newer, Docker with Compose, and a free [Clerk](https://dashboard.clerk.com) account. Convex and n8n run in Docker, so they need no account.

1. In Clerk, create an application. Make sure email is one of the sign-in options, because notifications need an address.
2. Activate the [Convex integration](https://dashboard.clerk.com/apps/setup/convex) for that application.
3. In Clerk, open [Sessions](https://dashboard.clerk.com/~/sessions). Under **Claims**, add the name and email to the token Convex receives, then save:

   ```json
   {
     "aud": "convex",
     "name": "{{user.full_name}}",
     "email": "{{user.primary_email_address}}"
   }
   ```

4. Install and configure:

   ```bash
   npm install
   cp .env.example .env.local   # then add your two Clerk keys
   npm run setup
   npm run dev
   ```

`npm run setup` creates the secrets, starts Docker, pushes the Convex functions, and imports the n8n credentials and workflows. It is safe to run again. The first run downloads the Docker images.

| What | Where |
| --- | --- |
| App | http://localhost:3100 |
| Test inbox (every email lands here, unless you [use Resend](#real-email)) | http://localhost:8025 |
| n8n (create a local owner account on the first visit) | http://localhost:5678 |

Other commands:

| Command | Purpose |
| --- | --- |
| `npm test` | Access rules, signatures, idempotency, and retries |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run convex` | Push Convex changes while you edit |
| `docker compose down` | Stop the services (add `-v` to delete their data) |

### Real email

To send real email through [Resend](https://resend.com), verify your domain there, add these to `.env`, and run `npm run setup` again:

```bash
RESEND_API_KEY=...             # a key with "Sending access" only
EMAIL_FROM=no-reply@example.com # an address on the verified domain
OPS_EMAIL=you@example.com       # hears about failed workflows
```

Remove `RESEND_API_KEY` and run it again to go back to the test inbox.

## Try it

1. Sign in as two people, for example in a normal and a private window. List a tool as one, and request it as the other.
2. Open the test inbox: the lender has an email. Approve the request, and the borrower gets one.
3. Make the loan overdue and run the daily reminder now:

   ```bash
   npx convex run demo:makeOverdue
   npm run reminders
   ```

   The loan shows “Reminder sent just now”. Run `npm run reminders` again: no second email is sent.
4. Make someone an admin:

   ```bash
   npx convex run users:setRole '{"email": "you@example.com", "role": "admin"}'
   ```

5. See a failure: run `docker compose stop mailpit` and approve or decline a request. After a few retries the admin page shows it. Run `docker compose start mailpit`, then choose “Send again”.

## Architecture

```mermaid
flowchart LR
  Browser -- "sign in" --> Clerk
  Browser -- "queries and mutations + Clerk token" --> Convex[(Convex)]
  Convex -- "1. signed webhook: message key only" --> N8N[n8n]
  N8N -- "2. signed: claim the message" --> Convex
  N8N -- "3. email" --> Inbox[Mailpit]
  N8N -- "4. signed: sent or failed" --> Convex
```

| Folder | Contents |
| --- | --- |
| `convex/` | Schema, business rules, access control, and the signed HTTP endpoints |
| `convex/lib/` | Authorization, validation, signing, and dates |
| `src/app/` | The public page and the signed-in pages |
| `src/components/` | Reusable UI, grouped by feature |
| `n8n/workflows/` | Exported workflows |
| `scripts/setup.mjs` | Local setup |
| `tests/` | Backend tests |

### The life of a message

Every message is a row in `automationEvents` with a unique key: `approved:<loan>`, or `overdue_reminder:<loan>:<date>`.

`queued` → `sending` → `sent` or `failed`

1. **Outbox.** A loan change and its message are saved in the same transaction. A message can’t be lost, and n8n being down never blocks a user.
2. **Claim.** n8n must claim a message before it emails. Convex transactions let only one claim succeed, so a repeated webhook or workflow run sends nothing twice.
3. **Result.** n8n reports `sent` or `failed`. `sent` is final, so repeating the call changes nothing.

### Workflows

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| Request notification | Webhook from Convex | Emails the lender or borrower when a request is created or changes status |
| Overdue reminders | Daily at 09:00 UTC | Emails each borrower with an overdue loan |
| Signed request to Convex | Called by the others | Signs and sends every call to Convex, in one place |
| Error handler | Any failed run | Emails the team and records the failure for admins |

### When something fails

| Failure | What happens |
| --- | --- |
| n8n is unreachable | Convex tries 5 times over about 14 minutes, then marks the message as failed |
| Convex is unreachable from n8n | 3 tries, then the run fails, and the error handler emails the team |
| The email server is down | 3 tries, then `failed` is recorded and the error handler runs |
| A message goes quiet | A Convex cron job marks it as failed after 30 minutes |

Admins see all failures and can resend notifications. Failed reminders are picked up by the next run.

**One known limit:** if an email is sent but every attempt to report it fails, the message ends up as failed, and resending it would send a second email. Closing that gap needs an email provider that accepts idempotency keys.

### Decisions

- **A tool has one active loan at a time, from approval until it is marked as returned.** Checking dates alone would let an overdue tool be promised to someone else. The cost is that a tool can’t be booked for later while it is out.
- **Dates are calendar days, not timestamps**, so a due date doesn’t move with time zones. Overdue is decided in UTC.
- **Removing a listing hides it** instead of deleting it, which keeps the loan history intact.
- **Only the lender can mark a loan as returned**, because they have the tool in hand.
- **A loan can last up to 60 days**, so one request can’t hold a tool indefinitely. The limit is one value in `convex/lib/constants.ts`.
- **Admins, including the first, are created from the command line**, so no screen or public function can grant the role. See step 4 of [Try it](#try-it).
- **Neighbors arrange the handover with two short notes**: a message with the request, and pickup details on approval. That avoids sharing email addresses or phone numbers.
- **Convex is self-hosted locally**, so it can reach n8n inside Docker without a public tunnel, and reviewers need one account fewer.

### Interface

The look comes from a workshop shadow board, where a painted outline shows which tool is missing. A solid yellow tool is available, and an outline alone means it is on loan. Status is always written out too, so nothing depends on color.

- **What needs you comes first.** Badges in the menu and a notice on the tools page show overdue loans and requests to answer. Loans are grouped by what they need, with finished ones under History.
- **Every tool shows its next step**: request it, see your request, or see when it is due back.
- **Phones get a tab bar and bottom sheets**, so the main actions are within reach of a thumb.
- **Empty pages explain what to do next**, and actions that can’t be undone ask first.

## Security

**Access control is enforced in Convex.** The UI hides what you can’t do, but nothing depends on that.

- Every private function starts with `requireUser` or `requireAdmin`. Identity comes from the verified Clerk token, never from an argument.
- Ownership is checked on each record. Someone else’s loan looks the same as one that doesn’t exist.
- Roles live in the database, so a change applies immediately. New accounts are always `user`, and only the command line can create an admin.
- Admins can remove listings, but can’t edit them or act on other people’s loans.

| | Visitor | User | Admin |
| --- | --- | --- | --- |
| See names and categories of available tools | ✓ | ✓ | ✓ |
| List, edit, and delete own tools | | ✓ | ✓ |
| Request tools, decide on requests for own tools | | ✓ | ✓ |
| Remove any listing, see all loans, mark Trusted Lenders | | | ✓ |

**Traffic between Convex and n8n is signed in both directions** with HMAC-SHA256.

- Each direction has its own secret.
- Signatures cover a timestamp, and messages older than 5 minutes are rejected. Toward Convex they also cover the method and path.
- Convex compares in constant time. n8n has no such comparison, so the workflow hashes both signatures again before comparing them.
- All Convex endpoints for n8n go through one function that checks the signature, then validates the body.

**Secrets** are generated locally and stored in git-ignored files, Convex environment variables, and encrypted n8n credentials. The exported workflows contain only references to credentials.

**Also:** a content security policy and other security headers, length limits on all text, caps on listings and open requests per user, and Docker ports that are only open to this computer.

## Data minimization

- The public list returns names and categories, without even an id.
- Other users see names, never email addresses. Admins don’t see email addresses either.
- Notes on a loan are visible only to the borrower and the lender. They are left out of the admin view and never sent to n8n.
- A tool on loan shows its due date to members, but not who has it.
- The webhook carries only a message key. n8n receives a name and address one message at a time, when it claims it.
- The list of overdue loans contains only ids.
- n8n doesn’t save successful runs. Failed runs are deleted after 7 days.
- Passwords and sessions stay in Clerk.

## Environment variables

| Variable | Stored in | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk, public by design |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk, server only |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Address of Convex |
| `CONVEX_SELF_HOSTED_URL`, `CONVEX_SELF_HOSTED_ADMIN_KEY` | `.env.local` | Used by the Convex command line only |
| `CONVEX_INSTANCE_SECRET`, `N8N_ENCRYPTION_KEY` | `.env` | Docker services |
| `CONVEX_TO_N8N_SECRET` | `.env`, Convex, n8n credential | Signs webhooks to n8n |
| `N8N_TO_CONVEX_SECRET` | `.env`, Convex, n8n credential | Signs calls to Convex |
| `RESEND_API_KEY`, `EMAIL_FROM`, `OPS_EMAIL` | `.env`, n8n | Optional, for [real email](#real-email) |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | The only token issuer Convex accepts |
| `N8N_WEBHOOK_URL` | Convex | Where Convex sends webhooks |

You fill in the two Clerk keys. `npm run setup` does the rest.

## What I would change for production

- **Hosting:** Convex Cloud, or self-hosted Convex on Postgres with tested backups. n8n on Postgres behind HTTPS, with only the webhook path public.
- **Secrets:** a secrets manager, with regular rotation. Rotation without downtime means accepting the old and new secret for a short time.
- **Email:** a real provider with SPF, DKIM, idempotency keys, bounce handling, and a way to choose which notifications to receive.
- **Abuse:** rate limits per user and per address, and bot protection at sign-up. Today there are only caps.
- **Privacy:** account deletion through Clerk webhooks, a retention period for old loans, and an audit log of admin actions.
- **Monitoring:** Sentry for errors, alerts on failed messages and on a missed daily run, and one id to follow a message through both systems.
- **Content security policy:** nonces instead of inline scripts.
- **Scale:** pagination. Lists currently stop at 200 rows, and a reminder run at 100 loans.
- **Delivery:** CI that runs the tests, browser tests of the main flows, and staging copies of Clerk, Convex, and n8n.
