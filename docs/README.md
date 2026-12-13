# Professional Service Automation documentation

[Project overview](../README.md) · [Friday billing review](../README.md#try-the-friday-billing-review) · [Run the CLI](../README.md#quick-start)

## Choose a workflow

| Goal | Guide |
| --- | --- |
| Reconcile corrected sign-offs across multiple orders | [Public queue](https://safetymp.github.io/Professional-Service-Automation/) and [local import, comparison and demo build](exception-queue.md) |
| Compare holding, issuing and voiding a draft | [Standalone case](https://safetymp.github.io/Professional-Service-Automation/friday.html) and [transaction trace](../README.md#from-signed-work-to-a-billing-transaction) |
| Evaluate the review at month-end | [Pilot worksheet source](../src/app/case/pilot-worksheet.tsx) with illustrative costs |
| Run a signed-in workspace | [Local development](development.md#local-setup) on port 3005 or [Compose demo](deploy.md#docker-compose-full-stack) on port 3000 |
| Prepare a deployment | [Deployment checklist](deploy.md#production-checklist), [accounting credentials](deploy.md#optional-accounting-integrations) and [threat model](adr/0000-threat-model.md) |

## Understand the calculations

- [Billing models](development.md#billing-models) describe how approved time, fixed fees, retainers and milestones produce invoice lines.
- [Billing rules](../specs/domain/billing-rules.md) and [profitability rules](../specs/domain/profitability-rules.md) define the amounts each report uses.
- [Verification](../formal/README.md) maps the billing rules to Lean proofs and runtime comparisons.

## Change the application

Start with the [domain services](development.md#architecture-overview), [module contracts](../AGENTS.md) and [testing guide](development.md#testing). Cross-domain calls go through the public service files. Review the [contribution checklist](../CONTRIBUTING.md) before submitting a change.

[CI](../.github/workflows/ci.yml) adds a database, build and browser checks. Separate workflows cover [code scanning](../.github/workflows/codeql.yml), [releases](../.github/workflows/release.yml) and [screenshots](../.github/workflows/screenshots.yml). See [security reporting](../SECURITY.md) for private disclosures.

## Design and history

[Product scope](../specs/product/mvp-scope.md) · [Design rationale](DESIGN-PIVOT.md) · [Phase 2 release note](history/phase-2-complete.md) · [Changelog](../CHANGELOG.md) · [Factory handoff](factory-overlay.md)
