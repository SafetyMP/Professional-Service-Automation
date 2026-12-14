# Professional Service Automation

A TypeScript and Next.js application for project accounting at consulting firms. It tracks approved time and expenses, generates draft invoices for four billing models and reports project margins. Prisma connects the application to PostgreSQL.

**[Business demo · Friday close](https://safetymp.github.io/Professional-Service-Automation/)**

Try a client’s last-minute change to a shared billing limit. The browser simulation uses fictional records and cannot change invoices. The full application requires sign-in and a database.

## Quick start

Run the read-only register planner and its tests with Node.js 22 and npm 10.9.2. This path requires no database.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
npm test -- tests/review-register.test.ts tests/rebill-plan.test.ts
```

The two replacements total $3,000 (`proposedCents: 300000`) and fit the revised approval (`overCents: 0`). The owners still need to confirm the scope of each line. [Review a local register](docs/guides/rebilling.md#check-a-local-file).

## Run the application

Follow [local setup](docs/engineering/development.md#local-setup) to configure secrets, start PostgreSQL with Docker Compose, apply migrations and security policies, and seed a disposable database. **`npm run db:seed` resets data.** Start Next.js with `npm run dev -- -p 3005` and open [the local sign-in page](http://localhost:3005/login).

## Code map

| Task | Entry points |
| --- | --- |
| Generate a draft | [Server action](src/app/actions.ts) checks the user’s role and calls [`generateDraftInvoice`](lib/billing/service.ts) for time and materials, fixed fees, retainers or milestones. |
| Trace a billing limit | [Invoice totals](lib/billing/realization.ts) separate draft reservations from issued amounts. [Contract billing](lib/billing/contract-billing.ts) checks remaining capacity. |
| Check project margins | [Reporting service](lib/reporting/service.ts) computes profitability by project and person. |
| Inspect tenant isolation | [`withOrgContext`](lib/tenancy/with-org-context.ts) sets the organization for a Prisma transaction. [PostgreSQL policies](prisma/rls.sql) enforce row access. |
| Replay a snapshot | The [CLI](scripts/review-register.ts) calls [`reviewRegister` and `planRebill`](lib/billing/review-register.ts) on a local JSON file. |

## Verify and contribute

Run `./scripts/verify.sh` for a clean install, lint, type checks, unit tests, module boundaries, Prisma validation and the threat model check. Run `npm run verify:lean` for [formal billing checks](formal/README.md). [CI](.github/workflows/ci.yml) also tests PostgreSQL and browser workflows.

[Documentation](docs/README.md) · [Accounting integrations](docs/engineering/deploy.md#optional-accounting-integrations) · [Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Apache 2.0](LICENSE)
