# Professional Service Automation

Professional Service Automation helps consulting teams turn approved work into invoices. It tracks unbilled work, reserves amounts on open drafts and calculates how much of a contract remains available to bill.

[Try the Friday billing review](https://safetymp.github.io/Professional-Service-Automation/) · [Quick start](#quick-start) · [Documentation](docs/README.md) · [Contributing](CONTRIBUTING.md)

[![CI](https://github.com/SafetyMP/Professional-Service-Automation/actions/workflows/ci.yml/badge.svg)](https://github.com/SafetyMP/Professional-Service-Automation/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/SafetyMP/Professional-Service-Automation)](LICENSE)

## Try the Friday billing review

A client signed off on part of a $60,000 warehouse redesign. The accountant already has $6,000 on an open draft. Would you issue, hold or void it? Compare the order, accepted progress and invoice register in the [standalone demo](https://safetymp.github.io/Professional-Service-Automation/). It uses synthetic records and runs without sign-in or a database.

[![The Friday billing review showing how a warehouse redesign moves from client sign-off to accounts payable.](docs/images/friday-billing-review.png)](https://safetymp.github.io/Professional-Service-Automation/)

In the [technical guide](https://safetymp.github.io/Professional-Service-Automation/?progress=50&treatment=issue&trial=voided#technical/selected), compare the July 31 issue and void trials. In the local case, select **July 31 · Corrected acceptance** to see how a register can exceed the accepted value even when the available amount reads zero.

### From signed work to a billing transaction

1. [Select a sign-off](src/app/case/selection.ts) and check the purchase order.
2. [Calculate earned value](lib/billing/contract-billing.ts) and subtract [issued invoices and open drafts](lib/billing/realization.ts).
3. [Trace the decision](src/app/case/technical/selected-trace.tsx). Holding preserves the reservation. The signed-in [billing service](lib/billing/service.ts) can issue or delete an open draft in an organization’s transaction. Payment requires separate confirmation.

## Quick start

Use Node.js 22 and npm 10.9.2 (the [pinned versions](package.json)). From the repository root, run the billing example without PostgreSQL.

```bash
npm ci
npm run realize
```

Expect `draftCountsAsWip` to be true and `issuedCountsAsWip` to be false. Approved time remains work in progress until issue. The example also checks that voiding a draft restores the milestone to `READY`.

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
