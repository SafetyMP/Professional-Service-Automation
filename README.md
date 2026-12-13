# Professional Service Automation

**Can both drafts go out?** You’re the project accountant at a consulting firm. On Friday the warehouse client cuts its sign-off from 50% to 35% of a $60,000 redesign. Finance has already billed $18,000. Two managers are waiting to send drafts for $6,000 and $4,000.

Before the next invoice goes out, decide what to hold so the client pays only for approved work. Professional Service Automation puts each sign-off beside the invoices and drafts that draw on it.

[Try the Friday billing review](https://safetymp.github.io/Professional-Service-Automation/) · [Quick start](#quick-start) · [Documentation](docs/README.md) · [Contributing](CONTRIBUTING.md)

[![CI](https://github.com/SafetyMP/Professional-Service-Automation/actions/workflows/ci.yml/badge.svg)](https://github.com/SafetyMP/Professional-Service-Automation/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/SafetyMP/Professional-Service-Automation)](LICENSE)

## Try the Friday billing review

1. Open [the exception queue](https://safetymp.github.io/Professional-Service-Automation/) and compare the prior and latest sign-offs.
2. Choose **Void D-042**. Is removing the larger draft enough? Compare the remaining amount with what you see after voiding D-043 as well.
3. [Try the route planning credit](https://safetymp.github.io/Professional-Service-Automation/?order=RD-07). A client is waiting for confirmation. Compare **Pending $1,600** with **Posted $600**. What can Finance confirm about invoice I-105?
4. Download the review to compare your simulation with the original register. [Run a read-only local import](docs/exception-queue.md) to review other orders.

[![The exception queue showing both drafts and their owners beside the corrected sign-off.](docs/images/exception-queue.png)](https://safetymp.github.io/Professional-Service-Automation/)

The public exercise uses fictional records and makes no invoice changes. The [single-draft case](https://safetymp.github.io/Professional-Service-Automation/friday.html) still covers issue, hold and void.

In the [technical guide](https://safetymp.github.io/Professional-Service-Automation/?progress=50&treatment=issue&trial=voided#technical/selected), compare the July 31 issue and void trials. In the local case, select **July 31 · Corrected acceptance** to see how a register can exceed the accepted value even when the available amount reads zero.

### From signed work to a billing transaction

1. [Select a sign-off](src/app/case/selection.ts) and check the purchase order.
2. [Calculate earned value](lib/billing/contract-billing.ts) and subtract [issued invoices and open drafts](lib/billing/realization.ts).
3. [Trace the decision](src/app/case/technical/selected-trace.tsx). Holding preserves the reservation. The signed-in [billing service](lib/billing/service.ts) can issue or delete an open draft in an organization’s transaction. Payment requires separate confirmation.

## Quick start

Use Node.js 22 and npm 10.9.2 (the [pinned versions](package.json)). From the repository root, run the billing example without PostgreSQL.

```bash
npm ci
npm run --silent review:register -- src/app/case/queue/register.json
npm run realize
```

The queue returns three orders sorted by excess. In the realization example, expect `draftCountsAsWip` to be true and `issuedCountsAsWip` to be false. Approved time remains work in progress until issue. The example also checks that voiding a draft restores the milestone to `READY`.

### Run the connected app

Follow [local setup](docs/development.md#local-setup) for PostgreSQL 16, migrations, row-level security and a fresh demo workspace. Then open [the app](http://localhost:3005) or [the local case](http://localhost:3005/case). For an all-container demo, use [Docker Compose](docs/deploy.md#docker-compose-full-stack) on port 3000.

Use disposable data and keep demo credentials local. **`npm run db:seed` resets data.** Use the guarded seed command in the setup guide instead. Review [environment variables](.env.example) and [accounting configuration](docs/deploy.md#optional-accounting-integrations) before connecting an external service. Production Xero and QuickBooks integrations require the same stable `ACCOUNTING_TOKEN_ENCRYPTION_KEY` of at least 32 characters on every instance. Retain the original key to read encrypted tokens.

## Verification

```bash
npm test
npx tsx scripts/record-billing-case.ts --check
./scripts/verify.sh
```

The [case checker](scripts/record-billing-case.ts) compares the recorded issue and void trials with the billing calculations. The full local gate adds lint, type checks, module boundaries and Prisma validation. See [database and browser tests](docs/development.md#testing).

### Lean verification

The [billing proofs and runtime comparisons](formal/README.md) cover invoice status, reservations, progress, posting and journal balance. Database isolation and actual payments require separate evidence.

## Project layout

| Area | Where to start |
| --- | --- |
| Next.js pages and actions | [Application](src/app/) · [Server actions](src/app/actions.ts) |
| Domain services | [Modules](lib/) · [Billing rules](specs/domain/billing-rules.md) · [Profitability rules](specs/domain/profitability-rules.md) |
| PostgreSQL and Prisma | [Schema and migrations](prisma/) · [Row-level policies](prisma/rls.sql) |
| Checks | [Unit tests](tests/) · [Browser tests](e2e/) · [Scripts](scripts/) |

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Apache License 2.0](LICENSE) · [SafetyMP portfolio](https://github.com/SafetyMP/SafetyMP)
