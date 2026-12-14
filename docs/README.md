# Project accounting documentation

[Repository overview](../README.md) · [Run the register planner](../README.md#quick-start)

## Build and operate the application

| Task | Guide |
| --- | --- |
| Run locally | [Environment, migrations and sign-in](engineering/development.md#local-setup) · [PostgreSQL initialization](../docker/postgres/README.md) |
| Follow a request | [Architecture and services](engineering/development.md#architecture-overview) · [Module boundaries](../AGENTS.md) |
| Verify changes | [Test commands](engineering/development.md#testing) · [Lean checks and their limits](../formal/README.md) · [CI](../.github/workflows/ci.yml) |
| Deploy | [Docker Compose](engineering/deploy.md#docker-compose-full-stack) · [Production checklist](engineering/deploy.md#production-checklist) · [Accounting integrations](engineering/deploy.md#optional-accounting-integrations) |
| Review security | [Threat model](adr/0000-threat-model.md) · [Report a vulnerability](../.github/SECURITY.md) |

## Domain specifications

Start with [product scope](../specs/product/mvp-scope.md) and the [entity model](../specs/domain/psa-entities.md). For a calculation or integration change, check the corresponding contract for [billing](../specs/domain/billing-rules.md), [profitability](../specs/domain/profitability-rules.md) or [accounting exports](../specs/domain/accounting-export.md).

## Choose a task

- [Work through Friday close](guides/rebilling.md) to compare two proposed drafts against the same client approval.
- [Review a local file](guides/rebilling.md#check-a-local-file) to replay a replacement plan from the command line.
- [Interpret the exception queue](guides/exception-queue.md) to reconcile client corrections and posted credits.
- [Rebuild the standalone simulation](guides/exception-queue.md#rebuild-the-public-exercise) to test the public case locally.

## Technical appendix

Trace a single draft independently of Friday close. The [one-draft exercise](https://safetymp.github.io/Professional-Service-Automation/friday.html) and [recorded transactions](https://safetymp.github.io/Professional-Service-Automation/friday.html?progress=50&treatment=issue&trial=voided#technical/selected) use an earlier register with only Jo’s draft. Use **Back to Friday close** to review both teams together.

## Maintain the application

[Contributing](../.github/CONTRIBUTING.md) · [Code of conduct](../.github/CODE_OF_CONDUCT.md) · [Factory handoff](engineering/factory-overlay.md)

## Archive

[Change history](archive/CHANGELOG.md) · [Historical design](archive/DESIGN-PIVOT.md) · [Phase 2 notes](archive/phase-2-complete.md)
