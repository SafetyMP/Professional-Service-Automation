# Professional Service Automation

A TypeScript and Next.js application for consulting firms. Follow an engagement from client setup, staffing and weekly approvals through work in progress, invoicing, project margins and accounting journals. Prisma connects the application to PostgreSQL. A read-only command-line planner can review billing records independently.

**[Business demo · Friday close](https://safetymp.github.io/Professional-Service-Automation/)**

Two teams share one client approval. Decide which charges can go forward when that approval changes. The public simulation uses fictional records. Open **Technical** to trace the calculation or explore the rest of the application. These examples cannot modify invoices, store receipts or contact accounting providers.

[Quick start](#quick-start) · [Connected app](#run-the-application) · [Architecture](#architecture) · [Code map](#code-map) · [Checks](#verify-and-contribute) · [Documentation](docs/README.md)

## Quick start

Use Node.js 22 and npm 10.9.2. These commands need no database.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
npm run realize
npm test -- tests/review-register.test.ts tests/rebill-plan.test.ts tests/practice.test.ts
```

The [planner](scripts/review-register.ts) replaces both drafts in a local copy. The $3,000 proposal fits the revised approval (`proposedCents: 300000`, `overCents: 0`). Owners still need to confirm the work. Omit `--plan` and its arguments to review every order. [Input format and limits](docs/guides/rebilling.md#check-a-local-file) explain how to supply a complete USD snapshot. The [lifecycle example](scripts/realize-demo.ts) separately checks draft, issue and void transitions.

## Run the application

Follow [local setup](docs/engineering/development.md#local-setup) to configure secrets, start PostgreSQL 16 with Docker Compose, apply migrations and row policies, and seed a disposable database. **`npm run db:seed` resets data.** The guide uses a guarded seed that skips populated databases.

Start Next.js with `npm run dev -- -p 3005` and open [the local sign-in page](http://localhost:3005/login). The home route sends signed-out visitors to the simulation. For a containerized environment see the [full stack](docs/engineering/deploy.md#docker-compose-full-stack), [database image](docker/postgres/README.md) and [production checklist](docs/engineering/deploy.md#production-checklist).

On the [dashboard](src/app/dashboard/workflows.tsx), expand **Workflow guide and feature limits** to find project setup, staffing and billing. Managers see pending approval counts and links to the time and expense queues. Consultants get personal submission links. The guide distinguishes connected accounting tools from the read-only approval simulation, which uses fictional orders.

Use the [week selector](src/components/layout/week-navigation.tsx) to compare the same week across time and utilization. Open a project from the budget table to inspect its team, milestones and margin. Admins can [preview a draft](src/components/billing/invoice-generate-form.tsx) against issued invoices and open reservations. The writer rechecks the balance when saving. Client approval still requires manual confirmation. [Role and navigation tests](tests/e2e/workflows.spec.ts) cover these paths.

## Architecture

1. [App Router pages and API routes](src/app/) handle navigation, forms, receipts, PDFs and provider callbacks. [NextAuth](lib/auth/config.ts) checks credentials and organization membership. [Server actions](src/app/actions.ts) apply role checks before calling domain services.
2. Each [domain service](lib/) owns its data access. Cross-domain calls use public service interfaces. [Prisma transactions](lib/tenancy/with-org-context.ts) set the organization for [PostgreSQL row policies](prisma/rls.sql). Review the [schema](prisma/schema.prisma) alongside [migrations](prisma/migrations/).
3. Selected time, expense and invoice actions write [audit rows](lib/audit/write-audit-log.ts). The [event bus](lib/events/bus.ts) calls handlers in the current process. It provides no durable message queue or delivery guarantee.
4. The [standalone build](scripts/build-demo.ts) bundles the public case separately from the authenticated app. It shares browser-safe rules with the server. The [technical explorer](src/app/case/plan/practice.ts) labels illustrative workflows separately from computations it runs.

## Code map

### Engagements and operations

| Capability | Implementation | What to check |
| --- | --- | --- |
| Clients, projects and tasks | [Contact and archive operations](lib/clients/service.ts), [project budgets, models, rate overrides, membership and tasks](lib/projects/service.ts) | [Role thresholds](tests/rbac.test.ts) cover authorization logic. Try setup and task completion manually as a manager. |
| Staffing and time | [Profiles, skills, rates, capacity and allocations](lib/resources/service.ts), [weekly entries and approvals](lib/time/service.ts) | [Utilization](tests/utilization.test.ts) counts approved hours. Compare with the [dashboard](lib/dashboard/service.ts), where budget burn includes submitted time. |
| Expenses | [Submission and bulk approval](lib/expenses/service.ts), [categories](lib/expenses/categories.ts), [totals](lib/expenses/summary.ts), [storage](lib/expenses/receipt-storage.ts) and [receipt access](src/app/api/expenses/%5Bid%5D/receipt/route.ts) | [Validation](tests/expenses.test.ts) and [forms](tests/e2e/expenses.spec.ts). Receipts need persistent storage. Supported images and PDFs are capped at 5 MiB. |
| Performance | [Dashboard metrics](lib/dashboard/service.ts), [project and person reporting](lib/reporting/service.ts), [contract calculations](lib/reporting/contract-profitability.ts) | [Costs and margins](tests/profitability.test.ts), [unbilled balances](tests/contract-profitability.test.ts) and [dashboard smoke test](tests/e2e/smoke.spec.ts). Margin includes unbilled work. |

### Billing and accounting

| Capability | Implementation | What to check |
| --- | --- | --- |
| Time and materials | [Draft writer](lib/billing/service.ts) selects approved, uninvoiced billable time and expenses for the date range. A project rate overrides the resource rate. | [Rates, numbering and CSV](tests/billing.test.ts). Missing rates block a time draft. |
| Fixed fee and retainer | [Contract calculation](lib/billing/contract-billing.ts) handles amounts and progress. The writer locks the project and counts draft reservations. | [Progress and limits](tests/contract-billing.test.ts), [concurrent reservations and model changes](tests/integration/contract-reservations.ts). |
| Milestone billing | [Schedule and reorder](lib/milestones/service.ts), [contract total](lib/milestones/validation.ts) and [ready-state check](lib/billing/milestone-billing.ts) | [Schedule limits](tests/milestones-validation.test.ts) and [eligibility](tests/milestone-billing.test.ts). Only ready milestones can be drafted. |
| Invoice lifecycle | [Ledger and source transitions](lib/billing/realization.ts), [invoice detail](src/app/invoices/%5Bid%5D/page.tsx), [print view](src/app/invoices/%5Bid%5D/print/page.tsx) and [PDF](lib/billing/invoice-pdf.ts) | [Ledger tests](tests/contract-billing.test.ts) and [PDF test](tests/invoice-pdf.test.ts). A draft reserves capacity. Issue consumes the source work. Voiding a draft releases it. |
| Posting and journals | [Line rounding](lib/billing/posting.ts), [chart of accounts](lib/settings/accounting.ts), [reconciliation](lib/billing/journal-postings.ts) and [single or batch CSV formats](lib/billing/accounting-export.ts) | [Posted cents](tests/invoice-posting.test.ts), [signed balance](tests/journal-balance.test.ts) and [formats](tests/accounting-export.test.ts). A header mismatch blocks journal output. |
| Xero and QuickBooks | [Xero manual journals](lib/accounting/xero/push-invoice.ts), [QuickBooks journal entries](lib/accounting/quickbooks/push-invoice.ts), [OAuth routes](src/app/api/integrations/) and [connection storage](lib/accounting/connections.ts) | [Xero mapping](tests/milestones-validation.test.ts), [QuickBooks mapping](tests/quickbooks-journals.test.ts), [signed state](tests/oauth-state.test.ts) and [refresh](tests/accounting-connections.test.ts). These checks do not confirm external posting. |

### Invoice actions and exports

In [invoice detail](src/app/invoices/%5Bid%5D/page.tsx), admins follow **Draft → Mark Sent → Mark Paid**. Mark Sent consumes the reserved work. Mark Paid records payment without counting the invoice again. Before issue, **Void draft** deletes the draft and releases its reservations. These [local state changes](lib/billing/service.ts) do not email a client, collect funds or post to a provider.

| Where | Who | Available outputs |
| --- | --- | --- |
| [Invoices list](src/app/invoices/page.tsx) | Admins | **Journal CSV**, **Xero CSV** and **QuickBooks CSV** for the batch of sent and paid invoices. The batch excludes every `DRAFT`. |
| [One invoice](src/app/invoices/%5Bid%5D/page.tsx) | Signed-in users with access to that organization’s invoice | **Export Lines CSV**, [Download PDF](src/app/api/invoices/%5Bid%5D/pdf/route.ts), [Preview Invoice for printing](src/app/invoices/%5Bid%5D/print/page.tsx) and all three journal CSV formats when balanced. This includes drafts. |

If posted lines disagree with the subtotal, [reconciliation](tests/journal-balance.test.ts) suppresses all three journal formats for the affected invoice or the entire batch. The detail page also hides provider pushes and shows an error. Lines, PDF and print remain available for investigation.

[Provider setup](docs/engineering/deploy.md#optional-accounting-integrations) is optional. Admins connect, disconnect and push journals. Production token exchange and refresh require a stable [encryption key](lib/crypto/token-vault.ts). Keep credentials out of demo environments. A saved provider ID blocks repeat pushes. Reconcile an interrupted request with the provider before retrying.

### Read-only cases and developer tools

| Entry point | Purpose | Tests |
| --- | --- | --- |
| [Friday close](src/app/case/plan/rebill-plan.tsx) and [technical panel](src/app/case/plan/technical-check.tsx) | Compare draft splits, signed scope, purchase orders and approval boundaries. Explore 12 application areas. | [Case flow](tests/e2e/rebill-plan.spec.ts) and [explorer](tests/practice.test.ts) |
| [Exception queue](src/app/case/queue/billing-queue.tsx) and [register engine](lib/billing/review-register.ts) | Check revisions, issued amounts, posted credits and open drafts against the [snapshot](src/app/case/queue/register.json). The [CLI parser](lib/billing/parse-register.ts) cannot detect omitted records. | [Register](tests/review-register.test.ts), [proposals](tests/rebill-plan.test.ts) and [queue](tests/e2e/exception-queue.spec.ts) |
| [Single-draft appendix](src/app/case/billing-review.tsx) and [trial inspector](src/app/case/technical/selected-trace.tsx) | Compare issue and void outcomes against [recorded trials](scripts/record-billing-case.ts) and estimate [pilot effort](src/app/case/pilot-worksheet.tsx). | [Keyboard navigation and bookmarks](tests/e2e/billing-review.spec.ts) and [exception review](tests/e2e/consulting-billing.spec.ts) |

## Verify and contribute

| Command | Scope |
| --- | --- |
| `./scripts/verify.sh` | Clean install, lint, types, unit tests, module boundaries, Prisma validation and the threat model gate. |
| `npm run verify:lean` and `npm run verify:posting` | With Elan, check the [billing models](formal/README.md) and compare [posting adapter traces](scripts/verify-invoice-posting.ts) against Lean. Proofs cover specified arithmetic and transitions. |
| `npm run build:demo` then `node --import tsx scripts/check-demo.ts` | Build the public case in `out/` and check it in Chromium. Fetch the [preserved appendix commit](docs/guides/exception-queue.md#rebuild-the-public-exercise) if it is absent locally. |
| `node --import tsx scripts/record-billing-case.ts --check` | Compare the saved single-draft trials with current calculations without rewriting them. |
| `npm run tenancy` and `./scripts/adversarial.sh` | The [isolation probe](scripts/tenancy-proof.mjs) writes fixtures and requires a disposable database with both roles. [Action denial tests](tests/adversarial-deny.test.ts) run independently. |
| `npm run build` and `npm run test:e2e` | Build Next.js, then run browser tests against a running, seeded app with Playwright Chromium. [CI](.github/workflows/ci.yml) also checks concurrent invoice writers against PostgreSQL. |

[Contributing](.github/CONTRIBUTING.md) · [Development](docs/engineering/development.md) · [Threat model](docs/adr/0000-threat-model.md) · [Security](.github/SECURITY.md) · [Apache 2.0](LICENSE)
