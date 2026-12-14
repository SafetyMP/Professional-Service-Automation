# Professional Service Automation

Project leads confirm what a consulting client accepted. Finance checks both teams’ requests against that approval before sending the bill. This gives the firm a chance to resolve competing claims before a client disputes an invoice. The review accounts for issued invoices, pending and posted credits, open drafts and the sign-off each project lead used.

**[Try Friday close](https://safetymp.github.io/Professional-Service-Automation/)** · [Documentation](docs/README.md) · [Set up the app](docs/engineering/development.md#local-setup)

## What can we bill this cycle?

Two teams want to bill $10,000. A client correction leaves only $3,000 available. In the demo, compare keeping both requests with deferring all work. Then propose a split and download a memo showing each lead what to revise. The figures are fictional. The demo changes no invoices.

[![Friday close showing both teams’ requests and the $7,000 overage.](docs/images/friday-close.png)](https://safetymp.github.io/Professional-Service-Automation/)

## Quick start

Run the same proposal locally with Node.js 22 and npm 10.9.2. This example needs no database.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
```

Expect `proposedCents` of 300000 and `overCents` of 0. Owners still need to confirm scope. [Review your own file](docs/guides/rebilling.md) or [check the credit case](https://safetymp.github.io/Professional-Service-Automation/?order=RD-07).

The [connected app](docs/engineering/development.md) also tracks approved time, work in progress, invoices and project margin. Use a disposable database and the guarded setup instructions. **`npm run db:seed` resets data.** Read [accounting configuration](docs/engineering/deploy.md#optional-accounting-integrations) before connecting a provider.

## Verify or contribute

Run `./scripts/verify.sh` for lint, types, unit tests, module boundaries and Prisma validation. [Billing checks](formal/README.md) explain what Lean covers. [CI](.github/workflows/ci.yml) also exercises PostgreSQL and the browser.

[Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Apache 2.0](LICENSE) · [SafetyMP](https://github.com/SafetyMP/SafetyMP)
