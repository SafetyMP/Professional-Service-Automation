# Project accounting guides

[Project home](../README.md) · [Friday close demo](https://safetymp.github.io/Professional-Service-Automation/)

## Choose a task

| I want to | Start here |
| --- | --- |
| Assess what a consulting team can bill | [Revise two requests and replay the proposal](guides/rebilling.md) |
| Reconcile a client correction or posted credit | [Import a register and interpret exceptions](guides/exception-queue.md) |
| Trace one draft from sign-off to issue or void | [Single-draft exercise](https://safetymp.github.io/Professional-Service-Automation/friday.html) · [Recorded transactions](https://safetymp.github.io/Professional-Service-Automation/?progress=50&treatment=issue&trial=voided#technical/selected) |
| Try the full app | [Local setup](engineering/development.md#local-setup) · [Docker Compose](engineering/deploy.md#docker-compose-full-stack) |
| Prepare a deployment | [Checklist](engineering/deploy.md#production-checklist) · [Accounting integrations](engineering/deploy.md#optional-accounting-integrations) · [Threat model](adr/0000-threat-model.md) |

## Maintain the application

- **Calculations** — [Billing](../specs/domain/billing-rules.md), [profitability](../specs/domain/profitability-rules.md) and [Lean checks](../formal/README.md).
- **Code** — [Architecture](engineering/development.md#architecture-overview), [service boundaries](../AGENTS.md), [testing](engineering/development.md#testing) and [standalone build](guides/exception-queue.md#rebuild-the-public-exercise).
- **Participation** — [Contribute](../.github/CONTRIBUTING.md), [conduct](../.github/CODE_OF_CONDUCT.md) and [security reporting](../.github/SECURITY.md).

[Change history](archive/CHANGELOG.md) · [Historical design](archive/DESIGN-PIVOT.md) · [Phase 2 notes](archive/phase-2-complete.md) · [Factory handoff](engineering/factory-overlay.md)
