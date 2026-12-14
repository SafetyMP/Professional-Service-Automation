# Professional Service Automation

A client changes the amount it will accept one hour before two consulting teams send their bills. You run Finance. Can you keep a disputed charge off the client’s desk without making accepted work wait another cycle?

**[Try Friday close](https://safetymp.github.io/Professional-Service-Automation/)** · [Documentation](docs/README.md) · [Set up the app](docs/engineering/development.md#local-setup)

[SafetyMP · Why two project leads need one view of the client’s approval](https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/psa.md)

## What can we bill this cycle?

Send both drafts and the client disputes $7,000. Hold them both and $3,000 of accepted work waits until next cycle. Choose **Review together** to try a different process. Friday close checks both drafts against one approval. The two project leads then find a $100 mistake that a check of the total alone would miss.

Match the work to the signed order and see the bill the client would receive. Then compare this joint review with the checks your team already makes. A better spreadsheet may be enough.

**Technical** lets you test a different sign-off against your plan. Restore the approval to resume the same decision. The figures are fictional and no invoices change.

[![Friday close asks Finance whether to bill, hold or bring both teams together before invoicing.](docs/images/friday-close.png)](https://safetymp.github.io/Professional-Service-Automation/)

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
