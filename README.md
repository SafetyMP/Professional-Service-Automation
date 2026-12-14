# Professional Service Automation

A TypeScript and Next.js application for consulting firms. Follow an engagement from client setup, staffing and weekly approvals through work in progress, invoicing, project margins and accounting journals. Prisma connects the application to PostgreSQL. A read-only command-line planner can review billing records independently.

**[Business demo · Friday close](https://safetymp.github.io/Professional-Service-Automation/)**

Two teams share one client approval. Decide which charges can go forward when that approval changes. The public simulation uses fictional records. Open **Technical** to run an hourly or fixed-fee project week, trace the Friday calculation or explore 12 application areas. These examples cannot modify invoices, store receipts or contact accounting providers.

[Quick start](#quick-start) · [Project week](#run-a-project-week) · [Connected app](#run-the-application) · [Architecture](#architecture) · [Code map](#code-map) · [Invoice actions](#invoice-actions-and-exports) · [Checks](#verify-and-contribute) · [Docs](docs/README.md)

## Quick start

Use Node.js 22 and npm 10.9.2. These commands need no database.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
npm run realize
npm test -- tests/review-register.test.ts tests/rebill-plan.test.ts tests/workweek.test.ts
```

The [planner](scripts/review-register.ts) replaces both drafts in a local copy. The $3,000 proposal fits the revised approval (`proposedCents: 300000`, `overCents: 0`). Owners still need to confirm the work. Omit `--plan` and its arguments to review every order. [Input format and limits](docs/guides/rebilling.md#check-a-local-file) explain how to supply a complete USD snapshot. The [lifecycle example](scripts/realize-demo.ts) separately checks draft, issue and void transitions.

<details>
<summary>Register input, revision checks and interpretation</summary>

Supply a UTF-8 JSON file up to 1 MiB. Use integer cents and basis points. The CLI rejects duplicate keys. A proposal names an order, its latest approval and one replacement amount per open draft. Use zero to defer a draft. An older revision, missing line or increase fails validation.

In the [sample register](src/app/case/queue/register.json), WD-14 has competing drafts, RD-07 has an issued excess and LS-22 has a new approval at the same percentage. In the queue, compare a pending credit with a posted one. Only a posted credit linked to the original invoice reduces net issuance. A snapshot cannot establish that all invoices were supplied or that someone else has not changed the ledger.

</details>

## Run a project week

For a local copy, run `npm run build:demo` after installation and open `out/index.html`. If the archived appendix commit is missing, [fetch it first](docs/guides/exception-queue.md#rebuild-the-public-exercise). Choose **Technical → Run a project week**. Each example starts with $3,600 issued.

| Try this | Expected result |
| --- | --- |
| **Hourly work** · Approve 8 hours at $150 after 24 hours were approved. | Utilization rises from 60% to 80% of the 40-hour week. There is $1,200 to draft. Rejecting the time leaves utilization at 60%. |
| Draft $1,200, then void it. Draft again and mark sent, then paid. | A draft holds the line while it remains unbilled. Voiding releases it. Sending moves the $1,200 into issued value. Marking paid leaves issued value at $4,800. |
| **Fixed fee** · Draft at 80% of $6,000, then move client acceptance to 70%. | The $1,200 draft stays reserved. Approval falls to $4,200, so commitments exceed it by $600. Void the draft and $600 becomes available. If you marked it sent instead, Finance must reconcile the issued excess. |

[The simulation](src/app/case/plan/project-week.tsx) uses the [utilization rules](lib/resources/utilization.ts), [invoice transitions](lib/billing/realization.ts) and [progress calculation](lib/billing/contract-billing.ts). It models one additional invoice for each arrangement. No database, authentication or provider calls run here. **Reset week** clears both examples. **Back to Friday** restores the original proposal. [Regression tests](tests/workweek.test.ts) compare both reservation states against the connected calculator at every whole percentage.

## Run the application

Use PostgreSQL 16 on a fresh, disposable volume. Copy `.env.example` to `.env` in a new checkout, generate a private `AUTH_SECRET` with `openssl rand -base64 32` and set `AUTH_URL=http://localhost:3005`. Check that `DIRECT_URL` uses the migration role and `DATABASE_URL` uses the restricted `psa_app` role on the same local database. Leave accounting credentials unset. See [local setup](docs/engineering/development.md#local-setup).

```sh
docker compose up -d --wait
npm run db:migrate
./node_modules/.bin/prisma db execute --file prisma/rls.sql
node --env-file=.env --import tsx scripts/seed-demo.ts --if-empty
npm run dev -- -p 3005
```

The guarded seed skips populated databases. **`npm run db:seed` resets data.** Use [local sign-in](http://localhost:3005/login) with organization `demo-firm` and the [local-only demo credentials](docs/engineering/development.md#local-setup). The home page sends signed-out visitors to the simulation. Expand **Workflow guide and feature limits** on the [dashboard](src/app/dashboard/workflows.tsx) to distinguish available tools, provider connections and the separate fictional approval review.

### Follow a transaction across roles

1. **Consultant** · As `consultant1@demo.com`, open [Time](src/app/time/page.tsx), select an active project and check the entry date. Choose **Add Entry**, then **Submit**. In [Expenses](src/app/expenses/page.tsx), add a categorized billable cost with an optional receipt and submit it separately.
2. **Manager** · As `manager@demo.com`, follow the dashboard counts to pending [time](src/app/time/page.tsx) and [expense](src/app/expenses/page.tsx) approvals. Review or reject individual entries, or approve selected expenses together. Compare the same week in [Utilization](src/app/resources/utilization/page.tsx). Approval changes actual hours. The pending queue spans all weeks.
3. **Admin** · As `admin@demo.com`, open the project from the budget table. **Review draft for this project** selects it in [Invoices](src/app/invoices/page.tsx). For time and materials, choose dates covering the approved entries. Only billable, unbilled lines without an existing invoice line qualify. Check rates before generating.
4. **Review** · Follow [Profitability](src/app/reports/profitability/page.tsx) to the project's margin breakdown. Compare billed and unbilled value, labor cost, expenses and each person's contribution. Approval and issue affect different measures. Margin includes unbilled work and does not establish collection.

<details>
<summary>Configure an engagement and try each billing model with the seed data</summary>

Managers can [edit a client contact or archive it](src/app/clients/page.tsx), create an [active project](src/app/projects/page.tsx) and use [project sections](src/app/projects/%5Bid%5D/page.tsx) to add members, create or complete tasks, set the budget and manage delivery. Administrators set capacity, skills, cost and billing rates in [Resources](src/app/resources/page.tsx). Project rate overrides take precedence when present. The project editor has no field for overrides. Try a resource rate change on Cloud Migration, which has no project override. Managers assign planned hours over dates. Allocations spanning weeks are prorated. Planned hours over capacity flag overload even if actual hours are lower.

| Seeded project | What to try |
| --- | --- |
| Digital Transformation | On a fresh [seed](scripts/seed-demo.ts), inspect INV-00001. Five approved entries total 20 hours at the project rate of $150. The $3,000 draft holds these hours as unbilled work. Mark Sent to count them as billed or void the draft to make them available again. [Fixture check](tests/integration/seed-draft.ts) |
| ERP Integration | On a fresh seed with $24,000 issued, enter 51% of $48,000 to preview $480. Generate that draft, reopen the project and enter 50%. The [preview](src/components/billing/invoice-generate-form.tsx) shows a $480 excess. Voiding the draft releases it. |
| Security Audit | Enter a retainer amount within the remaining $12,000 contract. The retainer form uses a dollar amount. The percentage field is specific to fixed fees. |
| Mobile App Build | Select the ready $35,000 MVP Build milestone. Follow **Review milestone readiness** to inspect, reorder or mark planned deliveries ready. Issued milestones are locked. |

The [week selector](src/components/layout/week-navigation.tsx) keeps the week when switching between time and utilization. The [role and navigation tests](tests/e2e/workflows.spec.ts) exercise the editor, dashboard links and preview. The writer rechecks commitments at save time. Client approval and scope still require confirmation outside the app.

</details>

## Architecture

1. [App Router pages and API routes](src/app/) handle navigation, forms, receipts, PDFs and provider callbacks. [NextAuth](lib/auth/config.ts) checks credentials and organization membership. [Server actions](src/app/actions.ts) apply role checks before calling domain services.
2. Each [domain service](lib/) owns its data access. Cross-domain calls use public service interfaces. [Prisma transactions](lib/tenancy/with-org-context.ts) set the organization for [PostgreSQL row policies](prisma/rls.sql). Review the [schema](prisma/schema.prisma) alongside [migrations](prisma/migrations/).
3. Selected time, expense and invoice actions write [audit rows](lib/audit/write-audit-log.ts). The [event bus](lib/events/bus.ts) calls handlers in the current process. It provides no durable message queue or delivery guarantee.
4. The [standalone build](scripts/build-demo.ts) bundles the public case separately from the authenticated app. It shares browser-safe rules with the server. The [technical explorer](src/app/case/plan/practice.ts) labels illustrative workflows separately from computations it runs.

## Code map

<details>
<summary>Engagements and operations · clients, staffing, expenses and reporting</summary>

| Capability | Implementation | What to check |
| --- | --- | --- |
| Clients, projects and tasks | [Contact and archive operations](lib/clients/service.ts), [project budgets, models, rate overrides, membership and tasks](lib/projects/service.ts) | [Role thresholds](tests/rbac.test.ts) cover authorization logic. Try setup and task completion manually as a manager. |
| Staffing and time | [Profiles, skills, rates, capacity and allocations](lib/resources/service.ts), [weekly entries and approvals](lib/time/service.ts) | [Utilization](tests/utilization.test.ts) counts approved hours. Compare with the [dashboard](lib/dashboard/service.ts), where budget burn includes submitted time. |
| Expenses | [Submission and bulk approval](lib/expenses/service.ts), [categories](lib/expenses/categories.ts), [totals](lib/expenses/summary.ts), [storage](lib/expenses/receipt-storage.ts) and [receipt access](src/app/api/expenses/%5Bid%5D/receipt/route.ts) | [Validation](tests/expenses.test.ts) and [forms](tests/e2e/expenses.spec.ts). Receipts need persistent storage. Supported images and PDFs are capped at 5 MiB. |
| Performance | [Dashboard metrics](lib/dashboard/service.ts), [project and person reporting](lib/reporting/service.ts), [contract calculations](lib/reporting/contract-profitability.ts) | [Costs and margins](tests/profitability.test.ts), [unbilled balances](tests/contract-profitability.test.ts) and [dashboard smoke test](tests/e2e/smoke.spec.ts). Margin includes unbilled work. |

</details>

<details>
<summary>Billing and accounting · invoice models, controls and provider mappings</summary>

| Capability | Implementation | What to check |
| --- | --- | --- |
| Time and materials | [Draft writer](lib/billing/service.ts) selects approved, uninvoiced billable time and expenses for the date range. A project rate overrides the resource rate. | [Rates, numbering and CSV](tests/billing.test.ts). Missing rates block a time draft. |
| Fixed fee and retainer | [Contract calculation](lib/billing/contract-billing.ts) handles amounts and progress. The writer locks the project and counts draft reservations. | [Progress and limits](tests/contract-billing.test.ts), [concurrent reservations and model changes](tests/integration/contract-reservations.ts). |
| Milestone billing | [Schedule and reorder](lib/milestones/service.ts), [contract total](lib/milestones/validation.ts) and [ready-state check](lib/billing/milestone-billing.ts) | [Schedule limits](tests/milestones-validation.test.ts) and [eligibility](tests/milestone-billing.test.ts). Only ready milestones can be drafted. |
| Invoice lifecycle | [Ledger and source transitions](lib/billing/realization.ts), [invoice detail](src/app/invoices/%5Bid%5D/page.tsx), [print view](src/app/invoices/%5Bid%5D/print/page.tsx) and [PDF](lib/billing/invoice-pdf.ts) | [Ledger tests](tests/contract-billing.test.ts) and [PDF test](tests/invoice-pdf.test.ts). A draft reserves capacity. Issue consumes the source work. Voiding a draft releases it. |
| Posting and journals | [Line rounding](lib/billing/posting.ts), [chart of accounts](lib/settings/accounting.ts), [reconciliation](lib/billing/journal-postings.ts) and [single or batch CSV formats](lib/billing/accounting-export.ts) | [Posted cents](tests/invoice-posting.test.ts), [signed balance](tests/journal-balance.test.ts) and [formats](tests/accounting-export.test.ts). A header mismatch blocks journal output. |
| Xero and QuickBooks | [Xero manual journals](lib/accounting/xero/push-invoice.ts), [QuickBooks journal entries](lib/accounting/quickbooks/push-invoice.ts), [OAuth routes](src/app/api/integrations/) and [connection storage](lib/accounting/connections.ts) | [Xero mapping](tests/milestones-validation.test.ts), [QuickBooks mapping](tests/quickbooks-journals.test.ts), [signed state](tests/oauth-state.test.ts) and [refresh](tests/accounting-connections.test.ts). These checks do not confirm external posting. |

</details>

### Invoice actions and exports

In [invoice detail](src/app/invoices/%5Bid%5D/page.tsx), admins follow **Draft → Mark Sent → Mark Paid**. Mark Sent consumes the reserved work. Mark Paid records payment without counting the invoice again. Before issue, **Void draft** deletes the draft and releases its reservations. These [local state changes](lib/billing/service.ts) do not email a client, collect funds or post to a provider.

| Where | Who | Available outputs |
| --- | --- | --- |
| [Invoices list](src/app/invoices/page.tsx) | Admins | **Journal CSV**, **Xero CSV** and **QuickBooks CSV** for the batch of sent and paid invoices. The batch excludes every `DRAFT`. |
| [One invoice](src/app/invoices/%5Bid%5D/page.tsx) | Signed-in users with access to that organization’s invoice | **Export Lines CSV**, [Download PDF](src/app/api/invoices/%5Bid%5D/pdf/route.ts), [Preview Invoice for printing](src/app/invoices/%5Bid%5D/print/page.tsx) and all three journal CSV formats when balanced. This includes drafts. |

If posted lines disagree with the subtotal, [reconciliation](tests/journal-balance.test.ts) suppresses all three journal formats for the affected invoice or the entire batch. The detail page also hides provider pushes and shows an error. Lines, PDF and print remain available for investigation.

[Provider setup](docs/engineering/deploy.md#optional-accounting-integrations) is optional. Admins connect, disconnect and push journals. Production token exchange and refresh require a stable [encryption key](lib/crypto/token-vault.ts). Keep credentials out of demo environments. A saved provider ID blocks repeat pushes. Reconcile an interrupted request with the provider before retrying.

<details>
<summary>Accounting settings, API routes and operational boundaries</summary>

- Managers map receivables, service revenue and reimbursable expenses in [Accounting Settings](src/app/settings/accounting/page.tsx). Only admins can authorize a connection, disconnect or push journals. The CSV formats work without provider credentials.
- Set `XERO_CLIENT_ID` and `XERO_CLIENT_SECRET` for [Xero](lib/accounting/xero/config.ts), or `QUICKBOOKS_CLIENT_ID` and `QUICKBOOKS_CLIENT_SECRET` for [QuickBooks](lib/accounting/quickbooks/config.ts). QuickBooks defaults to sandbox. Set `ACCOUNTING_TOKEN_ENCRYPTION_KEY` before production token exchange or refresh and retain that key. Register the callback under the deployed `AUTH_URL`.
- [OAuth handlers](src/app/api/integrations/) use `GET /api/integrations/{provider}/connect` and `GET /api/integrations/{provider}/callback` for `xero` or `quickbooks`. The callback verifies signed state. Xero selects the first returned connection. Confirm the organization before posting. `POST /api/integrations/{provider}/disconnect` removes the local connection.
- The admin invoice actions and `POST /api/invoices/{id}/{provider}` can create a [Xero manual journal](src/app/api/invoices/%5Bid%5D/xero/route.ts) or [QuickBooks journal entry](src/app/api/invoices/%5Bid%5D/quickbooks/route.ts). A single balanced draft may expose a push action. Confirm invoice status and destination first. Provider writes are separate from CSV generation.

</details>

<details>
<summary>Read-only cases and developer tools · planner, queue and appendix</summary>

| Entry point | Purpose | Tests |
| --- | --- | --- |
| [Friday close](src/app/case/plan/rebill-plan.tsx) and [technical panel](src/app/case/plan/technical-check.tsx) | Compare draft splits, signed scope, purchase orders and approval boundaries. Explore 12 application areas. | [Case flow](tests/e2e/rebill-plan.spec.ts) and [explorer](tests/practice.test.ts) |
| [Exception queue](src/app/case/queue/billing-queue.tsx) and [register engine](lib/billing/review-register.ts) | Check revisions, issued amounts, posted credits and open drafts against the [snapshot](src/app/case/queue/register.json). The [CLI parser](lib/billing/parse-register.ts) cannot detect omitted records. | [Register](tests/review-register.test.ts), [proposals](tests/rebill-plan.test.ts) and [queue](tests/e2e/exception-queue.spec.ts) |
| [Single-draft appendix](src/app/case/billing-review.tsx) and [trial inspector](src/app/case/technical/selected-trace.tsx) | Compare issue and void outcomes against [recorded trials](scripts/record-billing-case.ts) and estimate [pilot effort](src/app/case/pilot-worksheet.tsx). | [Keyboard navigation and bookmarks](tests/e2e/billing-review.spec.ts) and [exception review](tests/e2e/consulting-billing.spec.ts) |

</details>

## Verify and contribute

| Command | Scope |
| --- | --- |
| `./scripts/verify.sh` | Clean install, lint, types, unit tests, module boundaries, Prisma validation and the threat model gate. |
| `npm run verify:lean` and `npm run verify:posting` | With Elan, check the [billing models](formal/README.md) and compare [posting adapter traces](scripts/verify-invoice-posting.ts) against Lean. Proofs cover specified arithmetic and transitions. |
| `npm run build:demo` then `node --import tsx scripts/check-demo.ts` | Build the public case in `out/` and check it in Chromium. Fetch the [preserved appendix commit](docs/guides/exception-queue.md#rebuild-the-public-exercise) if it is absent locally. |
| `node --import tsx scripts/record-billing-case.ts --check` | Compare the saved single-draft trials with current calculations without rewriting them. |
| `npm run tenancy` and `./scripts/adversarial.sh` | The [isolation probe](scripts/tenancy-proof.mjs) writes fixtures and requires a disposable database with both roles. [Action denial tests](tests/adversarial-deny.test.ts) run independently. |
| `npm run build` and `npm run test:e2e` | Build Next.js, then run browser tests against a running, seeded app with Playwright Chromium. [CI](.github/workflows/ci.yml) also checks concurrent invoice writers against PostgreSQL. |

<details>
<summary>Development commands, deployment and release behavior</summary>

Use `npm run test:watch` while changing rules. Run `npm run lint`, `npm run typecheck` and `npm run check:boundaries` independently to narrow a failure. `npm run db:generate` regenerates the Prisma client. `npm run db:push` changes the database schema directly and skips migration history. Use migrations and apply row policies for reproducible environments.

Install Chromium with `npx playwright install chromium`. Use `npm run test:e2e -- --list` to inspect browser tests or set `PLAYWRIGHT_BASE_URL` for a seeded server on another port. `npm run screenshots` refreshes tracked images and the GIF from a running seeded server using local Chrome. Set `SCREENSHOT_BASE_URL` to override port 3005.

The [full container stack](docs/engineering/deploy.md#docker-compose-full-stack) uses the [database image](docker/postgres/README.md). Its [entrypoint](docker/docker-entrypoint.sh) applies migrations and row policies, optionally seeds an empty database, then removes migration credentials before starting the application. Follow the [production checklist](docs/engineering/deploy.md#production-checklist) for storage, credentials and networking. Publishing a [GitHub release](.github/workflows/release.yml) triggers container publication. The public case uses a separate Pages build.

</details>

[Contributing](.github/CONTRIBUTING.md) · [Development](docs/engineering/development.md) · [Threat model](docs/adr/0000-threat-model.md) · [Security](.github/SECURITY.md) · [Apache 2.0](LICENSE)
