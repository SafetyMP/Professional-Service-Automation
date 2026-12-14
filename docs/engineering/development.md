# Development Guide

This guide covers day-to-day development on the PSA platform: architecture, workflows, testing, and common tasks.

## Architecture overview

```
src/app/          Next.js App Router (pages, server actions, API routes)
lib/<domain>/     Domain services (business logic, Prisma access)
prisma/           Schema, migrations, RLS policies
specs/domain/     Billing, profitability, and entity rules
tests/            Vitest unit tests and test configuration
tests/e2e/        Playwright browser tests
```

**Multi-tenancy.** [`withOrgContext()`](../../lib/tenancy/with-org-context.ts) sets `app.current_org_id` for the current Prisma transaction. [PostgreSQL row-level security policies](../../prisma/rls.sql) use this value to restrict access to the organization.

**Module boundaries:** Domain modules must not import each other's internals. Cross-domain calls go through public `service.ts` files. Enforced by `scripts/check-boundaries.ts`.

| Domain | Service | Responsibility |
|--------|---------|----------------|
| clients | `lib/clients/service.ts` | Client CRUD |
| projects | `lib/projects/service.ts` | Projects, tasks, members |
| time | `lib/time/service.ts` | Time entries, approval |
| expenses | `lib/expenses/service.ts` | Expense entries, approval |
| resources | `lib/resources/service.ts` | Profiles, allocations, utilization |
| billing | `lib/billing/service.ts` | Invoices, contract billing, exports |
| reporting | `lib/reporting/service.ts` | Profitability |

## Local setup

Use Node.js 22, npm 10.9.2 and Docker Compose. The [database container](../../docker-compose.yml) exposes PostgreSQL 16 on `127.0.0.1:5440`. Use a fresh volume so initialization creates the restricted `psa_app` role.

```bash
git clone https://github.com/SafetyMP/Professional-Service-Automation.git
cd Professional-Service-Automation
cp .env.example .env
openssl rand -base64 32
```

Set `AUTH_SECRET` in the local `.env` to the generated value and keep it private. Check that both database URLs point to the disposable database and that `AUTH_URL` is `http://localhost:3005`. Leave accounting credentials unset for the demo.

```bash
docker compose up -d --wait
npm ci
npm run db:migrate
./node_modules/.bin/prisma db execute --file prisma/rls.sql
node --env-file=.env --import tsx scripts/seed-demo.ts --if-empty
npm run dev -- -p 3005
```

The home page sends signed-out visitors to the billing simulation. To use the connected application, open [localhost:3005/login](http://localhost:3005/login) and use organization `demo-firm` with `admin@demo.com` or `manager@demo.com` and password `password123`. Use these public credentials only on a local machine. The [rebilling planner](http://localhost:3005/case/plan), [local case](http://localhost:3005/case) and [technical guide](http://localhost:3005/case/technical?progress=50&treatment=issue&trial=voided#selected) also work without signing in.

**Use a disposable database.** The command above skips populated databases. Omitting `--if-empty` runs a full reset and invalidates existing sessions.

## Development workflow

1. Branch from `main`: `git checkout -b feat/your-feature`
2. Make focused changes in the appropriate `lib/<domain>/` service
3. Update domain specs under `specs/domain/` when behavior changes
4. Add or update unit tests in `tests/`
5. Run `./scripts/verify.sh` before pushing
6. Open a PR using the template

## Billing models

| Model | Invoice generation |
|-------|-------------------|
| `TIME_AND_MATERIALS` | Approved unbilled time/expenses in a date range |
| `FIXED_FEE` | Dollar amount or % complete against contract |
| `RETAINER` | Contract/retainer amount (defaults to full contract) |
| `MILESTONE` | `READY` milestones on the project; one invoice line per milestone (see billing-rules) |

See [`specs/domain/billing-rules.md`](../../specs/domain/billing-rules.md) for calculation details.

## Testing

```bash
npm run test              # all unit tests
npm run test:watch        # watch mode
npm run test:e2e          # Playwright smoke tests (server + seed required)
npm run typecheck         # TypeScript
npm run lint              # ESLint
npm run check:boundaries  # import boundaries
```

The npm scripts load [Vitest](../../tests/vitest.config.mts) for [unit tests](../../tests/) and [Playwright](../../tests/playwright.config.ts) for [browser tests](../../tests/e2e/). Run `npm run test:e2e -- --list` to check browser test discovery without a server. CI runs these tests against a production build and a seeded database.

To reproduce the [single-draft case](https://safetymp.github.io/Professional-Service-Automation/friday.html), run `npx tsx scripts/record-billing-case.ts --check`. For the local database, `npm run tenancy` exercises visibility under the application role. Run `npm run screenshots` against the seeded workspace to refresh captures.

## Database

```bash
npm run db:migrate   # apply migrations (dev)
./node_modules/.bin/prisma db execute --file prisma/rls.sql
node --env-file=.env --import tsx scripts/seed-demo.ts --if-empty
npm run db:generate  # regenerate Prisma client
```

Prisma 7 uses `prisma.config.ts` for CLI configuration. The generated client lives in `generated/prisma/` (not committed — regenerated on `postinstall`).

Migrations use `DIRECT_URL` (postgres superuser). Runtime queries use `DATABASE_URL` (RLS role `psa_app`).

## Server actions

Server actions in `src/app/actions.ts` call domain services. They:

- Use `requireSession()` and `requireRole()` for auth
- Call `revalidatePath()` after mutations
- Redirect on invoice generation (with error query param on failure)

## Common tasks

### Add a new domain field

1. Update `prisma/schema.prisma`
2. Run `npm run db:migrate`
3. Update the domain service and UI
4. Update relevant specs and tests

### Change billing logic

1. Edit pure functions in `lib/billing/contract-billing.ts` or `lib/billing/service.ts`
2. Update `specs/domain/billing-rules.md`
3. Add tests in `tests/contract-billing.test.ts` or `tests/billing.test.ts`

### Debug Prisma / RLS

Ensure `DATABASE_URL` uses the `psa_app` role and `withOrgContext` is wrapping queries. Direct `prisma` calls without org context will fail RLS policies.

## CI parity

GitHub Actions runs the same gate as local `./scripts/verify.sh` plus `npm run build`. Environment variables are set at the job level — see [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).

## Related docs

- [`docs/engineering/deploy.md`](deploy.md) — production deployment and Docker stack
- [CONTRIBUTING.md](../../.github/CONTRIBUTING.md) — PR process and review priorities
- [AGENTS.md](../../AGENTS.md) — agent/developer contract
- [specs/product/mvp-scope.md](../../specs/product/mvp-scope.md) — Phase 1 vs Phase 2 scope
